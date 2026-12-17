import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Keyboard } from "lucide-react";
import { Tex } from "@/components/ia/Tex";

const KEYS: { label: string; insert: string; title: string }[] = [
  { label: "√", insert: "sqrt(", title: "Square root" },
  { label: "π", insert: "pi", title: "Pi" },
  { label: "e", insert: "e", title: "Euler's constant e" },
  { label: "a/b", insert: "/", title: "Fraction / divide" },
  { label: "x²", insert: "^2", title: "Square" },
  { label: "xʸ", insert: "^", title: "Power" },
  { label: "( )", insert: "()", title: "Parentheses" },
  { label: "|x|", insert: "abs(", title: "Absolute value" },
  { label: "ln", insert: "ln(", title: "Natural logarithm" },
  { label: "log", insert: "log10(", title: "Log base 10" },
  { label: "sin", insert: "sin(", title: "Sine (radians)" },
  { label: "cos", insert: "cos(", title: "Cosine (radians)" },
  { label: "tan", insert: "tan(", title: "Tangent (radians)" },
  { label: "i", insert: "i", title: "Unit vector i" },
  { label: "j", insert: "j", title: "Unit vector j" },
  { label: "−", insert: "-", title: "Minus" },
];

/**
 * Converts a typed student math expression into safe preview LaTeX for live visual feedback.
 */
function rawToPreviewTex(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  return s
    .replace(/\bpi\b/gi, "\\pi")
    .replace(/sqrt\(([^()]+)\)/gi, "\\sqrt{$1}")
    .replace(/\bln\(/gi, "\\ln(")
    .replace(/\blog10\(/gi, "\\log_{10}(")
    .replace(/\bsin\(/gi, "\\sin(")
    .replace(/\bcos\(/gi, "\\cos(")
    .replace(/\btan\(/gi, "\\tan(")
    .replace(/\babs\(([^()]+)\)/gi, "\\left|$1\\right|")
    .replace(/\*/g, " \\cdot ");
}

export function MathKeyboard({
  value,
  requiredUnit,
  lang,
  onInsert,
}: {
  value: string;
  requiredUnit?: string | undefined;
  lang: "en" | "si";
  onInsert: (snippet: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const previewTex = useMemo(() => rawToPreviewTex(value), [value]);

  return (
    <div className="mt-2 space-y-2">
      {/* Live rendered preview whenever student types */}
      {previewTex && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-sky-50/70 px-3 py-1.5 text-xs dark:border-sky-400/20 dark:bg-[#0D1E37]/70"
          aria-live="polite"
        >
          <span className="font-semibold text-primary">
            {lang === "si" ? "පෙරදසුන:" : "Preview:"}
          </span>
          <span className="text-sm text-foreground">
            <Tex>{previewTex}</Tex>
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 py-1 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:text-primary"
          aria-expanded={open}
        >
          <Keyboard className="size-3.5 text-primary" aria-hidden="true" />
          <span>{lang === "si" ? "ගණිත යතුරුපුවරුව" : "Math Keyboard"}</span>
          {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>

        {requiredUnit && (
          <button
            type="button"
            onClick={() => onInsert(` ${requiredUnit}`)}
            className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/90 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
          >
            <span>+ {requiredUnit}</span>
          </button>
        )}
      </div>

      {open && (
        <div
          role="group"
          aria-label={lang === "si" ? "ගණිත සංකේත යතුරුපුවරුව" : "Mathematical symbol keyboard"}
          className="grid grid-cols-4 gap-1.5 rounded-2xl border border-border/80 bg-secondary/40 p-2 sm:grid-cols-8"
        >
          {KEYS.map((k) => (
            <button
              key={k.label}
              type="button"
              title={k.title}
              onClick={() => onInsert(k.insert)}
              className="flex h-9 items-center justify-center rounded-xl border border-border/70 bg-card text-xs font-bold text-foreground shadow-xs transition hover:border-primary/50 hover:bg-primary/5 hover:text-primary active:scale-95"
            >
              {k.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
