import { LEVELS, PREAMBLE } from "./levels";
import type { ProofLevel } from "./types";

export function indent(tactic: string): string {
  return tactic
    .split("\n")
    .map((l) => `  ${l}`)
    .join("\n");
}

/** 途中まで（steps 手目まで）の証明。省略時は最後まで */
export function levelSource(level: ProofLevel, steps = level.steps.length): string {
  return [level.statement, ...level.steps.slice(0, steps).map((s) => indent(s.answer.tactic))].join(
    "\n"
  );
}

/** そのステージまでの定理をすべて含む、単体で通る Lean ファイル */
export function fullSource(levelId: string): string {
  const end = LEVELS.findIndex((l) => l.id === levelId);
  return [PREAMBLE, ...LEVELS.slice(0, end + 1).map((l) => levelSource(l))].join("\n\n") + "\n";
}

/** Lean 公式の Web エディタで開くリンク */
export function liveUrl(levelId: string): string {
  return `https://live.lean-lang.org/#code=${encodeURIComponent(fullSource(levelId))}`;
}

/** 記録とずれていないかを調べるための指紋（定理文と全タクティク） */
export function fingerprint(level: ProofLevel): string {
  return JSON.stringify([
    level.statement,
    level.steps.map((s) => [s.answer.tactic, s.others.map((o) => o.tactic)]),
  ]);
}
