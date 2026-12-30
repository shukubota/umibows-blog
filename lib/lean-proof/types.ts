export type VizKind = "logic" | "circle" | "sector" | "graph" | "graph-zero";

export interface TacticOption {
  /** Lean にそのまま渡すタクティク。複数行は先頭行からの相対インデントで書く */
  tactic: string;
  /** 選んだあとに出す解説。$...$ は数式 */
  note: string;
}

export interface ProofStep {
  /** 手を選ぶ前に出すヒント */
  hint: string;
  /** 正解の手 */
  answer: TacticOption;
  /** 正解以外の選択肢。エラーになるものと、通るが遠回りになるものがある */
  others: TacticOption[];
}

export interface ProofLevel {
  id: string;
  title: string;
  /** 示したい命題（TeX） */
  tex: string;
  intro: string;
  /** `:= by` までの定理文 */
  statement: string;
  viz: VizKind;
  steps: ProofStep[];
  outro: string;
}

/** Lean を実際に走らせて記録した、ある手を打った直後の結果 */
export interface RecordedResult {
  ok: boolean;
  /** 残っているゴール（infoview の表示そのまま）。空なら証明完了 */
  goals: string[];
  error?: string;
}

export interface RecordedStep {
  answer: RecordedResult;
  others: RecordedResult[];
}

export interface RecordedLevel {
  /** 記録時の定理文とタクティクの指紋。levels.ts を直したら記録し直す必要がある */
  fingerprint: string;
  initial: string[];
  steps: RecordedStep[];
}

export interface Recording {
  leanVersion: string;
  levels: Record<string, RecordedLevel>;
}
