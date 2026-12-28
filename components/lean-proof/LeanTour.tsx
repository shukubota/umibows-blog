"use client";

import { useState } from "react";
import recordedJson from "@/lib/lean-proof/tour-recorded.json";
import { TOUR, type TourChapter, type TourRecording } from "@/lib/lean-proof/tour";
import { Rich } from "./Rich";

const recording = recordedJson as TourRecording;

const TONE = {
  information: { label: "", style: "border-sky-400/40 bg-sky-400/10 text-sky-100" },
  warning: { label: "⚠ 警告", style: "border-amber-400/40 bg-amber-400/10 text-amber-100" },
  error: { label: "✕ エラー", style: "border-red-400/40 bg-red-500/10 text-red-200" },
};

function Chapter({ chapter, number }: { chapter: TourChapter; number: number }) {
  const [picked, setPicked] = useState(0);
  const [asked, setAsked] = useState(false);
  const variant = chapter.variants[picked];
  const { messages } = recording.chapters[chapter.id][picked];

  return (
    <section className="space-y-4 rounded-xl border border-white/10 bg-[#191919] p-4 sm:p-6">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-white">
          {number}. {chapter.title}
        </h2>
        <p className="max-w-3xl text-sm leading-7 text-gray-300">
          <Rich text={chapter.lead} />
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="コード例">
        {chapter.variants.map((v, i) => (
          <button
            key={v.label}
            type="button"
            aria-pressed={i === picked}
            onClick={() => {
              setPicked(i);
              setAsked(false);
            }}
            className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
              i === picked
                ? "border-sky-400 bg-sky-400/15 text-white"
                : "border-white/15 text-gray-300 hover:bg-white/5"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <pre className="whitespace-pre-wrap break-words rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-sm leading-6 text-gray-100">
            {variant.code}
          </pre>
          <button
            type="button"
            disabled={asked}
            onClick={() => setAsked(true)}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-40 disabled:hover:bg-sky-600"
          >
            Lean の返事を見る
          </button>
        </div>

        <div aria-live="polite" className="min-w-0 space-y-3">
          {!asked ? (
            <p className="rounded-lg border border-dashed border-white/15 p-3 text-sm text-gray-500">
              Lean は何と返すでしょう？ 予想してからボタンを押してみてください。
            </p>
          ) : (
            <>
              {messages.length === 0 && (
                <p className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 p-3 text-sm text-emerald-200">
                  ✓ エラーなし（Lean は何も言わずに受け入れました）
                </p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`rounded-lg border p-3 ${TONE[m.severity].style}`}>
                  {TONE[m.severity].label && (
                    <p className="mb-1 text-xs font-semibold">
                      {TONE[m.severity].label}（{m.line} 行目）
                    </p>
                  )}
                  <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-6">
                    {m.text}
                  </pre>
                </div>
              ))}
              <p className="text-sm leading-7 text-gray-200">
                <Rich text={variant.note} />
              </p>
            </>
          )}
        </div>
      </div>

      <p className="border-t border-white/10 pt-3 text-sm font-semibold text-white">
        <Rich text={chapter.point} />
      </p>
    </section>
  );
}

export default function LeanTour({ onFinish }: { onFinish: () => void }) {
  return (
    <div className="space-y-6">
      {TOUR.map((c, i) => (
        <Chapter key={c.id} chapter={c} number={i + 1} />
      ))}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">何に使われている？</h2>
        <p className="max-w-3xl text-sm leading-7 text-gray-300">
          数学の定理を集めた巨大なライブラリ Mathlib
          の開発や、間違いが許されないソフトウェアの検証、 AI
          が書いた証明の答え合わせなどに使われています。
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-500"
        >
          証明に挑戦する
        </button>
      </section>
      <p className="text-xs leading-6 text-gray-500">
        返事は、すべてのコードを Lean {recording.leanVersion}{" "}
        で実行して記録したものです。ブラウザの中で Lean が動いているわけではありません。
      </p>
    </div>
  );
}
