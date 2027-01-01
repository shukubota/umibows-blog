import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aggregate,
  dropPreviousOwner,
  stableDan,
  trendTags,
  type NodocchiGame,
} from "@/lib/tenhou-scout/stats";
import { readSeats } from "@/app/tenhou-scout/actions";
import { canReadScreen } from "@/lib/tenhou-scout/access";
import { locateTable } from "@/lib/tenhou-scout/capture";
import { scoutPlayer } from "@/lib/tenhou-scout/nodocchi";
import { parseNameplate } from "@/lib/tenhou-scout/ollama";
import { readRiichi } from "@/lib/tenhou-scout/riichi";
import { seatsToTargets } from "@/lib/tenhou-scout/seats";
import { describeStyle } from "@/lib/tenhou-scout/style";
import { buildHash, isValidName, parseHash, resolveSelf } from "@/lib/tenhou-scout/targets";
import "@/extensions/tenhou-scout/detector.js";

const DAY = 86400;

const requestHeaders = vi.hoisted(() => new Headers());
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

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

describe("最後の対戦から今までの空白", () => {
  const maybePreviousOwner = (daysAgo: number, rseq?: [number, number][]) => {
    const now = 1_800_000_000;
    const list = [game(1, { starttime: now - daysAgo * DAY })];
    return aggregate("me", { list, rseq }, false, { now }).maybePreviousOwner;
  };
  it("失効期間を過ぎていれば、前の持ち主の戦績かもしれないと知らせる", () => {
    expect(maybePreviousOwner(200)).toBe(true);
    expect(maybePreviousOwner(180)).toBe(false);
    expect(maybePreviousOwner(200, [[0, 1_800_000_000]])).toBe(false);
  });
  it("段位戦の記録がなければ知らせない", () => {
    expect(aggregate("me", { list: [] }, false).maybePreviousOwner).toBe(false);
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

describe("readRiichi", () => {
  const phoenix = {
    games: 2000,
    hands: 20000,
    winRate: 0.21,
    dealInRate: 0.12,
    callRate: 0.34,
    riichiRate: 0.17,
    averageWin: 6000,
    averageDealIn: 5000,
    tsumoShare: 0.4,
    damaShare: 0.13,
    riichiSuccess: 0.5,
    drawTenpaiRate: 0.4,
  };
  it("立直率と立直後の和了率から目安を出す", () => {
    expect(readRiichi(phoenix, 4)?.trust).toBe("標準");
    expect(readRiichi({ ...phoenix, riichiRate: 0.14 }, 4)?.trust).toBe("高め");
    expect(readRiichi({ ...phoenix, riichiRate: 0.2 }, 4)?.trust).toBe("低め");
    expect(readRiichi({ ...phoenix, riichiSuccess: 0.53 }, 4)?.trust).toBe("高め");
    expect(readRiichi({ ...phoenix, damaShare: 0.2 }, 4)?.comments).toHaveLength(2);
  });
  it("回数が足りない指標は判断に使わない", () => {
    const few = { ...phoenix, hands: 2000, riichiSuccess: 0.6, damaShare: 0.3 };
    expect(readRiichi(few, 4)).toEqual({ trust: "標準", comments: ["立直の頻度は標準的"] });
    expect(readRiichi({ ...phoenix, hands: 900 }, 4)).toBeNull();
    expect(readRiichi(null, 4)).toBeNull();
  });
});

describe("describeStyle", () => {
  const even = { games: 400, placeRates: [0.25, 0.25, 0.25, 0.25], bustRate: 0.06, byTable: [] };
  it("ぶれの範囲を超えた偏りだけを書く", () => {
    expect(describeStyle(even, 4)).toEqual(["順位に目立った偏りはない"]);
    const wild = { ...even, placeRates: [0.32, 0.18, 0.18, 0.32], bustRate: 0.14 };
    expect(describeStyle(wild, 4)).toEqual([
      "トップも多いがラスも多く、成績の波が大きい",
      "飛ぶことが多い",
    ]);
    // 同じ割合でも、対戦が少なければ偶然と区別できない
    expect(describeStyle({ ...wild, games: 100 }, 4)[0]).toBe("順位に目立った偏りはない");
    expect(describeStyle({ ...wild, games: 99 }, 4)).toEqual([]);
    // 対戦数が多くても、わずかな差は特徴とみなさない
    const slight = { ...even, games: 6000, placeRates: [0.27, 0.25, 0.23, 0.25] };
    expect(describeStyle(slight, 4)).toEqual(["順位に目立った偏りはない"]);
  });
  it("上級卓と特上卓の差を比べる", () => {
    const byTable = [
      { label: "上級", games: 200, averagePlace: 2.3 },
      { label: "特上", games: 200, averagePlace: 2.6 },
    ];
    expect(describeStyle({ ...even, byTable }, 4)).toContain(
      "特上卓では上級卓より順位が落ちている"
    );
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
  it("CPUは調べる対象から外す", () => {
    const self = { name: "me" };
    const hash = buildHash({
      players: 4,
      self,
      targets: [{ name: "COM" }, { name: "a" }, { name: "COM" }],
    });
    const parsed = parseHash(hash);
    expect(parsed.targets.map((t) => t.name)).toEqual(["a"]);
    expect(parsed.self?.name).toBe("me");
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

describe("画面から読み取った席", () => {
  const seat = (name: string, dan = "", rate = 0) => ({ name, dan, rate });
  it("ゲストを除き、保存済みの自分のIDを優先する", () => {
    const seats = [seat("じぶんのlD", "三段"), seat("a", "七段", 2100), seat("NoName"), seat("c")];
    expect(seatsToTargets(seats, "じぶんのID")).toEqual({
      players: 4,
      self: { name: "じぶんのID", dan: "三段", rate: undefined },
      targets: [
        { name: "a", dan: "七段", rate: 2100 },
        { name: "c", dan: undefined, rate: undefined },
      ],
    });
  });
  it("1席空いていれば三麻とみなす", () => {
    const r = seatsToTargets([seat("me"), seat("a"), seat(""), seat("c")]);
    expect(r.players).toBe(3);
    expect(r.self?.name).toBe("me");
    expect(r.targets).toHaveLength(2);
    expect(r.notice).toContain("対面の名札が見えないため三麻");
  });
  it("名前だけ読めない席は、空席とみなさずに知らせる", () => {
    for (const unread of [seat("", "七段"), seat("", "", 2100)]) {
      const r = seatsToTargets([seat("me"), seat("a"), unread, seat("c")]);
      expect(r.players).toBe(4);
      expect(r.targets.map((t) => t.name)).toEqual(["a", "c"]);
      expect(r.notice).toBe("対面の名前を読み取れませんでした。下の入力欄でIDを足せます");
    }
  });
  it("全員読めれば何も知らせない。保存済みなら自分の席は読めなくてよい", () => {
    const others = [seat("a"), seat("b"), seat("c")];
    expect(seatsToTargets([seat("me"), ...others]).notice).toBeUndefined();
    expect(seatsToTargets([seat("", "三段"), ...others], "me").notice).toBeUndefined();
    expect(seatsToTargets([seat(""), ...others], "me")).toMatchObject({ players: 4 });
  });
  it("誤読した自分のIDを保存せず、次に正しく読めた値を使う", () => {
    let saved: string | null = null;
    const show = (name: string) => {
      const seats = [seat(name), seat("a"), seat("b"), seat("c")];
      const request = seatsToTargets(seats, saved ?? undefined);
      const r = resolveSelf(parseHash(buildHash(request)), saved);
      saved = r.save ?? saved;
      return r.self?.name;
    };
    expect(show("じぶんのlD")).toBe("じぶんのlD");
    expect(saved).toBeNull();
    expect(show("じぶんのID")).toBe("じぶんのID");
  });
  it("拡張や手入力の自分のIDは保存し、指定がなければ保存済みを使う", () => {
    const request = { players: 4 as const, targets: [], self: { name: "me" } };
    expect(resolveSelf(request, "old")).toEqual({ self: { name: "me" }, save: "me" });
    expect(resolveSelf({ players: 4, targets: [] }, "old")).toEqual({ self: { name: "old" } });
  });
});

describe("名札の切り出し位置", () => {
  // 天鳳を 1280x860 で表示したときの名札の範囲（左, 上, 右, 下）。自分・下家・対面・上家の順
  const TAGS = [
    [768, 516, 907, 630],
    [768, 176, 907, 290],
    [373, 176, 512, 290],
    [373, 516, 512, 630],
  ];
  it.each([
    ["横長のタブ", 1800, 800, 0],
    ["小さいタブ", 900, 640, 0],
    ["縦長のタブ", 800, 1300, 0],
    ["横長のウィンドウ", 1280, 900, 90],
    ["縦長のウィンドウ", 800, 1300, 90],
  ])("%s でも4人の名札が枠に収まる", (_label, width, height, bar) => {
    const { x, y, offset, size } = locateTable(width, height, bar && 100);
    const scale = Math.min(height - bar, width * 0.915) / 860;
    TAGS.forEach(([left, top, right, bottom], seat) => {
      const angle = (seat * Math.PI) / 2;
      for (const [px, py] of [
        [left, top],
        [right, bottom],
      ]) {
        const dx = width / 2 + (px - 640) * scale - x;
        const dy = bar + py * scale - y;
        const rotated = [
          dx * Math.cos(angle) - dy * Math.sin(angle),
          dx * Math.sin(angle) + dy * Math.cos(angle),
        ];
        rotated.forEach((v) => {
          expect(v).toBeGreaterThan(offset);
          expect(v).toBeLessThan(offset + size);
        });
      }
    });
  });
});

describe("ローカルLLMが書き写した名札", () => {
  it.each([
    ["R2233\n七段\nKGOの赤五弟子", { name: "KGOの赤五弟子", dan: "七段", rate: 2233 }],
    ["２ 級\n\nツモ切り太郎\n", { name: "ツモ切り太郎", dan: "2級", rate: 0 }],
    ["初段\nR1801", { name: "R1801", dan: "初段", rate: 0 }],
    ["この画像には文字がありません。", { name: "", dan: "", rate: 0 }],
  ])("%j", (text, expected) => {
    expect(parseNameplate(text)).toEqual(expected);
  });
});

describe("画面の読み取りを使える人", () => {
  const env = {
    NODE_ENV: "production",
    ANTHROPIC_API_KEY: "dummy",
    BASIC_AUTH_ENABLED: "true",
    BASIC_AUTH_USER: "me",
    BASIC_AUTH_PASSWORD: "dummy-pass",
  };
  const basic = (credentials: string) => `Basic ${btoa(credentials)}`;

  it("本番で Claude を使うなら、Basic認証を通った人だけに限る", () => {
    expect(canReadScreen(basic("me:dummy-pass"), env)).toBe(true);
    expect(canReadScreen(basic("me:wrong"), env)).toBe(false);
    expect(canReadScreen(null, env)).toBe(false);
    expect(canReadScreen(null, { ...env, BASIC_AUTH_ENABLED: "false" })).toBe(false);
    const noPassword = { ...env, BASIC_AUTH_PASSWORD: undefined };
    expect(canReadScreen(basic("me:undefined"), noPassword)).toBe(false);
  });
  it("開発中とローカルLLMでは制限しない", () => {
    expect(canReadScreen(null, { ...env, NODE_ENV: "development" })).toBe(true);
    expect(canReadScreen(null, { ...env, OLLAMA_MODEL: "qwen" })).toBe(true);
  });
  it("認証がなければ、アクションを直接呼ばれても Claude に送らない", async () => {
    Object.entries({ ...env, OLLAMA_MODEL: "" }).forEach(([k, v]) => vi.stubEnv(k, v));
    const fetch = vi.fn(async () => new Response("{}", { status: 400 }));
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const images = Array(4).fill("data:image/jpeg;base64,AAAA");
      expect(await readSeats(images)).toMatchObject({ error: expect.stringContaining("この環境") });
      expect(fetch).not.toHaveBeenCalled();
      requestHeaders.set("authorization", basic("me:dummy-pass"));
      await readSeats(images);
      expect(fetch).toHaveBeenCalled();
    } finally {
      requestHeaders.delete("authorization");
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});

describe("nodocchiからの取得", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("鳳凰卓の統計が返らなくても、戦績が届けば5秒で打ち切って見せる", async () => {
    vi.useFakeTimers();
    let phoenixCalls = 0;
    vi.stubGlobal("fetch", (url: string, { signal }: RequestInit) => {
      if (url.includes("listuser")) return Promise.resolve(Response.json({ list: [game(1)] }));
      phoenixCalls++;
      return new Promise((_, reject) =>
        signal!.addEventListener("abort", () => reject(signal!.reason))
      );
    });
    const done = vi.fn();
    scoutPlayer("me").then(done);
    await vi.advanceTimersByTimeAsync(4_900);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(done.mock.calls[0]?.[0]).toMatchObject({
      phoenixFailed: true,
      modes: { 4: { games: 1 } },
    });
    expect(phoenixCalls).toBe(1);
  });

  const stub = (first: () => Promise<Response>) => {
    let listCalls = 0;
    vi.stubGlobal("fetch", (url: string) => {
      if (!url.includes("listuser")) return Promise.resolve(Response.json(false));
      return listCalls++ === 0 ? first() : Promise.resolve(Response.json(false));
    });
    return () => listCalls;
  };

  it("時間切れなら1回だけ取り直す", async () => {
    const calls = stub(() => Promise.reject(new DOMException("timeout", "TimeoutError")));
    await expect(scoutPlayer("遅い人")).resolves.toMatchObject({ found: false });
    expect(calls()).toBe(2);
  });

  it("拒否されたら繰り返さない", async () => {
    const calls = stub(() => Promise.resolve(new Response("", { status: 403 })));
    await expect(scoutPlayer("拒否")).rejects.toThrow("403");
    expect(calls()).toBe(1);
  });
});
