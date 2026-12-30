import type { ModeStats, PlayerCount } from "./types";

const MIN_GAMES = 100;
const MIN_GAMES_PER_TABLE = 50;
// 上級卓の同卓者全員の飛び率（四麻202戦・三麻69戦で調べた値）。
// 特上・鳳凰卓はこれより低いため、高い側だけを判定する
const USUAL_BUST_RATE = { 4: 0.075, 3: 0.1 } as const;
const PLACE_SD = { 4: 1.118, 3: 0.816 } as const;

// 対戦数が多いとわずかな差でも偶然とは言えなくなるため、差そのものの下限も置く
const MIN_RATE_GAP = 0.03;
const MIN_PLACE_GAP = 0.1;

/** 偶然のぶれ（標準誤差の2倍）と下限を超えて高ければ 1、低ければ -1 */
function deviation(rate: number, usual: number, games: number) {
  const margin = Math.max(MIN_RATE_GAP, 2 * Math.sqrt((usual * (1 - usual)) / games));
  return rate >= usual + margin ? 1 : rate <= usual - margin ? -1 : 0;
}

/**
 * 順位と得点だけから言える特徴。牌譜のない一般・上級・特上卓の相手にも使える。
 * 立直や副露の傾向は結果からはわからないので、推測して書かない。
 */
export function describeStyle(
  stats: Pick<ModeStats, "games" | "placeRates" | "bustRate" | "byTable">,
  players: PlayerCount
): string[] {
  const { games, placeRates, bustRate, byTable } = stats;
  if (games < MIN_GAMES) return [];
  const comments: string[] = [];

  const top = deviation(placeRates[0], 1 / players, games);
  const last = deviation(placeRates[players - 1], 1 / players, games);
  if (top > 0 && last > 0) comments.push("トップも多いがラスも多く、成績の波が大きい");
  else if (top < 0 && last < 0) comments.push("トップもラスも少なく、中間の順位が多い");
  else if (top > 0 && last < 0) comments.push("トップが多くラスが少ない、平均をはっきり上回る成績");
  else if (top < 0 && last > 0) comments.push("トップが少なくラスが多い");
  else if (top > 0) comments.push("トップが多く、ラス率は平均的");
  else if (last < 0) comments.push("ラスが少なく、大きく崩れにくい");
  else if (last > 0) comments.push("ラスが多く、崩れることが多い");
  else if (top < 0) comments.push("トップが少なめ");
  else comments.push("順位に目立った偏りはない");

  if (deviation(bustRate, USUAL_BUST_RATE[players], games) > 0) comments.push("飛ぶことが多い");

  const upper = byTable.find((t) => t.label === "上級");
  const special = byTable.find((t) => t.label === "特上");
  if (upper && special && Math.min(upper.games, special.games) >= MIN_GAMES_PER_TABLE) {
    const gap = special.averagePlace - upper.averagePlace;
    const margin = 2 * PLACE_SD[players] * Math.sqrt(1 / upper.games + 1 / special.games);
    if (gap >= Math.max(MIN_PLACE_GAP, margin))
      comments.push("特上卓では上級卓より順位が落ちている");
  }
  return comments;
}
