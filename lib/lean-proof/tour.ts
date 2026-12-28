export interface TourVariant {
  /** 切り替えボタンの文字 */
  label: string;
  /** 単体で Lean に渡せるコード */
  code: string;
  note: string;
}

export interface TourChapter {
  id: string;
  title: string;
  lead: string;
  variants: TourVariant[];
  /** この章で覚えてほしい一言 */
  point: string;
}

export interface TourMessage {
  severity: "information" | "warning" | "error";
  line: number;
  text: string;
}

export interface TourRecording {
  leanVersion: string;
  /** 章 id → 選択肢ごとの、実行したコードと Lean の返事 */
  chapters: Record<string, { code: string; messages: TourMessage[] }[]>;
}

const double = "def double (n : Nat) : Nat := n + n";
const buggy = "def double (n : Nat) : Nat := n * n";

export const TOUR: TourChapter[] = [
  {
    id: "program",
    title: "ふつうのプログラミング言語",
    lead: "Lean では、関数を書いて動かせます。`def` が関数の定義、`#eval` が「計算して見せて」という命令です。",
    variants: [
      {
        label: "数を2倍する",
        code: `${double}\n\n#eval double 21`,
        note: "`Nat` は 0 以上の整数の型です。TypeScript なら `(n: number) => n + n` に当たります。",
      },
      {
        label: "文字をつなぐ",
        code: 'def greet (name : String) : String :=\n  "こんにちは、" ++ name\n\n#eval greet "Lean"',
        note: "文字列も扱えます。`++` は連結です。",
      },
      {
        label: "リストを処理する",
        code: "#eval [3, 1, 4, 1, 5].map (fun n => n * 10)",
        note: "`map` や無名関数もあります。Lean は関数型言語の仲間です。",
      },
    ],
    point: "まずは、型のある関数型言語です。",
  },
  {
    id: "types",
    title: "何にでも型がある",
    lead: "`#check` は「これの型は何？」と聞く命令です。数や文字だけでなく、数学の**主張**にも型があります。",
    variants: [
      { label: "42", code: "#check 42", note: "数の型は `Nat` です。" },
      { label: '"hello"', code: '#check "hello"', note: "文字列の型は `String` です。" },
      {
        label: "1 + 1 = 2",
        code: "#check 1 + 1 = 2",
        note: "等式の型は `Prop`、つまり「主張」です。`true` に計算されるのではなく、主張のまま扱われます。",
      },
      {
        label: "1 + 1 = 3",
        code: "#check 1 + 1 = 3",
        note: "間違った主張も `Prop` です。主張として書けることと、正しいことは別の話です。",
      },
    ],
    point: "数学の主張も、数や文字列と同じようにコードの部品になります。",
  },
  {
    id: "proof",
    title: "証明が無いとコンパイルが通らない",
    lead: "`theorem 名前 : 主張 := 証明` と書くと、Lean はその証明が正しいかを調べます。`rfl` は「両辺を計算すれば同じ」という、いちばん簡単な証明です。",
    variants: [
      {
        label: "1 + 1 = 2",
        code: "theorem my_theorem : 1 + 1 = 2 := rfl",
        note: "エラーなし。これが「証明できた」という合図です。",
      },
      {
        label: "1 + 1 = 3",
        code: "theorem my_theorem : 1 + 1 = 3 := rfl",
        note: "嘘の主張は通りません。型の合わない値を渡したときと同じ、コンパイルエラーになります。",
      },
    ],
    point: "Lean では「コンパイルが通る＝証明が正しい」です。",
  },
  {
    id: "test-vs-proof",
    title: "テストは一部、証明は全部",
    lead: "`double n` が本当に $2n$ かを確かめます。バグ入りの `double` は `n * n` と書き間違えています。テストと証明で、結果はどう変わるでしょう？",
    variants: [
      {
        label: "正しい関数をテスト",
        code: `${double}\n\n#eval double 0 == 2 * 0\n#eval double 2 == 2 * 2`,
        note: "どちらも `true`。ただし、確かめたのは 0 と 2 だけです。",
      },
      {
        label: "バグ入りをテスト",
        code: `${buggy}\n\n#eval double 0 == 2 * 0\n#eval double 2 == 2 * 2`,
        note: "バグがあるのに、こちらも両方 `true`。$0 \\times 0 = 0$、$2 \\times 2 = 4$ なので、たまたま合ってしまいました。",
      },
      {
        label: "正しい関数を証明",
        code: `${double}\n\ntheorem double_ok (n : Nat) : double n = 2 * n := by\n  unfold double\n  omega`,
        note: "**すべての** `n` で正しいと確認できました。`unfold` で定義を開き、`omega`（整数の計算が得意な自動証明）に任せています。",
      },
      {
        label: "バグ入りを証明",
        code: `${buggy}\n\ntheorem double_ok (n : Nat) : double n = 2 * n := by\n  unfold double\n  omega`,
        note: "証明は通りません。自動証明の力不足で通らないこともありますが、今回は本物のバグです（$n = 1$ なら $1 \\times 1 = 1$ で、$2$ になりません）。",
      },
    ],
    point: "無限にある入力を、有限のコードで保証できます。",
  },
  {
    id: "honest",
    title: "ごまかしは見つかる",
    lead: "証明を後回しにする `sorry` という書き方があります。嘘の主張に使ったらどうなるでしょう？ `#print axioms` は、証明が何を前提にしているかを調べる命令です。",
    variants: [
      {
        label: "sorry でごまかす",
        code: "theorem lie : 1 + 1 = 3 := sorry\n\n#print axioms lie",
        note: "エラーにはなりませんが、警告が出ます。さらに `sorryAx` に頼っていることも記録され、隠せません。",
      },
      {
        label: "きちんと証明する",
        code: "theorem truth : 1 + 1 = 2 := rfl\n\n#print axioms truth",
        note: "こちらは何の仮定にも頼っていません。書いたのが人でも AI でも、確かめ方は同じです。",
      },
    ],
    point: "書いた相手を信用しなくても、Lean が確かめてくれます。",
  },
];
