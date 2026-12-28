import "katex/dist/katex.min.css";
import type { Metadata } from "next";
import LeanProof from "@/components/lean-proof/LeanProof";

export const metadata: Metadata = {
  title: "Lean で証明を体験 — cos² + sin² = 1 と sin x / x → 1 | Umibows Blog",
  description:
    "定理証明支援系 Lean 4 のタクティクを選びながら、cos² + sin² = 1 と sin x / x の極限をブラウザ上で証明する。",
};

export default function LeanProofPage() {
  return (
    <main className="min-h-screen bg-gray-950 font-sans text-white">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">Lean で証明を体験</h1>
          <p className="max-w-3xl text-sm leading-7 text-gray-400">
            Lean
            は、証明が正しいかをコンピュータが1行ずつ確かめる言語です。次の一手を選び、ゴールの変化と図を見比べながら、三角関数の有名な定理を証明してみましょう。間違えても、Lean
            がどこで止まるかを見られます。
          </p>
        </header>
        <LeanProof />
      </div>
    </main>
  );
}
