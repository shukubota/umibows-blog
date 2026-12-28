import { LEVELS } from "./levels";

/** 選択肢の並び（0 が正解）。毎回同じ順で、正解の位置だけがステップごとに変わる */
export function optionOrder(levelIndex: number, stepIndex: number, count: number): number[] {
  const shift = (levelIndex * 2 + stepIndex * 3 + 1) % count;
  return Array.from({ length: count }, (_, i) => (i + shift) % count);
}

/** 直前の状態には無かった行（infoview で色を付ける） */
export function newLines(before: string[], after: string[]): Set<string> {
  const old = new Set(before.flatMap((g) => g.split("\n")));
  return new Set(
    after.flatMap((g) => g.split("\n")).filter((l) => !old.has(l) && !l.startsWith("case "))
  );
}

/** 保存された進み具合を読む。壊れた値や、範囲外の手数は捨てる */
export function parseProgress(raw: string | null): Record<string, number> {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== "object" || data === null) return {};
  const saved = data as Record<string, unknown>;
  const result: Record<string, number> = {};
  for (const level of LEVELS) {
    const n = saved[level.id];
    if (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= level.steps.length)
      result[level.id] = n;
  }
  return result;
}
