"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LEVELS } from "@/lib/lean-proof/levels";
import recordedJson from "@/lib/lean-proof/recorded.json";
import { fullSource, indent, liveUrl } from "@/lib/lean-proof/source";
import { newLines, optionOrder, parseProgress } from "@/lib/lean-proof/play";
import type { Recording } from "@/lib/lean-proof/types";
import { Rich, Tex } from "./Rich";
import { Viz } from "./Viz";

const recording = recordedJson as Recording;
const STORAGE = "lean-proof-progress";

function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#191919]">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
        <h3 className="text-sm font-semibold text-gray-300">{title}</h3>
        {aside}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Goal({ goal, fresh, active }: { goal: string; fresh: Set<string>; active: boolean }) {
  return (
    <div
      className={`overflow-x-auto rounded-lg border px-3 py-2 font-mono text-sm leading-6 ${
        active ? "border-sky-400/40 bg-black/30" : "border-white/10 opacity-60"
      }`}
    >
      {goal.split("\n").map((line, i) => (
        <div
          key={i}
          className={`w-max min-w-full whitespace-pre rounded px-1 ${fresh.has(line) ? "bg-sky-400/15" : ""} ${
            line.startsWith("⊢")
              ? "font-semibold text-sky-200"
              : line.startsWith("case ")
                ? "text-gray-500"
                : "text-gray-200"
          }`}
        >
          {line}
        </div>
      ))}
    </div>
  );
}

const smallButton =
  "rounded-md border border-white/15 px-2.5 py-1 text-xs text-gray-200 transition-colors hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent";

export default function LeanProof() {
  const [levelIndex, setLevelIndex] = useState(0);
  /** ステージごとの、正解した手数 */
  const [progress, setProgress] = useState<Record<string, number>>({});
  /** 表示中の位置（何手目の直後か）。エディタの行クリックで過去に戻れる */
  const [cursor, setCursor] = useState(0);
  /** 直前に試した、正解ではない手 */
  const [tried, setTried] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = parseProgress(localStorage.getItem(STORAGE));
      const first = LEVELS.findIndex((l) => (saved[l.id] ?? 0) < l.steps.length);
      const index = first === -1 ? 0 : first;
      setProgress(saved);
      setLevelIndex(index);
      setCursor(saved[LEVELS[index].id] ?? 0);
    } catch {
      // 保存領域が使えない環境では、進み具合を覚えないだけで遊べる
    }
  }, []);

  const level = LEVELS[levelIndex];
  const record = recording.levels[level.id];
  const done = progress[level.id] ?? 0;
  const finished = done === level.steps.length;
  const atEnd = cursor === done;
  const step = level.steps[done];

  const goalsAt = (n: number) => (n === 0 ? record.initial : record.steps[n - 1].answer.goals);
  const failed = tried !== null && step ? record.steps[done].others[tried] : null;
  const before = failed ? goalsAt(done) : goalsAt(Math.max(0, cursor - 1));
  const goals = failed?.ok ? failed.goals : goalsAt(cursor);
  const fresh = failed && !failed.ok ? new Set<string>() : newLines(before, goals);

  const save = (count: number) => {
    const next = { ...progress, [level.id]: count };
    setProgress(next);
    setCursor(count);
    setTried(null);
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch {
      // 上と同じ
    }
  };
  const open = (index: number) => {
    setLevelIndex(index);
    setCursor(progress[LEVELS[index].id] ?? 0);
    setTried(null);
    setCopied(false);
  };
  const look = (n: number) => {
    setCursor(n);
    setTried(null);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullSource(level.id));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const triedOption = tried !== null && step ? step.others[tried] : null;

  return (
    <div className="space-y-6">
      <nav aria-label="ステージ">
        <ol className="flex flex-wrap gap-2">
          {LEVELS.map((l, i) => {
            const clear = (progress[l.id] ?? 0) === l.steps.length;
            return (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => open(i)}
                  aria-current={i === levelIndex ? "step" : undefined}
                  className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                    i === levelIndex
                      ? "border-sky-400 bg-sky-400/15 text-white"
                      : "border-white/10 text-gray-400 hover:bg-white/5"
                  }`}
                >
                  {l.title}
                  {clear && (
                    <span className="ml-2 text-emerald-400" aria-label="証明済み">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="space-y-3">
        <h2 className="text-xl font-semibold text-white">{level.title}</h2>
        <div className="overflow-x-auto text-lg text-sky-100">
          <Tex tex={`\\displaystyle ${level.tex}`} />
        </div>
        <p className="max-w-3xl text-sm leading-7 text-gray-300">
          <Rich text={level.intro} />
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Panel
            title="証明"
            aside={
              <div className="flex gap-2">
                <button
                  type="button"
                  className={smallButton}
                  disabled={done === 0}
                  onClick={() => save(done - 1)}
                >
                  1手戻す
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={done === 0}
                  onClick={() => save(0)}
                >
                  最初から
                </button>
              </div>
            }
          >
            <div className="font-mono text-sm leading-6">
              {[
                level.statement,
                ...level.steps.slice(0, done).map((s) => indent(s.answer.tactic)),
              ].map((code, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => look(i)}
                  aria-pressed={cursor === i}
                  title="この行の直後のゴールを見る"
                  className={`block w-full whitespace-pre-wrap break-words rounded border-l-2 px-2 text-left ${
                    cursor === i
                      ? "border-sky-400 bg-sky-400/10 text-white"
                      : "border-transparent text-gray-300 hover:bg-white/5"
                  }`}
                >
                  {code}
                </button>
              ))}
              {triedOption && (
                <div
                  className={`whitespace-pre-wrap break-words border-l-2 px-2 ${
                    failed?.ok
                      ? "border-amber-400 text-amber-200"
                      : "border-red-400 text-red-300 underline decoration-red-400 decoration-wavy underline-offset-4"
                  }`}
                >
                  {indent(triedOption.tactic)}
                </div>
              )}
            </div>
          </Panel>

          <Panel
            title={failed && !failed.ok ? "Lean の応答：エラー" : "ゴール（Lean Infoview）"}
            aside={
              !atEnd && (
                <button type="button" className={smallButton} onClick={() => look(done)}>
                  最新の行へ
                </button>
              )
            }
          >
            <div aria-live="polite" className="space-y-2">
              {failed?.error && (
                <pre className="overflow-x-auto rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 font-mono text-xs leading-5 text-red-200">
                  {failed.error}
                </pre>
              )}
              {goals.length === 0 ? (
                <p className="font-mono text-sm text-emerald-300">No goals 🎉</p>
              ) : (
                <>
                  {goals.length > 1 && (
                    <p className="text-xs text-gray-400">
                      残り {goals.length} ゴール（上から順に示す）
                    </p>
                  )}
                  {goals.map((g, i) => (
                    <Goal key={`${cursor}-${i}`} goal={g} fresh={fresh} active={i === 0} />
                  ))}
                </>
              )}
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          {!atEnd ? (
            <Panel title={cursor === 0 ? "定理の主張" : `${cursor} 手目の解説`}>
              <p className="text-sm leading-7 text-gray-300">
                <Rich
                  text={
                    cursor === 0
                      ? "ここが出発点です。`:=` の左が主張、`by` の後ろが証明です。"
                      : level.steps[cursor - 1].answer.note
                  }
                />
              </p>
            </Panel>
          ) : (
            <Panel
              title={finished ? "証明完了" : `次の一手（${done + 1} / ${level.steps.length}）`}
            >
              <div className="space-y-4">
                {done > 0 && tried === null && (
                  <p className="border-l-2 border-emerald-400 pl-3 text-sm leading-7 text-gray-200">
                    <Rich text={level.steps[done - 1].answer.note} />
                  </p>
                )}
                {triedOption && (
                  <p
                    className={`border-l-2 pl-3 text-sm leading-7 text-gray-200 ${
                      failed?.ok ? "border-amber-400" : "border-red-400"
                    }`}
                  >
                    <strong className="mr-2 text-white">
                      {failed?.ok ? "通るけれど、遠回り。" : "この手は通りません。"}
                    </strong>
                    <Rich text={triedOption.note} />
                  </p>
                )}
                {step ? (
                  <>
                    <p className="text-sm leading-7 text-gray-300">
                      <Rich text={step.hint} />
                    </p>
                    <div className="space-y-2">
                      {optionOrder(levelIndex, done, step.others.length + 1).map((k) => {
                        const option = k === 0 ? step.answer : step.others[k - 1];
                        return (
                          <button
                            key={`${level.id}-${done}-${k}`}
                            type="button"
                            onClick={() => (k === 0 ? save(done + 1) : setTried(k - 1))}
                            className={`block w-full whitespace-pre-wrap break-words rounded-lg border px-3 py-2.5 text-left font-mono text-sm text-gray-100 transition-colors ${
                              tried === k - 1
                                ? "border-white/30 bg-white/5"
                                : "border-white/15 hover:border-sky-400 hover:bg-sky-400/10"
                            }`}
                          >
                            {option.tactic}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm leading-7 text-gray-300">
                      <Rich text={level.outro} />
                    </p>
                    <div className="flex flex-wrap gap-2 text-sm">
                      {levelIndex + 1 < LEVELS.length && (
                        <button
                          type="button"
                          onClick={() => open(levelIndex + 1)}
                          className="rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-sky-500"
                        >
                          次へ：{LEVELS[levelIndex + 1].title}
                        </button>
                      )}
                      <a
                        href={liveUrl(level.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-white/15 px-4 py-2 text-gray-200 hover:bg-white/10"
                      >
                        本物の Lean で編集する ↗
                      </a>
                      <button
                        type="button"
                        onClick={copy}
                        className="rounded-lg border border-white/15 px-4 py-2 text-gray-200 hover:bg-white/10"
                      >
                        {copied ? "コピーしました" : "コードをコピー"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </Panel>
          )}

          <Panel title="図で見る">
            <Viz kind={level.viz} levelId={level.id} cursor={cursor} />
          </Panel>
        </div>
      </div>

      <p className="text-xs leading-6 text-gray-500">
        ゴールとエラーは、すべての選択肢を Lean {recording.leanVersion} + Mathlib
        で実行して記録したものです。ブラウザの中で Lean が動いているわけではありません。
      </p>
    </div>
  );
}
