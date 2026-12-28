import katex from "katex";

export function Tex({ tex, block = false }: { tex: string; block?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: block, throwOnError: false });
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** $数式$・`コード`・**強調** だけを解釈する文。中身はすべてリポジトリ内の固定文字列 */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$[^$]+\$|`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
        if (part.startsWith("$")) return <Tex key={i} tex={part.slice(1, -1)} />;
        if (part.startsWith("`"))
          return (
            <code
              key={i}
              className="rounded bg-white/10 px-1 py-0.5 font-mono text-[0.9em] text-gray-100"
            >
              {part.slice(1, -1)}
            </code>
          );
        if (part.startsWith("**"))
          return (
            <strong key={i} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
