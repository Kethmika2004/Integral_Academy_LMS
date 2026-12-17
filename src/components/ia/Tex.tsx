import katex from "katex";

export function Tex({
  children,
  block = false,
  decorative = false,
}: {
  children: string;
  block?: boolean;
  decorative?: boolean;
}) {
  const html = katex.renderToString(children, { throwOnError: false, displayMode: block });
  return (
    <span
      className={
        decorative
          ? "inline-block overflow-visible align-bottom"
          : block
            ? "no-scrollbar block max-w-full overflow-x-auto overflow-y-hidden py-1"
            : "no-scrollbar inline-block max-w-full overflow-x-auto overflow-y-hidden align-bottom"
      }
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function renderFormattedText(segment: string) {
  const parts = segment.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
      <em key={i}>{p.slice(1, -1)}</em>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

/** Renders text with inline $...$, block $$...$$ maths, **bold**, and *italic* spans. */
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
          <span key={i}>{renderFormattedText(p)}</span>
        ),
      )}
    </span>
  );
}

export const MathText = RichTex;
