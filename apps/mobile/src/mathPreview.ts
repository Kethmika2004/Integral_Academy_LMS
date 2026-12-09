// Lightweight LaTeX-to-Unicode math preview helper + explicit audience visibility copy for mobile.
// Pure functions so both React Native components and Node Vitest suites can test them directly.

const LATEX_SYMBOLS: [RegExp, string][] = [
  [/\\int(?![a-zA-Z])/g, "∫"],
  [/\\sum(?![a-zA-Z])/g, "∑"],
  [/\\prod(?![a-zA-Z])/g, "∏"],
  [/\\infty(?![a-zA-Z])/g, "∞"],
  [/\\pi(?![a-zA-Z])/g, "π"],
  [/\\theta(?![a-zA-Z])/g, "θ"],
  [/\\alpha(?![a-zA-Z])/g, "α"],
  [/\\beta(?![a-zA-Z])/g, "β"],
  [/\\gamma(?![a-zA-Z])/g, "γ"],
  [/\\lambda(?![a-zA-Z])/g, "λ"],
  [/\\mu(?![a-zA-Z])/g, "μ"],
  [/\\sigma(?![a-zA-Z])/g, "σ"],
  [/\\Delta(?![a-zA-Z])/g, "Δ"],
  [/\\delta(?![a-zA-Z])/g, "δ"],
  [/\\pm(?![a-zA-Z])/g, "±"],
  [/\\times(?![a-zA-Z])/g, "×"],
  [/\\cdot(?![a-zA-Z])/g, "·"],
  [/\\div(?![a-zA-Z])/g, "÷"],
  [/\\leq?(?![a-zA-Z])/g, "≤"],
  [/\\geq?(?![a-zA-Z])/g, "≥"],
  [/\\neq?(?![a-zA-Z])/g, "≠"],
  [/\\approx(?![a-zA-Z])/g, "≈"],
  [/\\to(?![a-zA-Z])/g, "→"],
  [/\\rightarrow(?![a-zA-Z])/g, "→"],
  [/\\Rightarrow(?![a-zA-Z])/g, "⇒"],
  [/\\therefore(?![a-zA-Z])/g, "∴"],
  [/\\sin(?![a-zA-Z])/g, "sin"],
  [/\\cos(?![a-zA-Z])/g, "cos"],
  [/\\tan(?![a-zA-Z])/g, "tan"],
  [/\\ln(?![a-zA-Z])/g, "ln"],
  [/\\log(?![a-zA-Z])/g, "log"],
  [/\\lim(?![a-zA-Z])/g, "lim"],
  [/\\left|\\right/g, ""],
  [/\\,|\\;|\\:|\\!/g, " "],
];

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  n: "ⁿ",
  i: "ⁱ",
};

const SUBSCRIPTS: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  x: "ₓ",
  n: "ₙ",
};

function toSuper(s: string): string {
  return [...s].map((c) => SUPERSCRIPTS[c] ?? `^${c}`).join("");
}

function toSub(s: string): string {
  return [...s].map((c) => SUBSCRIPTS[c] ?? `_${c}`).join("");
}

function formatMathFragment(expr: string): string {
  let out = expr.trim();
  // \frac{a}{b} -> (a)/(b)
  for (let i = 0; i < 4; i++) {
    out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  }
  // \sqrt{x} -> √(x)
  for (let i = 0; i < 3; i++) {
    out = out.replace(/\\sqrt\{([^{}]+)\}/g, "√($1)");
  }
  for (const [re, rep] of LATEX_SYMBOLS) {
    out = out.replace(re, rep);
  }
  out = out.replace(/\^\{([0-9+-ni]+)\}/g, (_, g) => toSuper(g));
  out = out.replace(/\^([0-9n])/g, (_, g) => toSuper(g));
  out = out.replace(/_\{([0-9+-xn]+)\}/g, (_, g) => toSub(g));
  out = out.replace(/_([0-9xn])/g, (_, g) => toSub(g));
  out = out.replace(/[{}]/g, "");
  return out.replace(/\s+/g, " ").trim();
}

export function hasMathMarkup(raw: string): boolean {
  return /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\(frac|sqrt|int|sum|theta|pi|le|ge|neq|sin|cos|tan|lim)/.test(
    raw,
  );
}

export function formatMathPreview(raw: string): string {
  if (!raw) return "";
  // Display math $$...$$
  let out = raw.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => `\n${formatMathFragment(expr)}\n`);
  // Inline math $...$
  out = out.replace(/\$([^$\n]+?)\$/g, (_, expr) => formatMathFragment(expr));
  // Bare LaTeX commands if typed without $ delimiters
  if (/\\(frac|sqrt|int|sum|theta|pi|le|ge|neq|times|cdot|to)/.test(out)) {
    out = formatMathFragment(out);
  }
  return out.trim();
}

export function describeAudienceVisibility(
  audience: "academy" | "batch",
  batchTitle: string | null,
  lang: "en" | "si",
): string {
  if (audience === "batch") {
    const name = batchTitle || (lang === "si" ? "තෝරාගත් කණ්ඩායම" : "selected batch");
    return lang === "si"
      ? `දෘශ්‍යතාව: "${name}" අනුමත සිසුන් සහ ගුරුවරුන්ට පමණක් මෙම පළ කිරීම සහ අමුණා ඇති ගොනු දැකිය හැක.`
      : `Visibility: Only approved members of "${name}" and teachers can see this post and its attachments. Students outside this batch cannot access it.`;
  }
  return lang === "si"
    ? "දෘශ්‍යතාව: පිවිසුණු සියලුම Integral Academy සිසුන් සහ ගුරුවරුන්ට මෙම පළ කිරීම දැකිය හැක (පොදු අන්තර්ජාලයට විවෘත නොවේ)."
    : "Visibility: Signed-in Integral Academy members and teachers can see this post (not visible to signed-out public visitors).";
}
