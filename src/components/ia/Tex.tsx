import katex from "katex";
import type { ReactNode } from "react";

export function Tex({
  children,
  block = false,
  decorative = false,
}: {
  children: string;
  block?: boolean;
  decorative?: boolean;
}) {
  const cleaned = String(children || "")
    .replace(/^\s*`+|`+\s*$/g, "")
    .trim();
  const html = katex.renderToString(cleaned, {
    throwOnError: false,
    strict: "ignore",
    displayMode: block,
  });
  return (
    <span
      className={
        decorative
          ? "inline-block overflow-visible align-bottom"
          : block
            ? "no-scrollbar my-1.5 block max-w-full overflow-x-auto overflow-y-visible py-1"
            : "inline-block max-w-full overflow-x-auto overflow-y-visible align-baseline"
      }
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Normalize model LaTeX delimiters, broken bold-around-math, raw HTML entities, and stray formatting. */
export function normalizeMathMarkdown(raw: string): string {
  if (!raw) return "";
  let s = String(raw);
  // Decode common stray HTML entities outside equations
  s = s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  // Normalize \[ ... \] -> $$ ... $$ and \( ... \) -> $ ... $
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => `\n$$\n${inner.trim()}\n$$\n`);
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => `$${inner.trim()}$`);
  // Fix bold wrapping math directly: **$x = 4$** -> $x = 4$ (prevents literal stray ** asterisks!)
  s = s.replace(/\*\*\s*(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)\s*\*\*/g, "$1");
  // Fix bold spanning both prose and inline math on one line: **only when $x > 0$** -> **only when** $x > 0$
  s = s.replace(/\*\*([^*\n]*?\$[^$\n]+\$[^*\n]*?)\*\*/g, (_m, inner: string) =>
    inner
      .split(/(\$[^$\n]+\$)/g)
      .map((part) => {
        if (!part) return "";
        if (part.startsWith("$") && part.endsWith("$")) return part;
        const trimmed = part.trim();
        if (!trimmed) return part;
        const lead = part.match(/^\s*/)?.[0] || "";
        const trail = part.match(/\s*$/)?.[0] || "";
        return `${lead}**${trimmed}**${trail}`;
      })
      .join(""),
  );
  // Fix backticks wrapping math directly: `$x^2$` -> $x^2$
  s = s.replace(/`\s*(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)\s*`/g, "$1");
  // Trim accidental inner spaces inside single-line inline math ($ \theta $ -> $\theta$, $ -4 $ -> $-4$)
  // without breaking currency spans like "$5 and $10"
  s = s.replace(/(?<!\$)\$[ \t]+([^$\n]{1,180}?)[ \t]+\$(?!\$)/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    // Skip prose between two prices (e.g. "5 and 10")
    if (/^\d+(?:\.\d+)?\s+[a-z]{3,}/i.test(trimmed)) return full;
    return `$${trimmed}$`;
  });
  s = s.replace(/(?<!\$)\$[ \t]+([^$\n]{1,180}?)\$(?!\$)/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed || /^\d+(?:\.\d+)?\s+[a-z]{3,}/i.test(trimmed)) return full;
    return `$${trimmed}$`;
  });
  s = s.replace(/(?<!\$)\$([^$\n]{1,180}?)[ \t]+\$(?!\$)/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed || /^\d+(?:\.\d+)?\s+[a-z]{3,}/i.test(trimmed)) return full;
    return `$${trimmed}$`;
  });
  // Remove standalone decorative markdown horizontal rules
  s = s.replace(/^\s*(?:---+|___+|\*\*\*+)\s*$/gm, "");
  // Convert raw markdown headings (### Step 1: ...) into clean bold standalone lines
  s = s.replace(/^\s*#{1,4}\s+\*\*(.+?)\*\*\s*$/gm, "\n**$1**\n");
  s = s.replace(/^\s*#{1,4}\s+(.+?)\s*$/gm, "\n**$1**\n");
  // Collapse 3+ consecutive newlines
  s = s.replace(/\n{3,}/g, "\n\n");
  return s;
}

function renderInlinePlain(segment: string, keyPrefix: string): ReactNode[] {
  // Handle **bold**, *italic*, and `inline code` cleanly without leaving raw symbols visible
  const parts = segment.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g);
  return parts.map((p, i) => {
    const key = `${keyPrefix}-${i}`;
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
      return (
        <strong key={key} className="font-semibold text-foreground">
          {p.slice(2, -2)}
        </strong>
      );
    }
    if (p.startsWith("`") && p.endsWith("`") && p.length > 2) {
      const inner = p.slice(1, -1).trim();
      // If backticks wrap a clean mathematical formula (e.g. \frac{1}{2} or x^2 + 1), render with KaTeX!
      if (/\\[a-z]+|[a-z]\^[\d{(]|∫|√|≤|≥/.test(inner) && inner.length <= 120) {
        return <Tex key={key}>{inner}</Tex>;
      }
      return (
        <code key={key} className="rounded bg-muted/70 px-1 py-0.5 font-mono text-[0.9em] text-foreground">
          {inner}
        </code>
      );
    }
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) {
      return <em key={key}>{p.slice(1, -1)}</em>;
    }
    // Strip any dangling orphan bold marker left by partial streaming or malformed markdown
    const cleaned = p.replace(/(^|\s)\*\*(\s|$)/g, "$1$2");
    return <span key={key}>{cleaned}</span>;
  });
}

function renderInlineWithMath(line: string, keyPrefix: string): ReactNode[] {
  // Split into block math $$...$$, inline math $...$, and plain text
  const parts = line.split(/(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)/g);
  return parts.map((p, i) => {
    const key = `${keyPrefix}-m-${i}`;
    if (p.startsWith("$$") && p.endsWith("$$") && p.length > 4) {
      return (
        <Tex key={key} block>
          {p.slice(2, -2)}
        </Tex>
      );
    }
    if (p.startsWith("$") && p.endsWith("$") && p.length > 2) {
      return <Tex key={key}>{p.slice(1, -1)}</Tex>;
    }
    return <span key={key}>{renderInlinePlain(p, key)}</span>;
  });
}

/**
 * Renders structured student/tutor text with KaTeX inline `$...$` / `\(...\)`,
 * display `$$...$$` / `\[...\]`, **bold**, *italic*, clean inline code, blockquotes,
 * and readable paragraph/list spacing — safely handling live streaming text too.
 */
export function RichTex({ text, className }: { text: string; className?: string }) {
  const normalized = normalizeMathMarkdown(text);

  // If the text is a single short inline string without newlines or display blocks, keep inline span semantics
  if (!normalized.includes("\n") && !normalized.includes("$$")) {
    return <span className={className}>{renderInlineWithMath(normalized, "inline")}</span>;
  }

  // First separate multi-line $$ ... $$ display math blocks cleanly so inner newlines stay intact
  const segments = normalized.split(/(\$\$[\s\S]+?\$\$)/g);
  const nodes: ReactNode[] = [];

  segments.forEach((seg, sIdx) => {
    if (!seg) return;
    if (seg.startsWith("$$") && seg.endsWith("$$") && seg.length > 4) {
      nodes.push(
        <Tex key={`blk-${sIdx}`} block>
          {seg.slice(2, -2)}
        </Tex>,
      );
      return;
    }

    const lines = seg.split("\n");
    lines.forEach((rawLine, lIdx) => {
      const trimmed = rawLine.trim();
      const key = `s${sIdx}-l${lIdx}`;
      if (!trimmed) {
        if (lIdx > 0 && lIdx < lines.length - 1) {
          nodes.push(<div key={key} className="h-2" aria-hidden="true" />);
        }
        return;
      }
      // Clean blockquote styling (no raw leading '>')
      if (trimmed.startsWith(">")) {
        const quoteBody = trimmed.replace(/^>\s*/, "");
        nodes.push(
          <div
            key={key}
            className="my-1.5 rounded-lg border-l-2 border-primary/60 bg-primary/5 px-3 py-1.5 text-[13px] text-foreground"
          >
            {renderInlineWithMath(quoteBody, key)}
          </div>,
        );
        return;
      }
      // Clean bullet items
      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        nodes.push(
          <div key={key} className="my-0.5 flex items-start gap-2 pl-1">
            <span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden="true" />
            <span className="min-w-0 flex-1">{renderInlineWithMath(bulletMatch[1] || "", key)}</span>
          </div>,
        );
        return;
      }
      // Clean numbered steps
      const numMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
      if (numMatch) {
        nodes.push(
          <div key={key} className="my-1 flex items-start gap-2">
            <span className="shrink-0 font-semibold text-primary">{numMatch[1]}</span>
            <span className="min-w-0 flex-1">{renderInlineWithMath(numMatch[2] || "", key)}</span>
          </div>,
        );
        return;
      }
      nodes.push(
        <div key={key} className="my-1">
          {renderInlineWithMath(trimmed, key)}
        </div>,
      );
    });
  });

  return <div className={className}>{nodes}</div>;
}

export const MathText = RichTex;
