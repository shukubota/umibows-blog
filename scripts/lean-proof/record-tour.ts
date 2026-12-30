/**
 * lib/lean-proof/tour.ts のコードを実際の Lean で走らせ、返事を tour-recorded.json に記録する。
 * Mathlib は不要で、lean に PATH が通っていればよい。
 *
 *   npx tsx scripts/lean-proof/record-tour.ts
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { TOUR, type TourMessage, type TourRecording } from "../../lib/lean-proof/tour";

function lean(args: string[], input?: string): string {
  const run = spawnSync("lean", args, { input, encoding: "utf8" });
  if (run.error) throw run.error;
  return run.stdout;
}

function messages(code: string): TourMessage[] {
  return lean(["--stdin", "--json"], code + "\n")
    .split("\n")
    .filter((l) => l.startsWith("{"))
    .map((l) => JSON.parse(l))
    .map((m) => ({ severity: m.severity, line: m.pos.line, text: m.data.trim() }));
}

const recording: TourRecording = {
  leanVersion: /version ([^,]+)/.exec(lean(["--version"]))?.[1] ?? "unknown",
  chapters: Object.fromEntries(
    TOUR.map((c) => [c.id, c.variants.map(({ code }) => ({ code, messages: messages(code) }))])
  ),
};
writeFileSync("lib/lean-proof/tour-recorded.json", JSON.stringify(recording, null, 2) + "\n");
console.log(`記録しました（Lean ${recording.leanVersion}）`);
