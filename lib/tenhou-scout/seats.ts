import type { PlayerCount, ScoutTarget } from "./types";

/** 画面から読み取った1席分。空席・読めない席は name が空文字 */
export interface SeatReading {
  name: string;
  dan: string;
  rate: number;
}

/** 自分・下家・対面・上家の順の読み取り結果を、検索対象に直す */
export function seatsToTargets(
  seats: SeatReading[],
  savedSelf?: string
): { players: PlayerCount; self?: ScoutTarget; targets: ScoutTarget[] } {
  const toTarget = (s: SeatReading): ScoutTarget => ({
    name: s.name,
    dan: s.dan || undefined,
    rate: s.rate > 0 ? s.rate : undefined,
  });
  const isRegistered = (s: SeatReading) => s.name !== "" && s.name !== "NoName";
  const [mine, ...others] = seats;
  const occupied = seats.filter((s) => s.name !== "").length;
  // 自分のIDは保存済みの値のほうが確実なので、読み取り結果より優先する
  const selfName = savedSelf ?? (isRegistered(mine) ? mine.name : undefined);
  return {
    players: occupied === 3 ? 3 : 4,
    self: selfName ? { ...toTarget(mine), name: selfName } : undefined,
    targets: others.filter(isRegistered).map(toTarget),
  };
}
