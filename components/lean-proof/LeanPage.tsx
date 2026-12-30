"use client";

import { useState } from "react";
import LeanProof from "./LeanProof";
import LeanTour from "./LeanTour";

type Mode = "tour" | "proof";

const MODES: { id: Mode; title: string; sub: string }[] = [
  { id: "tour", title: "入門：Lean を知る", sub: "予備知識なしで読める5つの例" },
  { id: "proof", title: "挑戦：証明してみる", sub: "三角関数の定理（高校数学＋α）" },
];

export default function LeanPage() {
  const [mode, setMode] = useState<Mode>("tour");
  const show = (next: Mode) => {
    setMode(next);
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="space-y-8">
      <nav aria-label="コース" className="grid gap-2 sm:grid-cols-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-current={mode === m.id ? "page" : undefined}
            onClick={() => show(m.id)}
            className={`rounded-xl border px-4 py-3 text-left transition-colors ${
              mode === m.id
                ? "border-sky-400 bg-sky-400/15"
                : "border-white/10 text-gray-400 hover:bg-white/5"
            }`}
          >
            <span className="block font-semibold text-white">{m.title}</span>
            <span className="text-xs text-gray-400">{m.sub}</span>
          </button>
        ))}
      </nav>
      {mode === "tour" ? <LeanTour onFinish={() => show("proof")} /> : <LeanProof />}
    </div>
  );
}
