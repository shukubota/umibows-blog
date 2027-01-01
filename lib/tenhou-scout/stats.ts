import { readRiichi } from "./riichi";
import { describeStyle } from "./style";
import type {
  GroupStats,
  HeadToHead,
  ModeStats,
  PhoenixStats,
  PlayerCount,
  RecentGame,
  ScoutResult,
} from "./types";

/** nodocchi の listuser.php が返す1戦。player1 が1位で、順位順に並んでいる */
export interface NodocchiGame {
  starttime: number | string;
  sctype: string; // b: 段位戦 / c: 鳳凰卓（牌譜あり） / それ以外: 個室・大会・雀荘戦
  playernum: number | string;
  playerlevel: number | string; // 0: 一般 1: 上級 2: 特上 3: 鳳凰
  playlength: number | string; // 1: 東風 2: 東南
  [key: string]: unknown;
}

export interface NodocchiUser {
  list: NodocchiGame[];
  rate?: Record<string, number> | unknown[];
  rseq?: [number, number][] | null;
}

type RawPhoenix = Record<string, Record<string, number | string>> | unknown[] | false;

const TABLES = ["一般", "上級", "特上", "鳳凰"];
const RECENT_GAMES = 20;
const MIN_GAMES_FOR_TREND = 100;
const DAY_SECONDS = 86400;
const ID_EXPIRY_SECONDS = 181 * DAY_SECONDS;
const JST_OFFSET_SECONDS = 9 * 3600;

// 東風戦の [1位, 2位] の獲得pt（一般・上級・特上・鳳凰）。東南戦は1.5倍。出典: tenhou.net/man
const PLACE_POINTS = {
  4: [
    [20, 10],
    [40, 10],
    [50, 20],
    [60, 30],
  ],
  3: [
    [30, 0],
    [50, 0],
    [70, 0],
    [90, 0],
  ],
} as const;

// 順位点込みの得点がこれを下回れば、持ち点がマイナス（飛び）だったとわかる。添字は順位-1
const BUST_SCORES = { 4: [-Infinity, -20, -40, -50], 3: [-Infinity, -40, -60] } as const;

// 鳳凰卓で500戦以上打つ人の分布の下位20%・上位20%点（nodocchi phoenix_scale_all.js, 2026-12）
const TREND_THRESHOLDS = {
  4: { win: [0.2042, 0.219], dealIn: [0.1185, 0.1371], call: [0.3125, 0.3797] },
  3: { win: [0.2755, 0.2921], dealIn: [0.1318, 0.1533], call: [0.2221, 0.2667] },
} as const;

const isRanked = (g: NodocchiGame) => g.sctype === "b" || g.sctype === "c";

function placeOf(game: NodocchiGame, name: string): number {
  for (let i = 1; i <= Number(game.playernum); i++) if (game[`player${i}`] === name) return i;
  return 0;
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** 2つの時刻の間に失効期間以上の空白があり、同一人物の期間とも確認されていないか */
function mayHaveChangedOwner(before: number, after: number, confirmed: [number, number][]) {
  const samePerson = confirmed.some(([start, end]) => start <= before && after <= end);
  return after - before >= ID_EXPIRY_SECONDS && !samePerson;
}

/**
 * 天鳳のIDは約180日使わないと失効し、別人が取り直せる。
 * 長い空白があり、nodocchi も同一人物の期間（rseq）と確認していなければ、空白より後だけを使う。
 */
export function dropPreviousOwner(
  games: NodocchiGame[],
  confirmed: [number, number][] = []
): NodocchiGame[] {
  for (let i = games.length - 1; i > 0; i--) {
    const before = Number(games[i - 1].starttime);
    const after = Number(games[i].starttime);
    if (mayHaveChangedOwner(before, after, confirmed)) return games.slice(i);
  }
  return games;
}

/**
 * 安定段位。ラスの失点は東風で 10×(段位+2)pt なので、収支が0になる段位を求める。
 * 特上・鳳凰卓の対戦が十分あればそれだけを、足りなければ上級卓も含めて計算する。
 */
export function stableDan(
  games: { place: number; level: number; south: boolean }[],
  players: PlayerCount
): ModeStats["stableDan"] {
  for (const [minLevel, tables] of [
    [2, "特上・鳳凰卓"],
    [1, "上級卓以上"],
  ] as const) {
    const target = games.filter((g) => g.level >= minLevel);
    if (target.length < MIN_GAMES_FOR_TREND) continue;
    let gain = 0;
    let loss = 0;
    for (const { place, level, south } of target) {
      const weight = south ? 1.5 : 1;
      if (place === players) loss += 10 * weight;
      else gain += (PLACE_POINTS[players][level]?.[place - 1] ?? 0) * weight;
    }
    return loss > 0 ? { value: gain / loss - 2, tables } : null;
  }
  return null;
}

export function parsePhoenix(raw: RawPhoenix, players: PlayerCount): PhoenixStats | null {
  if (!raw || Array.isArray(raw)) return null;
  const s = raw[`s${players}`];
  if (!s || !Number(s.totalgame)) return null;
  return {
    games: Number(s.totalrecord),
    hands: Number(s.totalgame),
    winRate: Number(s.agariC),
    dealInRate: Number(s.houjuuC),
    callRate: Number(s.fuuroC),
    riichiRate: Number(s.riichC),
    averageWin: Number(s.agariVT),
    averageDealIn: Number(s.houjuuVT),
    tsumoShare: Number(s.tsumoV),
    damaShare: Number(s.damaV),
    riichiSuccess: Number(s.riich_seikou_V),
    drawTenpaiRate: Number(s.nagaretenpaiV),
  };
}

export function trendTags(
  stats: Pick<ModeStats, "games" | "averagePlace" | "recentAveragePlace"> & {
    phoenix: PhoenixStats | null;
    recentCount: number;
  },
  players: PlayerCount
): string[] {
  const tags: string[] = [];
  const { phoenix } = stats;
  if (phoenix && phoenix.games >= MIN_GAMES_FOR_TREND) {
    const t = TREND_THRESHOLDS[players];
    if (phoenix.callRate >= t.call[1]) tags.push("副露多め");
    if (phoenix.callRate <= t.call[0]) tags.push("門前寄り");
    if (phoenix.dealInRate <= t.dealIn[0]) tags.push("放銃少なめ");
    if (phoenix.dealInRate >= t.dealIn[1]) tags.push("放銃多め");
    if (phoenix.winRate >= t.win[1]) tags.push("和了多め");
    if (phoenix.winRate <= t.win[0]) tags.push("和了少なめ");
  }
  if (stats.games < MIN_GAMES_FOR_TREND) {
    tags.push("対戦数少なめ（参考値）");
  } else {
    const diff = stats.recentAveragePlace - stats.averagePlace;
    if (stats.recentCount >= RECENT_GAMES && diff <= -0.3) tags.push("直近好調");
    if (stats.recentCount >= RECENT_GAMES && diff >= 0.3) tags.push("直近不調");
  }
  return tags;
}

function headToHead(
  games: { startTime: number; place: number; raw: NodocchiGame }[],
  me: string | undefined
): HeadToHead | null {
  if (!me) return null;
  const met = games
    .map((g) => ({ ...g, myPlace: placeOf(g.raw, me) }))
    .filter((g) => g.myPlace > 0 && g.myPlace !== g.place);
  if (met.length === 0) return null;
  return {
    games: met.length,
    averagePlace: average(met.map((g) => g.place)),
    myAveragePlace: average(met.map((g) => g.myPlace)),
    myWins: met.filter((g) => g.myPlace < g.place).length,
    lastPlayed: met[met.length - 1].startTime,
  };
}

function aggregateMode(
  ranked: NodocchiGame[],
  name: string,
  players: PlayerCount,
  rawPhoenix: RawPhoenix,
  { me, now }: { me?: string; now: number }
): ModeStats | null {
  const games = ranked
    .filter((g) => Number(g.playernum) === players)
    .map((g) => {
      const place = placeOf(g, name);
      return {
        startTime: Number(g.starttime),
        place,
        score: Number(g[`player${place}ptr`]),
        level: Number(g.playerlevel),
        south: Number(g.playlength) === 2,
        rate: Number(g.rate) || 0,
        raw: g,
      };
    })
    .filter((g) => g.place > 0);
  if (games.length === 0) return null;

  const group = (label: string, members: typeof games): GroupStats[] =>
    members.length === 0
      ? []
      : [{ label, games: members.length, averagePlace: average(members.map((g) => g.place)) }];
  const jstDay = (seconds: number) => Math.floor((seconds + JST_OFFSET_SECONDS) / DAY_SECONDS);

  const recent: RecentGame[] = games
    .slice(-RECENT_GAMES)
    .reverse()
    .map((g) => ({
      startTime: g.startTime,
      place: g.place,
      score: g.score,
      table: TABLES[g.level] ?? "不明",
      length: g.south ? "東南" : "東風",
    }));
  const base = {
    games: games.length,
    placeRates: Array.from(
      { length: players },
      (_, i) => games.filter((g) => g.place === i + 1).length / games.length
    ),
    averagePlace: average(games.map((g) => g.place)),
    recentAveragePlace: average(recent.map((g) => g.place)),
    phoenix: parsePhoenix(rawPhoenix, players),
    bustRate:
      games.filter((g) => g.score < BUST_SCORES[players][g.place - 1]).length / games.length,
    byTable: TABLES.flatMap((table, level) =>
      group(
        table,
        games.filter((g) => g.level === level)
      )
    ),
  };
  const maxRate = games.reduce((max, g) => Math.max(max, g.rate), 0);
  return {
    ...base,
    averageScore: average(games.map((g) => g.score)),
    byLength: [
      ...group(
        "東風",
        games.filter((g) => !g.south)
      ),
      ...group(
        "東南",
        games.filter((g) => g.south)
      ),
    ],
    recent,
    stableDan: stableDan(games, players),
    maxRate: maxRate || null,
    gamesIn30Days: games.filter((g) => now - g.startTime <= 30 * DAY_SECONDS).length,
    todayPlaces: games.filter((g) => jstDay(g.startTime) === jstDay(now)).map((g) => g.place),
    headToHead: headToHead(games, me),
    riichi: readRiichi(base.phoenix, players),
    style: describeStyle(base, players),
    tags: trendTags({ ...base, recentCount: recent.length }, players),
  };
}

export function aggregate(
  name: string,
  user: NodocchiUser | false,
  rawPhoenix: RawPhoenix,
  {
    me,
    now = Date.now() / 1000,
    phoenixFailed = false,
  }: { me?: string; now?: number; phoenixFailed?: boolean } = {}
): ScoutResult {
  const result: ScoutResult = {
    name,
    found: false,
    rates: {},
    modes: {},
    excludedGames: 0,
    maybePreviousOwner: false,
    phoenixFailed,
  };
  if (!user || !Array.isArray(user.list)) return result;

  const all = user.list.filter(isRanked).sort((a, b) => Number(a.starttime) - Number(b.starttime));
  const confirmed = user.rseq ?? [];
  const ranked = dropPreviousOwner(all, confirmed);
  const last = ranked.at(-1);
  result.found = true;
  // 取り直した人がまだ段位戦を打っていないと、前の持ち主の対戦しか残っていない
  result.maybePreviousOwner =
    last !== undefined && mayHaveChangedOwner(Number(last.starttime), now, confirmed);
  result.excludedGames = all.length - ranked.length;
  for (const players of [4, 3] as const) {
    const stats = aggregateMode(ranked, name, players, rawPhoenix, { me, now });
    if (stats) result.modes[players] = stats;
    const rate = Array.isArray(user.rate) ? undefined : user.rate?.[String(players)];
    if (rate) result.rates[players] = Number(rate);
  }
  return result;
}
