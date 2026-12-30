import "katex/dist/katex.min.css";
import type { Metadata } from "next";
import LeanPage from "@/components/lean-proof/LeanPage";

export const metadata: Metadata = {
  title: "Lean ってどんな言語？ — 証明をコンパイルする | Umibows Blog",
  description:
    "証明の正しさをコンパイラが確かめる言語 Lean 4 を、小さなコード例と実際の返事で知る入門。cos² + sin² = 1 や sin x / x の極限の証明にも挑戦できる。",
};

export default function LeanProofPage() {
  return (
    <main className="min-h-screen bg-gray-950 font-sans text-white">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">Lean ってどんな言語？</h1>
          <p className="max-w-3xl text-sm leading-7 text-gray-400">
            Lean
            は、プログラムと数学の証明を同じ書き方で書ける言語です。証明が間違っていれば、コンパイルが通りません。まずは小さなコードで、Lean
            が何に「はい」と言い、何を断るのかを見てみましょう。
          </p>
        </header>
        <LeanPage />
      </div>
    </main>
  );
}
