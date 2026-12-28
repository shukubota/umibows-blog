import type { ProofLevel } from "./types";

export const PREAMBLE = `import Mathlib

open Real Filter Topology`;

const sinc = "fun x : ℝ => sin x / x";

export const LEVELS: ProofLevel[] = [
  {
    id: "and-swap",
    title: "練習：かつを入れ替える",
    tex: "p \\land q \\;\\Rightarrow\\; q \\land p",
    intro:
      "Lean では、いま証明すべきこと（**ゴール** `⊢`）を、**タクティク**という手で変形していきます。ゴールが無くなれば証明完了です。まずは「$p$ かつ $q$ なら、$q$ かつ $p$」で操作に慣れましょう。",
    statement: "theorem and_swap' (p q : Prop) (h : p ∧ q) : q ∧ p := by",
    viz: "logic",
    steps: [
      {
        hint: "ゴールは `q ∧ p`。「かつ」を示すには、両方を1つずつ示せばよいです。",
        answer: {
          tactic: "constructor",
          note: "ゴールが `q` と `p` の2つに分かれました。上から順に片付けます。",
        },
        others: [
          {
            tactic: "exact h",
            note: "`h` は `p ∧ q` で、ゴールの `q ∧ p` とは順番が違います。Lean は「見た目が似ている」では通してくれません。",
          },
          { tactic: "rfl", note: "`rfl` は左右が同じ等式などを示す手です。ここでは使えません。" },
        ],
      },
      {
        hint: "最初のゴールは `q`。仮定 `h : p ∧ q` の右側が使えます。",
        answer: { tactic: "exact h.2", note: "`h.2` は `h` の右側、つまり `q` の証明です。" },
        others: [{ tactic: "exact h.1", note: "`h.1` は左側の `p` の証明です。欲しいのは `q`。" }],
      },
      {
        hint: "残りは `p` だけです。",
        answer: {
          tactic: "exact h.1",
          note: "`h.1` は `p` の証明。これでゴールが無くなりました。",
        },
        others: [
          { tactic: "exact h.2", note: "`h.2` は `q` の証明です。もう使い終わった側ですね。" },
        ],
      },
    ],
    outro: "これが Lean の証明の流れです。同じ要領で、三角関数に進みましょう。",
  },
  {
    id: "cos-sq-add-sin-sq",
    title: "cos² + sin² = 1",
    tex: "\\cos^2 x + \\sin^2 x = 1",
    intro:
      "加法定理から $\\cos^2 x + \\sin^2 x = 1$ を導きます。アイデアは「$x$ だけ回して $-x$ だけ戻すと、元の位置に帰る」こと。つまり $\\cos(x + (-x)) = \\cos 0 = 1$ です。",
    statement: "theorem cos_sq_add_sin_sq' (x : ℝ) : cos x ^ 2 + sin x ^ 2 = 1 := by",
    viz: "circle",
    steps: [
      {
        hint: "加法定理 `cos_add a b : cos (a + b) = cos a * cos b - sin a * sin b` に、何を代入すると `cos 0` が作れるでしょう？",
        answer: {
          tactic: "have h := cos_add x (-x)",
          note: "`have` は分かっている事実を仮定に加える手です。左辺の $x + (-x)$ は、このあと $0$ になります。",
        },
        others: [
          {
            tactic: "have h := cos_add x x",
            note: "正しい式ですが、出てくるのは2倍角の公式 $\\cos 2x$ です。$1$ が現れず、この先が続きません。",
          },
          {
            tactic: "rfl",
            note: "左辺と右辺は、定義を開くだけでは同じになりません。証明が必要な等式です。",
          },
        ],
      },
      {
        hint: "`h` に `cos (-x)` と `sin (-x)` があります。偶関数・奇関数の性質で $-x$ を消しましょう。",
        answer: {
          tactic: "rw [cos_neg, sin_neg] at h",
          note: "$\\cos(-x) = \\cos x$、$\\sin(-x) = -\\sin x$ で書き換えました。`at h` は「仮定 `h` の中を」という指定です。",
        },
        others: [
          {
            tactic: "rw [cos_neg, sin_neg]",
            note: "`at h` が無いと、書き換えの対象はゴールになります。ゴールには `cos (-x)` がありません。",
          },
          {
            tactic: "linarith",
            note: "`linarith` から見ると、`cos (-x)` と `cos x` は無関係な別の値です。まだ材料が足りません。",
          },
        ],
      },
      {
        hint: "`h` の左辺は `cos (x + -x)`。中身を $0$ にして、$\\cos 0 = 1$ を使います。",
        answer: {
          tactic: "rw [add_neg_cancel, cos_zero] at h",
          note: "左辺が $1$ になりました。`h` は $1 = \\cos x\\cos x - \\sin x\\,(-\\sin x)$ です。",
        },
        others: [
          {
            tactic: "rw [cos_zero] at h",
            note: "人間には $x + (-x) = 0$ が見えますが、`rw` は書かれた形どおりの `cos 0` を探します。先に $0$ へ直す必要があります。",
          },
        ],
      },
      {
        hint: "`h` を整理すれば、ゴールと同じ式です。あとは単なる計算。",
        answer: {
          tactic: "linarith",
          note: "`linarith` が式を整理し、$-\\sin x \\cdot (-\\sin x) = \\sin^2 x$ も含めて `h` からゴールを導きました。",
        },
        others: [
          {
            tactic: "exact h",
            note: "数学的には同じ内容でも、`h` とゴールは式の形が違います。`exact` は形の一致を求めます。",
          },
        ],
      },
    ],
    outro:
      "加法定理と $\\cos 0 = 1$、偶奇性だけで示せました。Mathlib にも `cos_sq_add_sin_sq` として入っています。",
  },
  {
    id: "sin-div-lt-one",
    title: "sin x / x を上から押さえる",
    tex: "0 < x \\;\\Rightarrow\\; \\frac{\\sin x}{x} < 1",
    intro:
      "ここから4ステージかけて $\\sin x / x$ の極限を求めます。作戦は**はさみうち**。まず上側の壁 $1$ です。図では、内側の三角形の面積 $\\tfrac12\\sin x$ が扇形の面積 $\\tfrac12 x$ より小さいことに当たります。",
    statement: "theorem sin_div_lt_one {x : ℝ} (hx : 0 < x) : sin x / x < 1 := by",
    viz: "sector",
    steps: [
      {
        hint: "分数のままでは扱いにくいので、両辺に $x$ を掛けたい。$x > 0$ の証拠 `hx` が要ります。",
        answer: {
          tactic: "rw [div_lt_one hx]",
          note: "$x > 0$ なので、$\\sin x / x < 1$ は $\\sin x < x$ と同じことです。",
        },
        others: [
          {
            tactic: "exact sin_lt hx",
            note: "`sin_lt hx` は `sin x < x` の証明です。惜しいですが、ゴールはまだ割り算の形です。",
          },
          {
            tactic: "linarith",
            note: "$\\sin x$ と $x$ の大小について、`linarith` は何も知りません。",
          },
        ],
      },
      {
        hint: "三角形 < 扇形、つまり $\\sin x < x$。Mathlib には `sin_lt : 0 < x → sin x < x` があります。",
        answer: { tactic: "exact sin_lt hx", note: "上側の壁ができました。" },
        others: [
          {
            tactic: "exact lt_tan hx",
            note: "`lt_tan` は $x < \\tan x$ の側です。こちらは次のステージで使います。",
          },
        ],
      },
    ],
    outro: "$\\sin x / x$ は $1$ を超えません。次は下側の壁です。",
  },
  {
    id: "cos-lt-sin-div",
    title: "sin x / x を下から押さえる",
    tex: "0 < x < \\tfrac{\\pi}{2} \\;\\Rightarrow\\; \\cos x < \\frac{\\sin x}{x}",
    intro:
      "下側の壁は $\\cos x$。図の扇形（面積 $\\tfrac12 x$）が、外側の三角形（面積 $\\tfrac12\\tan x$）より小さいことから出てきます。",
    statement:
      "theorem cos_lt_sin_div {x : ℝ} (h0 : 0 < x) (h1 : x < π / 2) : cos x < sin x / x := by",
    viz: "sector",
    steps: [
      {
        hint: "扇形 < 外側の三角形、つまり $x < \\tan x$ を仮定に加えましょう。",
        answer: {
          tactic: "have ht := lt_tan h0 h1",
          note: "$0 < x < \\pi/2$ のとき $x < \\tan x$。図の扇形と外側の三角形の比較です。",
        },
        others: [
          {
            tactic: "have ht := sin_lt h0",
            note: "正しい事実ですが、$\\sin x$ を上から押さえる式です。下から押さえたいので向きが合いません。",
          },
          {
            tactic: "have ht := lt_tan h0",
            note: "通りますが、`ht` は「$x < \\pi/2$ ならば…」という条件つきのままです。`h1` も渡しましょう。",
          },
        ],
      },
      {
        hint: "$\\tan x = \\sin x / \\cos x$ の分母を払うために、$\\cos x > 0$ が必要です。",
        answer: {
          tactic: "have hc : 0 < cos x := cos_pos_of_mem_Ioo ⟨by linarith, h1⟩",
          note: "$-\\pi/2 < x < \\pi/2$ なら $\\cos x > 0$。Lean は「分母が正」という、手書きでは省きがちな確認も求めます。",
        },
        others: [
          {
            tactic: "have hc : 0 < cos x := by linarith",
            note: "$\\cos x$ の符号は、足し算と定数倍だけでは分かりません。",
          },
        ],
      },
      {
        hint: "`ht` を $\\sin$ と $\\cos$ の式に直し、分母 $\\cos x$ を払いましょう。",
        answer: {
          tactic: "rw [tan_eq_sin_div_cos, lt_div_iff₀ hc] at ht",
          note: "$x < \\sin x / \\cos x$ が $x \\cos x < \\sin x$ になりました。",
        },
        others: [
          {
            tactic: "rw [lt_div_iff₀ hc] at ht",
            note: "まだ `tan x` のままなので、割り算の形が見つかりません。",
          },
        ],
      },
      {
        hint: "今度はゴールの分母 $x$ を払います。",
        answer: {
          tactic: "rw [lt_div_iff₀ h0]",
          note: "ゴールは $\\cos x \\cdot x < \\sin x$。`ht` とは掛ける順番だけが違います。",
        },
        others: [
          {
            tactic: "exact ht",
            note: "`ht` は掛け算の形、ゴールは割り算の形です。まず形をそろえます。",
          },
        ],
      },
      {
        hint: "`ht` とゴールの違いは、掛け算の順番だけです。",
        answer: {
          tactic: "linarith",
          note: "`linarith` は掛け算の順番をそろえてから比べてくれます。",
        },
        others: [
          {
            tactic: "exact ht",
            note: "`x * cos x` と `cos x * x` は、Lean には別の式です。",
          },
        ],
      },
    ],
    outro: "$\\cos x < \\sin x / x < 1$ がそろいました。いよいよはさみうちです。",
  },
  {
    id: "sinc-right",
    title: "はさみうち：右から近づける",
    tex: "\\lim_{x \\to +0} \\frac{\\sin x}{x} = 1",
    intro:
      "$x$ を正の側から $0$ に近づけます。`Tendsto f (𝓝[>] 0) (𝓝 1)` は「$x$ が右から $0$ に近づくとき $f(x)$ が $1$ に近づく」という意味です。前の2ステージで示した定理も使えます。",
    statement: `theorem sinc_right : Tendsto (${sinc}) (𝓝[>] 0) (𝓝 1) := by`,
    viz: "graph",
    steps: [
      {
        hint: "まず下の壁 $\\cos x$ が $1$ に近づくことを用意します。$\\cos$ は連続で、$\\cos 0 = 1$ です。",
        answer: {
          tactic:
            "have hcos : Tendsto cos (𝓝[>] 0) (𝓝 1) := by\n  simpa using (continuous_cos.tendsto 0).mono_left nhdsWithin_le_nhds",
          note: "連続性から $\\cos x \\to \\cos 0 = 1$。`mono_left` で「両側から」を「右から」に絞っています。",
        },
        others: [
          {
            tactic: "exact continuous_cos.tendsto 0",
            note: "これは $\\cos$ の極限の話で、ゴールの $\\sin x / x$ とは関数が違います。",
          },
        ],
      },
      {
        hint: "下の壁 `hcos` と、上の壁（定数 $1$）ではさみます。",
        answer: {
          tactic: "apply tendsto_of_tendsto_of_tendsto_of_le_of_le' hcos tendsto_const_nhds",
          note: "はさみうちの原理です。残る仕事は「$0$ の右側の近くで、下の壁以上・上の壁以下」の2つ。`∀ᶠ` は「十分近くではいつも」と読みます。",
        },
        others: [
          {
            tactic: "exact hcos",
            note: "壁が $1$ に近づくだけでは、間の関数のことはまだ言えません。",
          },
        ],
      },
      {
        hint: "下の壁は $0 < x < \\pi/2$ で成り立つのでした。その範囲に絞りましょう。",
        answer: {
          tactic: "filter_upwards [Ioo_mem_nhdsGT (half_pos pi_pos)] with x hx",
          note: "「十分近く」として区間 $(0, \\pi/2)$ を選びました。`hx` がその範囲にいる証拠です。",
        },
        others: [
          {
            tactic: "intro x",
            note: "`∀ᶠ` はふつうの `∀` とは違い、すべての $x$ についての主張ではありません。先に「どこまで近づくか」を決めます。",
          },
        ],
      },
      {
        hint: "前のステージの `cos_lt_sin_div` がそのまま使えます。`.le` で `<` を `≤` に弱めます。",
        answer: {
          tactic: "exact (cos_lt_sin_div hx.1 hx.2).le",
          note: "自分で証明した定理を部品として使いました。下の壁は完成です。",
        },
        others: [
          {
            tactic: "exact (sin_div_lt_one hx.1).le",
            note: "それは上の壁です。いまのゴールは下の壁。",
          },
        ],
      },
      {
        hint: "上の壁は $x > 0$ だけで成り立ちます。",
        answer: {
          tactic: "filter_upwards [self_mem_nhdsWithin] with x hx",
          note: "「右から近づく」ので $x > 0$ です。`hx` がその証拠になります。",
        },
        others: [
          {
            tactic: "exact (sin_div_lt_one hx).le",
            note: "使う定理は合っていますが、まだ `x` も `hx` も用意されていません。",
          },
        ],
      },
      {
        hint: "`sin_div_lt_one` の出番です。",
        answer: {
          tactic: "exact (sin_div_lt_one hx).le",
          note: "上下の壁がそろい、はさみうち完了です。",
        },
        others: [
          {
            tactic: "exact sin_div_lt_one hx",
            note: "`<` と `≤` は別の主張です。`.le` で弱めてから渡します。",
          },
        ],
      },
    ],
    outro: "右側からの極限が出ました。あとは左側です。",
  },
  {
    id: "sinc-tendsto",
    title: "仕上げ：両側から近づける",
    tex: "\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1",
    intro:
      "負の側も示します。$\\sin(-x)/(-x) = \\sin x / x$ なので、$|x|$ に置き換えても値は変わりません。これで右側の結果をそのまま使えます。`𝓝[≠] 0` は「$0$ 自身を除いて $0$ に近づく」ことです。",
    statement: `theorem sinc_tendsto : Tendsto (${sinc}) (𝓝[≠] 0) (𝓝 1) := by`,
    viz: "graph",
    steps: [
      {
        hint: "$x \\to 0$ なら $|x| \\to +0$。これを `sinc_right` と合成します。",
        answer: {
          tactic: "have h := sinc_right.comp tendsto_abs_nhdsNE_zero",
          note: "`h` は「$\\sin|x| / |x| \\to 1$」という主張です。",
        },
        others: [
          {
            tactic: "exact sinc_right",
            note: "`𝓝[>] 0`（右から）と `𝓝[≠] 0`（両側から）は違います。左側の話がまだです。",
          },
        ],
      },
      {
        hint: "$\\sin|x|/|x|$ と $\\sin x/x$ が等しい関数なら、極限も同じです。",
        answer: {
          tactic: "apply h.congr",
          note: "残りは「どの $x$ でも両者の値が等しい」ことだけ。極限の話が、ふつうの等式の話になりました。",
        },
        others: [
          {
            tactic: "exact h",
            note: "`h` は $|x|$ を代入した関数についての主張です。Lean は2つの関数が定義だけで一致するかを調べ続け、時間切れになりました。等しい理由を示す必要があります。",
          },
        ],
      },
      {
        hint: "`∀ x` を示すには、$x$ を1つ取ります。",
        answer: { tactic: "intro x", note: "好きな $x$ を1つ固定しました。" },
        others: [
          {
            tactic: "rfl",
            note: "ゴールは等式ではなく `∀` で始まる主張です。まず $x$ を1つ取りましょう。",
          },
        ],
      },
      {
        hint: "$|x|$ は $x$ か $-x$ のどちらか。場合分けします。",
        answer: {
          tactic: "rcases abs_choice x with hx | hx",
          note: "ゴールが2つになりました。上が $|x| = x$、下が $|x| = -x$ の場合です。",
        },
        others: [
          {
            tactic: "linarith",
            note: "割り算と絶対値の入った等式は、`linarith` の守備範囲の外です。",
          },
        ],
      },
      {
        hint: "$|x| = x$ の場合。代入するだけです。",
        answer: { tactic: "· simp [hx]", note: "`simp` が `hx` を代入して整理しました。" },
        others: [
          {
            tactic: "· exact hx",
            note: "`hx` は $|x| = x$ で、ゴールの等式そのものではありません。",
          },
        ],
      },
      {
        hint: "$|x| = -x$ の場合。$\\sin(-x) = -\\sin x$ でマイナスが打ち消し合います。",
        answer: {
          tactic: "· simp [hx]",
          note: "$\\dfrac{-\\sin x}{-x} = \\dfrac{\\sin x}{x}$。`simp` は `sin_neg` も知っています。",
        },
        others: [
          {
            tactic: "· exact hx",
            note: "`hx` は $|x| = -x$ で、ゴールの等式そのものではありません。",
          },
        ],
      },
    ],
    outro: "$\\sin x / x \\to 1$ を、面積の比較から両側の極限まで証明しました。",
  },
  {
    id: "sinc-not-zero",
    title: "おまけ：極限は 0 ではない",
    tex: "\\lim_{x \\to 0} \\frac{\\sin x}{x} \\neq 0",
    intro:
      "分子の $\\sin x$ は $0$ に近づくので、$\\sin x / x$ も $0$ に行きそうに見えます。そうならないことも Lean で証明できます。",
    statement: `theorem sinc_not_zero : ¬ Tendsto (${sinc}) (𝓝[≠] 0) (𝓝 0) := by`,
    viz: "graph-zero",
    steps: [
      {
        hint: "「〜でない」を示すには、「〜だ」と仮定して矛盾を出します。",
        answer: {
          tactic: "intro h",
          note: "「極限が $0$」と仮定しました。目標は矛盾 `False` です。",
        },
        others: [
          {
            tactic: "exact sinc_tendsto",
            note: "「$1$ に近づく」と「$0$ に近づかない」は、Lean には別の主張です。間をつなぐ必要があります。",
          },
        ],
      },
      {
        hint: "極限は1つしかありません。$1$ に近づくことは、もう証明済みです。",
        answer: {
          tactic: "have h01 := tendsto_nhds_unique h sinc_tendsto",
          note: "極限の一意性から $0 = 1$ が出ました。",
        },
        others: [
          { tactic: "exact h", note: "`h` は仮定した極限であって、矛盾 `False` ではありません。" },
        ],
      },
      {
        hint: "`0 = 1` は明らかに偽です。",
        answer: {
          tactic: "norm_num at h01",
          note: "$0 = 1$ が偽だと計算で確かめ、矛盾が出ました。",
        },
        others: [{ tactic: "rfl", note: "ゴールは等式ではなく `False` です。" }],
      },
    ],
    outro: "直感に反して、極限は $0$ ではなく $1$ でした。",
  },
];
