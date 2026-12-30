import { describe, expect, it, vi } from "vitest";
import {
  aggregate,
  dropPreviousOwner,
  stableDan,
  trendTags,
  type NodocchiGame,
} from "@/lib/tenhou-scout/stats";
import { buildHash, isValidName, parseHash } from "@/lib/tenhou-scout/targets";
import "@/extensions/tenhou-scout/detector.js";

const DAY = 86400;

function game(place: number, over: Partial<NodocchiGame> = {}): NodocchiGame {
  const players = Number(over.playernum ?? 4);
  const g: NodocchiGame = {
    starttime: 1_700_000_000,
    sctype: "b",
    playernum: players,
    playerlevel: 2,
    playlength: 2,
  };
  for (let i = 1; i <= players; i++) {
    g[`player${i}`] = i === place ? "me" : `other${i}`;
    g[`player${i}ptr`] = String(50 - i * 20);
  }
  return { ...g, ...over };
}

describe("aggregate", () => {
  it("段位戦だけを四麻・三麻に分けて集計する", () => {
    const r = aggregate(
      "me",
      {
        list: [
          game(1, { starttime: 1 }),
          game(4, { starttime: 2, sctype: "c", playerlevel: 3 }),
          game(1, { starttime: 3, sctype: "a" }), // 個室
          game(2, { starttime: 4, playernum: 3 }),
        ],
        rate: { "4": 2100 },
      },
      false
    );
    expect(r.modes[4]).toMatchObject({
      games: 2,
      placeRates: [0.5, 0, 0, 0.5],
      averagePlace: 2.5,
      byTable: [
        { label: "特上", games: 1, averagePlace: 1 },
        { label: "鳳凰", games: 1, averagePlace: 4 },
      ],
      phoenix: null,
    });
    expect(r.modes[4]?.recent[0]).toMatchObject({ place: 4, score: -30, table: "鳳凰" });
    expect(r.modes[3]?.games).toBe(1);
    expect(r.rates).toEqual({ 4: 2100 });
  });

  it("未登録ID・空配列のレートと鳳凰卓データを扱える", () => {
    expect(aggregate("me", false, false).found).toBe(false);
    const r = aggregate("me", { list: [game(1)], rate: [], rseq: null }, []);
    expect(r.rates).toEqual({});
    expect(r.modes[4]?.phoenix).toBeNull();
  });

  it("鳳凰卓の和了率・放銃率を取り込む", () => {
    const s4 = { agariC: 0.22, houjuuC: 0.12, fuuroC: 0.36, riichC: 0.17 };
    const r = aggregate(
      "me",
      { list: [game(1)] },
      { s4: { ...s4, totalrecord: 10, totalgame: 99 } }
    );
    expect(r.modes[4]?.phoenix).toMatchObject({ winRate: 0.22, dealInRate: 0.12, hands: 99 });
  });
});

describe("dropPreviousOwner", () => {
  const games = [game(1, { starttime: 0 }), game(1, { starttime: 200 * DAY })];
  it("失効期間を超える空白より前を外す", () => {
    expect(dropPreviousOwner(games)).toHaveLength(1);
  });
  it("同一人物と確認済みの期間なら残す", () => {
    expect(dropPreviousOwner(games, [[0, 300 * DAY]])).toHaveLength(2);
  });
});

describe("追加の集計", () => {
  it("自分との同卓履歴を出し、本人のカードには出さない", () => {
    const list = [
      game(1, { starttime: 10, player3: "self" }),
      game(4, { starttime: 20, player2: "self" }),
      game(2, { starttime: 30 }),
    ];
    const r = aggregate("me", { list }, false, { me: "self" });
    expect(r.modes[4]?.headToHead).toEqual({
      games: 2,
      averagePlace: 2.5,
      myAveragePlace: 2.5,
      myWins: 1,
      lastPlayed: 20,
    });
    expect(aggregate("me", { list }, false, { me: "me" }).modes[4]?.headToHead).toBeNull();
  });

  it("飛び・今日の順位・30日以内の対戦を数える", () => {
    const now = Date.UTC(2026, 11, 30, 3) / 1000; // 日本時間 12/30 12:00
    const list = [
      game(4, { starttime: now - 40 * DAY, player4ptr: "-50.1" }),
      game(4, { starttime: now - 13 * 3600, player4ptr: "-50.0" }), // 前日 23:00
      game(2, { starttime: now - 11 * 3600 }), // 当日 1:00
    ];
    const stats = aggregate("me", { list }, false, { now }).modes[4];
    expect(stats?.bustRate).toBeCloseTo(1 / 3);
    expect(stats?.gamesIn30Days).toBe(2);
    expect(stats?.todayPlaces).toEqual([2]);
  });
});

describe("stableDan", () => {
  const even = (level: number, players: 3 | 4) =>
    Array.from({ length: 100 * players }, (_, i) => ({
      place: (i % players) + 1,
      level,
      south: true,
    }));
  it("順位が均等なときの段位が、公式の配点どおりになる", () => {
    expect(stableDan(even(3, 4), 4)?.value).toBeCloseTo(7);
    expect(stableDan(even(2, 4), 4)?.value).toBeCloseTo(5);
    expect(stableDan(even(1, 4), 4)).toEqual({ value: 3, tables: "上級卓以上" });
    expect(stableDan(even(3, 3), 3)?.value).toBeCloseTo(7);
  });
  it("特上卓以上が十分あれば上級卓を混ぜない", () => {
    expect(stableDan([...even(1, 4), ...even(3, 4)], 4)).toEqual({
      value: 7,
      tables: "特上・鳳凰卓",
    });
  });
  it("対象の対戦が少なければ出さない", () => {
    expect(stableDan(even(3, 4).slice(0, 99), 4)).toBeNull();
    expect(stableDan(even(0, 4), 4)).toBeNull();
  });
});

describe("trendTags", () => {
  const base = {
    games: 500,
    placeRates: [0.25, 0.25, 0.25, 0.25],
    averagePlace: 2.5,
    recentAveragePlace: 2.5,
    recentCount: 20,
  };
  it("鳳凰卓の分布と比べて傾向を出す", () => {
    const phoenix = {
      games: 300,
      hands: 3000,
      winRate: 0.21,
      dealInRate: 0.11,
      callRate: 0.4,
      riichiRate: 0.17,
      averageWin: 6000,
      averageDealIn: 5000,
      tsumoShare: 0.4,
      damaShare: 0.1,
      riichiSuccess: 0.5,
      drawTenpaiRate: 0.4,
    };
    expect(trendTags({ ...base, phoenix }, 4)).toEqual(["副露多め", "放銃少なめ"]);
    expect(trendTags({ ...base, phoenix: { ...phoenix, games: 50 } }, 4)).toEqual([]);
  });
});

describe("hash", () => {
  it("記号や全角を含むIDを往復できる", () => {
    const targets = [
      { name: '＜a&b=c#"+%＞', dan: "七段", rate: 2100 },
      { name: "ⓝNAGA25", dan: undefined, rate: undefined },
    ];
    const request = { players: 3 as const, targets, self: { ...targets[0] }, gameId: "123" };
    expect(parseHash(buildHash(request))).toEqual(request);
  });
  it("壊れた値と長すぎるIDを捨てる", () => {
    expect(parseHash("#p=%7B&p=null&p=[1]").targets).toEqual([]);
    expect(isValidName("a".repeat(33))).toBe(false);
  });
});

describe("拡張の対局検知", () => {
  const { createDetector } = (
    globalThis as unknown as {
      TenhouScout: { createDetector: (cb: (t: unknown) => void) => (m: object) => void };
    }
  ).TenhouScout;
  const un = {
    tag: "UN",
    n0: "me",
    n1: "%E3%81%82",
    n2: "NoName",
    n3: "c",
    dan: "10,16,0,20",
    rate: "1500.00,2100.55,1500.00,2300.00",
  };

  it("自分と相手を分け、ゲストを除いて1回だけ通知する", () => {
    const cb = vi.fn();
    const detect = createDetector(cb);
    [{ tag: "GO" }, un, { tag: "TAIKYOKU" }, { tag: "UN", n2: "NoName" }].forEach(detect);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith({
      players: 4,
      self: { name: "me", dan: "初段", rate: 1500 },
      opponents: [
        { name: "あ", dan: "七段", rate: 2100.55 },
        { name: "c", dan: "天鳳位", rate: 2300 },
      ],
    });
  });

  it("三麻・連戦を検知し、観戦は無視する", () => {
    const cb = vi.fn();
    const detect = createDetector(cb);
    [{ tag: "GO" }, { ...un, n3: "" }, { tag: "TAIKYOKU" }].forEach(detect);
    [{ tag: "GO" }, un, { tag: "SAIKAI" }].forEach(detect);
    [{ tag: "GO" }, un, { tag: "KANSEN" }].forEach(detect);
    expect(cb.mock.calls.map(([t]) => t.players)).toEqual([3, 4]);
  });
});
