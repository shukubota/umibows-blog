import type { ScoutRequest } from "./targets";
import type { ScoutTarget } from "./types";

export const SEAT_LABELS = ["自分", "下家", "対面", "上家"];

/** 画面から読み取った1席分。空席・読めない席は name が空文字 */
export interface SeatReading {
  name: string;
  dan: string;
  rate: number;
}

/**
 * 自分・下家・対面・上家の順の読み取り結果を、検索対象に直す。
 * 名前を読めなかった席があれば、notice で知らせる。
 */
export function seatsToTargets(
  seats: SeatReading[],
  savedSelf?: string
): ScoutRequest & { notice?: string } {
  const toTarget = (s: SeatReading): ScoutTarget => ({
    name: s.name,
    dan: s.dan || undefined,
    rate: s.rate > 0 ? s.rate : undefined,
  });
  const isRegistered = (s: SeatReading) => s.name !== "" && s.name !== "NoName";
  // 名前を読めなくても、段位かレートが見えていれば人がいる
  const isBlank = (s: SeatReading) => s.name === "" && s.dan === "" && s.rate <= 0;
  const [mine, ...others] = seats;
  // 自分の席は必ず埋まっているので、空席は相手の席だけで数える
  const players = others.filter(isBlank).length === 1 ? 3 : 4;
  // 自分のIDは保存済みの値のほうが確実なので、読み取り結果より優先する
  const selfName = savedSelf ?? (isRegistered(mine) ? mine.name : undefined);

  const emptySeat = players === 3 ? others.findIndex(isBlank) + 1 : -1;

  const notices: string[] = [];
  const unread = SEAT_LABELS.filter(
    (_, i) => seats[i].name === "" && i !== emptySeat && !(i === 0 && savedSelf)
  ).join("・");
  if (unread) notices.push(`${unread}の名前を読み取れませんでした。下の入力欄でIDを足せます`);
  if (players === 3) {
    notices.push(
      `${SEAT_LABELS[emptySeat]}の名札が見えないため三麻として表示しています。四麻なら上のボタンで切り替えてください`
    );
  }
  return {
    players,
    self: selfName ? { ...toTarget(mine), name: selfName } : undefined,
    selfIsGuess: (!savedSelf && selfName !== undefined) || undefined,
    targets: others.filter(isRegistered).map(toTarget),
    notice: notices.join("。") || undefined,
  };
}
