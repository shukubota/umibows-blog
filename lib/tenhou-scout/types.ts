export type PlayerCount = 3 | 4;

export interface RecentGame {
  startTime: number; // UNIX 秒
  place: number;
  score: number;
  table: string;
  length: "東風" | "東南";
}

export interface PhoenixStats {
  games: number;
  hands: number;
  winRate: number; // 和了率
  dealInRate: number; // 放銃率
  callRate: number; // 副露率
  riichiRate: number; // 立直率
  averageWin: number; // 平均和了点
  averageDealIn: number; // 平均放銃点
  tsumoShare: number; // 和了のうちツモの割合
  damaShare: number; // 和了のうちダマの割合
  riichiSuccess: number; // 立直して和了できた割合
  drawTenpaiRate: number; // 流局時の聴牌率
}

/** 立直の信頼度の目安。鳳凰卓の記録が十分ある人だけに付く */
export interface RiichiRead {
  trust: "高め" | "標準" | "低め";
  comments: string[];
}

export interface HeadToHead {
  games: number;
  averagePlace: number; // このプレイヤーの平均順位
  myAveragePlace: number;
  myWins: number; // 自分のほうが上の順位だった回数
  lastPlayed: number;
}

export interface GroupStats {
  label: string;
  games: number;
  averagePlace: number;
}

export interface ModeStats {
  games: number;
  byTable: GroupStats[];
  byLength: GroupStats[];
  placeRates: number[];
  averagePlace: number;
  averageScore: number;
  /** 最終得点から逆算した概算（公表値との差は0.5ポイント未満） */
  bustRate: number;
  recent: RecentGame[]; // 新しい順
  recentAveragePlace: number;
  stableDan: { value: number; tables: string } | null;
  maxRate: number | null;
  gamesIn30Days: number;
  todayPlaces: number[]; // 日本時間の今日の順位（古い順）
  headToHead: HeadToHead | null;
  phoenix: PhoenixStats | null;
  riichi: RiichiRead | null;
  /** 順位と得点だけから言える特徴。どの卓の相手にも出せる */
  style: string[];
  tags: string[];
}

export interface ScoutResult {
  name: string;
  found: boolean;
  rates: Partial<Record<PlayerCount, number>>;
  modes: Partial<Record<PlayerCount, ModeStats>>;
  /** 同名IDの前の持ち主とみなして集計から外した対戦数 */
  excludedGames: number;
  /** 最後の段位戦から失効期間を過ぎていて、今の持ち主の戦績ではない可能性がある */
  maybePreviousOwner: boolean;
  /** 鳳凰卓の統計だけ取得に失敗した（データなしとは区別する） */
  phoenixFailed: boolean;
}

export interface ScoutTarget {
  name: string;
  dan?: string;
  rate?: number;
}
