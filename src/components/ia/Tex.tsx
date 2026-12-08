import katex from "katex";

export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { throwOnError: false, displayMode: block });
  return (
    <span
      className={
        block
          ? "block max-w-full overflow-x-auto py-1"
          : "inline-block max-w-full overflow-x-auto align-bottom"
      }
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Renders text with inline $...$ and block $$...$$ maths. */
export function RichTex({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.startsWith("$$") ? (
          <Tex key={i} block>{p.slice(2, -2)}</Tex>
        ) : p.startsWith("$") && p.length > 1 ? (
          <Tex key={i}>{p.slice(1, -1)}</Tex>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}
