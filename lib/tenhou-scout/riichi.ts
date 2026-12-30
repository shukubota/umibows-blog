import type { PhoenixStats, PlayerCount, RiichiRead } from "./types";

// 鳳凰卓で500戦以上打つ人の分布の下位20%・上位20%点（nodocchi phoenix_scale_all.js, 2026-12）
const THRESHOLDS = {
  4: { rate: [0.157, 0.1899], success: [0.4862, 0.5109], dama: [0.1098, 0.1591] },
  3: { rate: [0.2323, 0.2735], success: [0.5366, 0.5603], dama: [0.1682, 0.2268] },
} as const;

// 偶然のぶれが個人差より十分小さくなる回数。立直後の和了率は個人差が約±1.2ポイントしかない
const MIN_HANDS = 1000;
const MIN_HANDS_FOR_DAMA = 3000;
const MIN_RIICHIS_FOR_SUCCESS = 1500;

const compare = (value: number, [low, high]: readonly [number, number]) =>
  value <= low ? -1 : value >= high ? 1 : 0;

/** 立直をどれだけ警戒すべきかの目安。待ちや打点は見ていないので、断定には使えない */
export function readRiichi(phoenix: PhoenixStats | null, players: PlayerCount): RiichiRead | null {
  if (!phoenix || phoenix.hands < MIN_HANDS) return null;
  const t = THRESHOLDS[players];
  const rate = compare(phoenix.riichiRate, t.rate);
  const enough = phoenix.hands * phoenix.riichiRate >= MIN_RIICHIS_FOR_SUCCESS;
  const success = enough ? compare(phoenix.riichiSuccess, t.success) : 0;
  const dama = phoenix.hands >= MIN_HANDS_FOR_DAMA ? compare(phoenix.damaShare, t.dama) : 0;

  const comments = [
    rate < 0
      ? "立直は少なめ。かけてきたら手が整っていることが多そう"
      : rate > 0
        ? "立直は多め。待ちの悪い手や安い手も混じりやすそう"
        : "立直の頻度は標準的",
  ];
  if (success > 0) comments.push("立直後によく和了している");
  if (success < 0) comments.push("立直しても和了は少なめ");
  if (dama > 0) comments.push("ダマも多いので、立直がなくても注意");

  const score = success - rate;
  return { trust: score > 0 ? "高め" : score < 0 ? "低め" : "標準", comments };
}
