import { describe, expect, it } from "vitest";
import katex from "katex";
import { LEVELS } from "@/lib/lean-proof/levels";
import { newLines, optionOrder, parseProgress } from "@/lib/lean-proof/play";
import recorded from "@/lib/lean-proof/recorded.json";
import { fingerprint, fullSource, liveUrl } from "@/lib/lean-proof/source";
import { TOUR, type TourRecording } from "@/lib/lean-proof/tour";
import tourRecorded from "@/lib/lean-proof/tour-recorded.json";
import type { Recording } from "@/lib/lean-proof/types";

const recording = recorded as Recording;

describe.each(LEVELS)("$id", (level) => {
  const record = recording.levels[level.id];

  it("Lean の記録が今の定理文・タクティクと一致する（ずれたら record.ts で記録し直す）", () => {
    expect(record.fingerprint).toBe(fingerprint(level));
  });

  it("正解の手はすべて通り、最後の手でだけゴールが無くなる", () => {
    record.steps.forEach((s, i) => {
      expect(s.answer.ok).toBe(true);
      expect(s.answer.goals.length === 0).toBe(i === level.steps.length - 1);
    });
  });

  it("正解以外の手は、エラーになるかゴールが残る", () => {
    for (const s of record.steps)
      for (const o of s.others) expect(o.ok ? o.goals.length > 0 : Boolean(o.error)).toBe(true);
  });

  it("文中の数式がすべて KaTeX で描ける", () => {
    const texts = [
      level.intro,
      level.outro,
      ...level.steps.flatMap((s) => [s.hint, s.answer.note, ...s.others.map((o) => o.note)]),
    ];
    const math = texts.flatMap((t) => {
      expect(t.split("$").length % 2).toBe(1);
      expect(t.split("`").length % 2).toBe(1);
      return t.split("$").filter((_, i) => i % 2 === 1);
    });
    for (const tex of [level.tex, ...math])
      expect(() => katex.renderToString(tex, { throwOnError: true })).not.toThrow();
  });
});

describe("操作まわり", () => {
  it("選択肢の並びは、全部の手を1回ずつ含む", () => {
    for (let l = 0; l < 7; l++)
      for (let s = 0; s < 6; s++)
        for (const n of [2, 3]) expect(optionOrder(l, s, n).sort()).toEqual([...Array(n).keys()]);
  });

  it("新しく現れた行だけを拾う", () => {
    expect(newLines(["x : ℝ\n⊢ a"], ["case inl\nx : ℝ\nh : b\n⊢ a"])).toEqual(new Set(["h : b"]));
  });

  it("壊れた進み具合は捨てる", () => {
    expect(parseProgress("{")).toEqual({});
    expect(parseProgress("null")).toEqual({});
    expect(parseProgress('{"and-swap":2,"sinc-right":99,"x":1}')).toEqual({ "and-swap": 2 });
  });

  it("Web エディタへのリンクから、元のコードを復元できる", () => {
    const code = decodeURIComponent(liveUrl("sinc-not-zero").split("#code=")[1]);
    expect(code).toBe(fullSource("sinc-not-zero"));
    expect(code).toContain("theorem cos_lt_sin_div");
  });
});

describe("入門編", () => {
  const tour = tourRecorded as TourRecording;
  const severities = (id: string) =>
    tour.chapters[id].map((r) => r.messages.map((m) => m.severity));

  it("記録が今のコードと一致する（ずれたら record-tour.ts で記録し直す）", () => {
    for (const c of TOUR)
      expect(tour.chapters[c.id].map((r) => r.code)).toEqual(c.variants.map((v) => v.code));
  });

  it("解説どおり、嘘の証明とバグ入りの証明だけがエラーになる", () => {
    expect(severities("proof")).toEqual([[], ["error", "error"]]);
    const [okTest, bugTest, okProof, bugProof] = tour.chapters["test-vs-proof"];
    for (const r of [okTest, bugTest])
      expect(r.messages.map((m) => m.text)).toEqual(["true", "true"]);
    expect(okProof.messages).toEqual([]);
    expect(bugProof.messages.map((m) => m.severity)).toEqual(["error"]);
    expect(severities("honest")).toEqual([["warning", "information"], ["information"]]);
  });

  it("文中の数式がすべて KaTeX で描ける", () => {
    const texts = TOUR.flatMap((c) => [c.lead, c.point, ...c.variants.map((v) => v.note)]);
    for (const t of texts) {
      const parts = t.split("$");
      expect(parts.length % 2).toBe(1);
      for (const tex of parts.filter((_, i) => i % 2 === 1))
        expect(() => katex.renderToString(tex, { throwOnError: true })).not.toThrow();
    }
  });
});
