/**
 * lib/lean-proof/levels.ts の全タクティクを実際の Lean で走らせ、
 * ゴールとエラーを lib/lean-proof/recorded.json に記録する。
 *
 *   LEAN_PROJECT=/path/to/mathlib4 npx tsx scripts/lean-proof/record.ts
 *
 * LEAN_PROJECT は Mathlib をビルド済み（lake exe cache get 済み）のプロジェクト。lake に PATH が要る。
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LEVELS, PREAMBLE } from "../../lib/lean-proof/levels";
import { fingerprint, indent, levelSource } from "../../lib/lean-proof/source";
import type { ProofLevel, RecordedResult, Recording } from "../../lib/lean-proof/types";

const project = process.env.LEAN_PROJECT;
if (!project) throw new Error("LEAN_PROJECT に Mathlib のあるプロジェクトを指定してください");

interface Message {
  severity: "error" | "warning" | "information";
  data: string;
  pos: { line: number };
}

const lines: string[] = [];
const push = (text: string) => lines.push(...text.split("\n"));
interface Probe {
  /** 調べたい手の行範囲と、直後の trace_state の行（1始まり） */
  from: number;
  trace: number;
  end: number;
}

let counter = 0;
function probe(level: ProofLevel, done: number, tactic?: string): Probe {
  push("");
  push(levelSource(level, done).replace(/^theorem \S+/, `theorem probe_${counter++}`));
  const from = lines.length + 1;
  if (tactic) push(indent(tactic));
  push("  trace_state");
  const trace = lines.length;
  push("  all_goals sorry");
  return { from, trace, end: lines.length };
}

push(PREAMBLE);
const plan = LEVELS.map((level) => {
  const initial = probe(level, 0);
  const steps = level.steps.map((s, i) => ({
    answer: probe(level, i, s.answer.tactic),
    others: s.others.map((o) => probe(level, i, o.tactic)),
  }));
  push("");
  const from = lines.length + 1;
  // 後のステージから参照するので、完成した証明は元の名前で置く
  push(levelSource(level));
  return { level, initial, steps, proof: { from, end: lines.length } };
});

const dir = mkdtempSync(join(tmpdir(), "lean-proof-"));
const file = join(dir, "Probe.lean");
writeFileSync(file, lines.join("\n") + "\n");
const run = spawnSync("lake", ["env", "lean", "--json", file], {
  cwd: project,
  encoding: "utf8",
  maxBuffer: 1 << 26,
});
if (run.error) throw run.error;
rmSync(dir, { recursive: true });
const messages: Message[] = run.stdout
  .split("\n")
  .filter((l) => l.startsWith("{"))
  .map((l) => JSON.parse(l));
if (messages.length === 0) throw new Error(`Lean の出力がありません\n${run.stderr}`);

const between = (a: number, b: number) => (m: Message) => m.pos.line >= a && m.pos.line <= b;

function read(p: Probe): RecordedResult {
  const error = messages.find((m) => m.severity === "error" && between(p.from, p.trace - 1)(m));
  if (error) return { ok: false, goals: [], error: error.data.trim() };
  const late = messages.find((m) => m.severity === "error" && between(p.trace, p.end)(m));
  const state = messages.find((m) => m.severity === "information" && m.pos.line === p.trace);
  const text = state?.data.trim() ?? "";
  const goals = text === "" || text === "no goals" ? [] : text.split("\n\n");
  if (late && goals.length > 0) throw new Error(late.data);
  return { ok: true, goals };
}

const version = spawnSync("lake", ["env", "lean", "--version"], { cwd: project, encoding: "utf8" });
const recording: Recording = {
  leanVersion: /version ([^,]+)/.exec(version.stdout)?.[1] ?? "unknown",
  levels: {},
};
for (const { level, initial, steps, proof } of plan) {
  const bad = messages.filter(
    (m) => m.severity !== "information" && between(proof.from, proof.end)(m)
  );
  if (bad.length)
    throw new Error(`${level.id} の証明が通りません:\n${bad.map((m) => m.data).join("\n")}`);
  recording.levels[level.id] = {
    fingerprint: fingerprint(level),
    initial: read(initial).goals,
    steps: steps.map((s) => ({ answer: read(s.answer), others: s.others.map(read) })),
  };
}
writeFileSync("lib/lean-proof/recorded.json", JSON.stringify(recording, null, 2) + "\n");
console.log(`記録しました（Lean ${recording.leanVersion}、${counter} 状態）`);
