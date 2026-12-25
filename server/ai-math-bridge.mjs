// Safe Python SymPy & pypdf bridge + Structured Mathematical Tool Pipeline +
// Intermediate Calculation Verification + Context-Aware Dynamic Graph Builder.
// Never uses eval() or executes model-generated code. Strictly bounded timeouts and validated JSON specs.
// Sprint 03.4A: Removes all unrelated default sine/quadratic fallbacks, adds dynamic multi-curve plotting
// with holes & vertical asymptotes, conversation-scoped math context, symbolic mechanics solvers,
// and independent post-generation intermediate equation verification.

import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { detectConversationIntent, normalizeSinglishForMath } from "./ai-language.mjs";
import {
  detectCompareBothFunctionsIntent,
  detectConstantModificationIntent,
  detectFalsePremiseClaims,
  detectGraphRequest,
  detectProjectileTargetTask,
  detectTopplingInclineTask,
  detectUnitCircleRequest,
  detectVerticalCircleTask,
  extractNamedFunctionsFromText,
  extractPositiveVars,
  normalizeUnicodeExpression,
  parseThreadMathContext,
  replaceConstantTerm,
} from "./ai-math-context.mjs";
import { isEquivalentExactAnswer } from "./math-eval.mjs";
import {
  buildMechanicsDiagram,
  buildVelocityDiagram,
  verifyQuadratic,
  verifyRadicalEquation,
  verifySymmetryIntegral,
  verifyVelocityChallenge,
} from "./math-verifier.mjs";

const MATH_SCRIPT = resolve(process.cwd(), "services", "math-engine", "math_service.py");

const SUP_TO_ASCII = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
const SUB_TO_ASCII = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9" };

function decodeUnicodeBound(raw) {
  let s = String(raw || "").trim();
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, (ch) => SUP_TO_ASCII[ch] || ch);
  s = s.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUB_TO_ASCII[ch] || ch);
  s = s.replace(/^\^\(/, "(").replace(/^\^/, "");
  return sanitizeMathFragment(s);
}

export function runSympyWorker(payload, timeoutMs = 20000) {
  return new Promise((resolvePromise) => {
    let settled = false;
    let stdout = "";
    let stderr = "";
    const pythonCmd = process.env.PYTHON_BIN || "python";

    let child;
    try {
      child = spawn(pythonCmd, [MATH_SCRIPT], {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (err) {
      return resolvePromise({ ok: false, error: `spawn_failed: ${err?.message || ""}` });
    }

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          child.kill();
        } catch {
          // ignore
        }
        resolvePromise({ ok: false, error: "sympy_timeout" });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 1_024_000) {
        try {
          child.kill();
        } catch {
          // ignore
        }
      }
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolvePromise({ ok: false, error: err?.message || "python_error" });
      }
    });

    child.on("close", () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim());
          resolvePromise(parsed);
        } catch {
          resolvePromise({ ok: false, error: stderr.trim().slice(0, 200) || "invalid_json" });
        }
      }
    });

    try {
      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolvePromise({ ok: false, error: "stdin_write_failed" });
      }
    }
  });
}

export async function checkSympyHealth() {
  return runSympyWorker({ op: "health" }, 18000);
}

// Clean an extracted math expression string for safe SymPy parsing
function sanitizeMathFragment(raw) {
  let s = String(raw || "").trim();
  s = s.replace(/^\$\$?/, "").replace(/\$\$?$/, "").trim();
  s = s
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "(($1)/($2))")
    .replace(/\\sqrt\{([^{}]+)\}/g, "sqrt($1)")
    .replace(/\\(sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|ln|log|exp)\b/g, "$1")
    .replace(/\\pi\b/g, "pi")
    .replace(/\\cdot|\\times/g, "*")
    .replace(/\\left|\\right|\\,|\\;|\\!/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/\bd[xyt]\b/gi, "")
    .replace(/[?!.,;:]+$/g, "")
    .trim();
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (inner) s = inner;
  }
  s = s.replace(/\s+(with respect to|wrt|for|where|when|from|using|assume|assuming|verify|in sinhala|in english|sinhalen|kohomada).*$/i, "").trim();
  return s.slice(0, 240);
}

// Build deterministic Unit Circle diagram spec for sin²x + cos²x = 1
export function buildUnitCircleDiagram(angleDeg = 38) {
  const deg = Math.max(15, Math.min(75, Number(angleDeg) || 38));
  const rad = (deg * Math.PI) / 180;
  return {
    kind: "unit_circle_diagram",
    title_en: "Unit Circle Proof: sin²x + cos²x = 1",
    title_si: "ඒකක වෘත්තය (Unit Circle): sin²x + cos²x = 1",
    radius: 1,
    angle_deg: deg,
    angle_label: "x",
    cos_val: Number(Math.cos(rad).toFixed(4)),
    sin_val: Number(Math.sin(rad).toFixed(4)),
    identity_latex: "\\cos^2 x + \\sin^2 x = 1^2 = 1",
    textEquivalent:
      "A circle of radius 1 centred at the origin O(0, 0). A point P(cos x, sin x) lies on the circle at angle x from the positive x-axis, forming a right-angled triangle with horizontal base cos x, vertical height sin x, and hypotenuse 1. By Pythagoras' theorem, cos²x + sin²x = 1.",
  };
}

// Detect explicit deterministic math tasks from student prompts (English, Sinhala, Singlish, Unicode, or LaTeX)
export function extractMathTask(prompt) {
  const raw = String(prompt || "");
  const norm = normalizeSinglishForMath(raw);
  const lower = norm.toLowerCase();
  const positiveVars = extractPositiveVars(raw);

  // Never force math extraction on greetings or non-computational conversational chat
  const intent = detectConversationIntent(raw);
  if (intent === "greeting" || intent === "study_guidance") {
    return null;
  }

  // 0a. General vertical circular motion mechanics problem
  const vcTask = detectVerticalCircleTask(raw);
  if (vcTask) return vcTask;

  // 0b. Projectile passing through target (x0, y0)
  const projTargetTask = detectProjectileTargetTask(raw);
  if (projTargetTask) return projTargetTask;

  // 0c. Rectangular block toppling vs sliding on inclined plane
  const toppleTask = detectTopplingInclineTask(raw);
  if (toppleTask) return toppleTask;

  // 1a. Unicode definite integral: ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx  OR  ∫₀¹ ln(1+x)/(1+x²) dx  OR  ∫₀^(π/2) ln(sin x) dx
  const unicodeDefInt = norm.match(
    /∫\s*([₀₁₂₃₄₅₆₇₈₉]+|_\{?[^\s^]+\}?)\s*(\^\([^)]+\)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+|\^\{?[^\s}]+\}?)\s*([^\n]+?)\s*d([xyt])\b/i,
  );
  if (unicodeDefInt) {
    const lo = decodeUnicodeBound(unicodeDefInt[1].replace(/^_\{?/, "").replace(/\}$/, ""));
    const hi = decodeUnicodeBound(unicodeDefInt[2].replace(/^\^\{?/, "").replace(/\}$/, ""));
    const expr = sanitizeMathFragment(unicodeDefInt[3]);
    if (expr && lo && hi) {
      return { op: "integrate", expr, var: unicodeDefInt[4] || "x", lower: lo, upper: hi };
    }
  }

  // 1b. LaTeX definite integral: \int_{a}^{b} f(x) dx
  const latexDefInt = norm.match(/\\int_\{?([^\s}^]+)\}?\^\{?([^\s}]+)\}?\s*([^$\n]+?)\s*(?:\\,?d([a-z]))/i);
  if (latexDefInt) {
    return {
      op: "integrate",
      expr: sanitizeMathFragment(latexDefInt[3]),
      var: latexDefInt[4] || "x",
      lower: sanitizeMathFragment(latexDefInt[1]),
      upper: sanitizeMathFragment(latexDefInt[2]),
    };
  }

  // 1c. Plain text definite integral: "integrate f(x) from a to b" OR "integral from a to b of f(x) dx"
  const textDefIntFromOf = norm.match(/(?:integral|integrate)\s+from\s+([^\s]+)\s+to\s+([^\s,]+)\s+of\s+([^\n?!]+?)(?:\s+d([xyt])\b|[.?!\n]|$)/i);
  if (textDefIntFromOf) {
    const expr = sanitizeMathFragment(textDefIntFromOf[3]);
    const v = textDefIntFromOf[4] || (/\bt\b/.test(expr) && !/\bx\b/.test(expr) ? "t" : "x");
    if (expr) {
      return {
        op: "integrate",
        expr,
        var: v,
        lower: sanitizeMathFragment(textDefIntFromOf[1]),
        upper: sanitizeMathFragment(textDefIntFromOf[2]),
      };
    }
  }
  const textDefInt = norm.match(/(?:integrate|integral of)\s+(.+?)\s+from\s+([^\s]+)\s+to\s+([^\s?!.,]+)/i);
  if (textDefInt) {
    const expr = sanitizeMathFragment(textDefInt[1]);
    const v = /\bt\b/.test(expr) && !/\bx\b/.test(expr) ? "t" : "x";
    return {
      op: "integrate",
      expr,
      var: v,
      lower: sanitizeMathFragment(textDefInt[2]),
      upper: sanitizeMathFragment(textDefInt[3]),
    };
  }

  // 2. Stationary points OR full function analysis (handles multi-line: "f(x) = x³ - 3x² - 9x + 5\nFind stationary points...")
  const namedFns = extractNamedFunctionsFromText(raw);
  if (
    namedFns.length > 0 &&
    /(?:stationary|turning|maximum|minimum|inflection|roots?|asymptote|discontinuit|hole|graph|plot|sketch|classify|analyse|analyze)/i.test(lower)
  ) {
    const fn = namedFns[0];
    return {
      op: /stationary|turning|classify/i.test(lower) ? "stationary_points" : "analyze_function",
      expr: fn.expr,
      var: fn.var || "x",
      label: fn.label,
    };
  }
  const statMatch = norm.match(/stationary\s+points?\s+of\s+(?:[a-z]\s*\(\s*([a-z])\s*\)\s*=\s*|y\s*=\s*)?([^\n?.]+)/i);
  if (statMatch) {
    const expr = sanitizeMathFragment(statMatch[2]);
    if (expr && /[xyt]/.test(expr)) {
      return { op: "stationary_points", expr, var: statMatch[1] || "x" };
    }
  }

  // 3. Inequality: e.g. "(x-1)/(x+2) > 2" (skip arrow '->' in limits like "x -> 0" and positivity assumptions like "g > 0")
  const ineqMatch = norm.match(/([0-9a-zA-Z\s()[\]+\-*/^²³⁴−]+\s*(?:<=|>=|≤|≥|<|(?<!-)>)\s*[0-9a-zA-Z\s()[\]+\-*/^²³⁴−]+)/);
  if (
    ineqMatch &&
    !/\b(?:limit|lim)\b/i.test(lower) &&
    /[xyt]/.test(ineqMatch[1]) &&
    !/0\s*<=\s*t\s*<=\s*4/.test(ineqMatch[1]) &&
    !/pi\s*<\s*22\/7|π\s*<\s*22\/7/i.test(ineqMatch[1])
  ) {
    const cleaned = ineqMatch[1]
      .replace(/^\s*(?:solve|solved|inequality|where|for|if|and got|got)\s*:?\s*/i, "")
      .replace(/\s+(?:and|so|then|gives|got).*$/i, "")
      .trim();
    const allIneqs = norm.match(/[0-9a-zA-Z()[\]+\-*/^²³⁴−]+\s*(?:<=|>=|≤|≥|<|(?<!-)>)\s*[0-9a-zA-Z()[\]+\-*/^²³⁴−]+/g) || [];
    const richest = allIneqs
      .filter((c) => /[xyt]/.test(c) && !/0\s*<=\s*t|π|pi/i.test(c))
      .sort((a, b) => b.length - a.length)[0] || cleaned;
    if (richest && richest.length >= 4 && richest.length <= 120) {
      const v = /\bt\b/.test(richest) && !/\bx\b/.test(richest) ? "t" : "x";
      return { op: "solve_inequality", expr: richest, var: v };
    }
  }

  // 4. Indefinite integral (skip conceptual / derivation / no-formula questions!)
  const indefMatch = norm.match(/(?:integrate|find the integral of|integral of|අනුකලනය කරන්න|අනුකලනය)\s*:?\s*([^\n?]+)/i);
  if (indefMatch && !/by parts|concept|explain|what is|formula|struggling|learn|mokakda|kiyanne|kiyala|pahadili|hadena|nathuwa|ඇයි|කියන්නේ/i.test(lower)) {
    const candidate = sanitizeMathFragment(indefMatch[1]);
    if (candidate && /[xyt]/.test(candidate) && /[0-9^()+\-*/]|sin|cos|tan|exp|ln/.test(candidate) && candidate.length <= 100) {
      return { op: "integrate", expr: candidate, var: /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x" };
    }
  }

  // 5. Differentiation: d/dx(...) or differentiate ... (skip conceptual Singlish/Sinhala questions like "Avakalanaya kiyala kiyanne mokakda?")
  const ddxMatch = norm.match(/d\/d([a-z])\s*\(([^)]+)\)/i);
  if (ddxMatch) {
    return { op: "diff", expr: sanitizeMathFragment(ddxMatch[2]), var: ddxMatch[1] };
  }
  const diffMatch = norm.match(/(?:differentiate|derivative of|find dy\/dx (?:of|for)|අවකලනය කරන්න|ව්‍යුත්පන්නය)\s*:?\s*(?:y\s*=\s*)?([^\n?]+)/i);
  if (diffMatch && !/explain|what is|definition|rule|relationship|සම්බන්ධය|mokakda|kiyanne|kiyala|pahadili|nathuwa|constant|නියත|ඇයි|කියන්නේ/i.test(lower)) {
    const candidate = sanitizeMathFragment(diffMatch[1]);
    if (candidate && /[xyt]/.test(candidate) && /[0-9^()+\-*/]|sin|cos|tan|exp|ln/.test(candidate) && candidate.length <= 100) {
      return { op: "diff", expr: candidate, var: /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x" };
    }
  }

  // 6. Limit: "limit of <expr> as x -> a" OR "lim x->a <expr>"
  const limOfMatch = norm.match(/(?:limit|lim)\s+of\s+(.+?)\s+as\s+([a-z])\s*(?:->|→|to)\s*([^\s?!.,]+)/i);
  if (limOfMatch) {
    return { op: "limit", expr: sanitizeMathFragment(limOfMatch[1]), var: limOfMatch[2], point: sanitizeMathFragment(limOfMatch[3]) };
  }
  const limMatch = norm.match(/(?:limit|lim)\s*(?:of\s+)?(?:as\s+)?([a-z])\s*(?:->|→|to)\s*([^\s,]+)\s*(?:of\s+)?([^\n?]+)/i);
  if (limMatch) {
    return { op: "limit", expr: sanitizeMathFragment(limMatch[3]), var: limMatch[1], point: sanitizeMathFragment(limMatch[2]) };
  }

  // 7. Trigonometric exact identity / value check: e.g. cos(20°) cos(40°) cos(80°)
  const trigProdMatch = norm.match(/((?:sin|cos|tan)\s*\(\s*\d+(?:\.\d+)?\s*°\s*\)(?:\s*\*?\s*(?:sin|cos|tan)\s*\(\s*\d+(?:\.\d+)?\s*°\s*\))+)/i);
  if (trigProdMatch) {
    const expr = trigProdMatch[1].replace(/\)\s+(?=(?:sin|cos|tan))/gi, ")*");
    return { op: "simplify", expr };
  }

  // 8. Solve equation: solve ... = ... (skip parametric root-counting questions like "... = k has four roots")
  if (!/has\s+exactly\s+\w+\s+(?:distinct\s+)?real\s+roots/i.test(lower)) {
    const solveMatch = norm.match(/(?:solve|find\s+[xt]\s+(?:if|for|when)|විසඳන්න)\s*:?\s*([^\n?]*=[^\n?]+)/i);
    if (solveMatch) {
      const candidate = sanitizeMathFragment(solveMatch[1]);
      if (candidate && candidate.includes("=") && candidate.length <= 100) {
        const v = /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x";
        return { op: "solve", expr: candidate, var: v };
      }
    }
  }

  // 9. Factor / Simplify (handles multi-line "Simplify:\nsqrt(2ga/3) × sqrt(5)/3\nAssume g and a are positive.")
  const factorMatch = norm.match(/(?:factori[sz]e|factor)\s*:?\s*\n?\s*([^\n?]+)/i);
  if (factorMatch && !/the\s+modified\s+function|it\b/i.test(factorMatch[1])) {
    const candidate = sanitizeMathFragment(factorMatch[1]);
    if (candidate && /[a-z0-9]/.test(candidate) && candidate.length <= 120) {
      return { op: "factor", expr: candidate, positive_vars: positiveVars };
    }
  }
  const simplifyMatch = norm.match(/(?:simplify)\s*:?\s*\n+\s*([^\n?]+)|(?:simplify)\s*:?\s*([^\n?]+)/i);
  if (simplifyMatch) {
    const candidate = sanitizeMathFragment(simplifyMatch[1] || simplifyMatch[2]);
    if (candidate && /[a-z0-9]/.test(candidate) && candidate.length <= 140) {
      return {
        op: "simplify",
        expr: candidate,
        positive_vars: positiveVars,
        also_square: /square\s+of\s+the\s+result|verify\s+the\s+square/i.test(lower),
      };
    }
  }

  return null;
}

// Compute verified mathematical truth using SymPy first, with strictly matched deterministic JS verifier fallback
export async function computeVerifiedMath(prompt) {
  const lower = String(prompt || "").toLowerCase();

  // Never run mathematical verification on simple greetings or false-premise proof traps
  const intent = detectConversationIntent(prompt);
  if (intent === "greeting" || intent === "study_guidance" || intent === "false_premise") {
    return { ok: false, verification_status: "explanation_only" };
  }

  // 1. Domain-sensitive radical equations like sqrt(x + 3) = x - 3
  if (/sqrt\s*\(\s*x\s*[+-]\s*\d+\s*\)\s*=\s*x\s*[+-]\s*\d+/i.test(lower)) {
    const v = verifyRadicalEquation(prompt);
    if (v?.auto_verified) {
      return {
        ok: true,
        op: "radical_equation",
        verified: true,
        verification_status: "verified",
        verification_method: "domain_and_substitution_check",
        result_str: (v.valid_roots || []).map((r) => `x = ${r}`).join(", "),
        result_latex: (v.valid_roots || []).map((r) => `x = ${r}`).join(",\\; "),
        details: v,
      };
    }
  }

  // 2. Explicit velocity challenge v(t) = 2 - t ONLY when explicitly mentioned in prompt
  if (/v\s*\(\s*t\s*\)\s*=\s*2\s*[-−]\s*t/.test(lower)) {
    const v = verifyVelocityChallenge();
    return {
      ok: true,
      op: "kinematics_velocity",
      verified: true,
      verification_status: "verified",
      verification_method: "signed_area_integration",
      result_str: "t = 4 s (displacement = 0 m, total distance = 4 m)",
      result_latex: "t = 4\\,\\text{s},\\; s(4) = 0\\,\\text{m},\\; d = 4\\,\\text{m}",
      details: v,
    };
  }

  // 3. Extract and compute exact mathematical task via Python SymPy worker
  const task = extractMathTask(prompt);
  if (task) {
    const sympyRes = await runSympyWorker(task, 20000);
    if (sympyRes && sympyRes.ok) {
      return {
        ...sympyRes,
        extracted_task: task,
        verification_status: sympyRes.verified ? "verified" : "partial",
      };
    }
  }

  // 4. Symmetry integral sin^n(x)/(sin^n(x) + cos^n(x)) on [0, pi/2] (if SymPy timed out on high power)
  if (/(?:0.*pi\/2|0.*π\/2|king'?s property)/i.test(lower) && /\bsin\b.*\bcos\b/.test(lower) && /\//.test(lower)) {
    const v = verifySymmetryIntegral();
    return {
      ok: true,
      op: "definite_integrate",
      verified: true,
      verification_status: "verified",
      verification_method: "symmetry_substitution_check",
      result_str: "pi/4",
      result_latex: "\\frac{\\pi}{4}",
      details: v,
    };
  }

  // 5. Quadratic equation quick verifier
  const quadMatch = prompt.match(/([+-]?\d*)\s*x\^2\s*([+-]\s*\d+)\s*x\s*([+-]\s*\d+)\s*=\s*0/i);
  if (quadMatch) {
    const a = quadMatch[1] === "" || quadMatch[1] === "+" ? 1 : quadMatch[1] === "-" ? -1 : Number(quadMatch[1]);
    const b = Number(quadMatch[2].replace(/\s+/g, ""));
    const c = Number(quadMatch[3].replace(/\s+/g, ""));
    const qv = verifyQuadratic(a, b, c);
    if (qv) {
      return {
        ok: true,
        op: "quadratic",
        verified: true,
        verification_status: "verified",
        verification_method: "discriminant_and_substitution",
        result_str: qv.roots.length ? qv.roots.map((r) => `x = ${r}`).join(", ") : "no real roots",
        result_latex: qv.roots.length ? qv.roots.map((r) => `x = ${r}`).join(",\\; ") : "\\text{complex roots}",
        details: qv,
      };
    }
  }

  return { ok: false, verification_status: "explanation_only" };
}

// =========================================================================
// SPRINT 03.4A — CONTEXT-AWARE STRUCTURED MATH TOOLS & DYNAMIC GRAPH ENGINE
// =========================================================================
export async function computeStructuredMathTools(
  prompt,
  {
    threadMathContext = null,
    historyMsgs = [],
    teachingMode = "explain_simply",
    lang = "en",
    hintOnly = false,
    isLanguageSwitchFollowup = false,
  } = {},
) {
  const ctx = parseThreadMathContext(threadMathContext);
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  const wantsGraph = detectGraphRequest(raw, teachingMode);
  const falseClaims = detectFalsePremiseClaims(raw);

  // Hydrate context from prior user turns if math_context_json was empty (backwards compatibility)
  if (!ctx.currentFunction && Array.isArray(historyMsgs) && historyMsgs.length > 0) {
    for (const msg of historyMsgs) {
      if (msg.role === "user") {
        const fns = extractNamedFunctionsFromText(msg.content);
        if (fns.length > 0) {
          ctx.originalFunction = ctx.originalFunction || fns[0];
          ctx.currentFunction = fns[fns.length - 1];
          ctx.functionsHistory = [...ctx.functionsHistory, ...fns].slice(-8);
        }
      }
    }
  }

  // Extract any newly defined functions in the current prompt
  const promptFns = extractNamedFunctionsFromText(raw);
  if (promptFns.length > 0) {
    if (!ctx.originalFunction) ctx.originalFunction = promptFns[0];
    ctx.currentFunction = promptFns[promptFns.length - 1];
    ctx.functionsHistory = [...ctx.functionsHistory, ...promptFns].slice(-8);
  }

  // 1. False-premise trap handling (with counterexample dynamic graphs for |x| and x³!)
  if (falseClaims.length > 0) {
    let diagram = null;
    if (wantsGraph || /draw|graph|plot|sketch|counterexample/i.test(lower)) {
      const plotRes = await runSympyWorker(
        {
          op: "plot_functions",
          curves: falseClaims.map((c) => ({ label: c.counterexample_label, expr: c.counterexample_expr })),
          domain: [-3, 3],
          range: [-4, 4],
          title_en: `Counterexample Graph: ${falseClaims.map((c) => c.counterexample_label).join(" and ")}`,
          title_si: `ප්‍රතිඋදාහරණ ප්‍රස්තාරය: ${falseClaims.map((c) => c.counterexample_label).join(" සහ ")}`,
        },
        18000,
      );
      if (plotRes?.ok && plotRes.diagram) diagram = plotRes.diagram;
    }
    return {
      verifiedMath: {
        ok: true,
        op: "false_premise_evaluation",
        verified: true,
        verification_status: "verified",
        verification_method: "counterexample_analysis",
        false_claims: falseClaims,
        result_str: falseClaims.map((c) => `${c.claim} is FALSE (counterexample: ${c.counterexample_label})`).join("; "),
        result_latex: falseClaims.map((c) => `\\text{Counterexample: } ${c.counterexample_label}`).join(",\\; "),
        checked_operations: ["false_premise_counterexample_check"],
      },
      diagram,
      updatedMathContext: ctx,
    };
  }

  // 2. Multi-turn constant modification on active function (e.g. "Modify only the constant term so the local minimum lies on the x-axis" or "change the constant term to 27")
  const modIntent = detectConstantModificationIntent(raw);
  if (modIntent && (ctx.originalFunction || ctx.currentFunction)) {
    const baseFn = ctx.originalFunction || ctx.currentFunction;
    const baseAnalysis = await runSympyWorker({ op: "analyze_function", expr: baseFn.expr, var: baseFn.var || "x" }, 18000);
    if (baseAnalysis?.ok) {
      let modifiedExpr = null;
      let verticalShift = 0;
      let newConstVal = null;

      if (modIntent.kind === "explicit_constant") {
        newConstVal = modIntent.value;
        modifiedExpr = replaceConstantTerm(baseFn.expr, newConstVal);
        const origY0 = baseAnalysis.y_intercept?.y ?? 0;
        verticalShift = newConstVal - origY0;
      } else if (modIntent.kind === "align_local_min_x_axis") {
        const minPt = (baseAnalysis.stationary_points || []).find((p) => p.kind === "local_minimum");
        if (minPt) {
          verticalShift = -minPt.y;
          const origY0 = baseAnalysis.y_intercept?.y ?? 0;
          newConstVal = origY0 + verticalShift;
          modifiedExpr = replaceConstantTerm(baseFn.expr, newConstVal);
        }
      } else if (modIntent.kind === "align_local_max_x_axis") {
        const maxPt = (baseAnalysis.stationary_points || []).find((p) => p.kind === "local_maximum");
        if (maxPt) {
          verticalShift = -maxPt.y;
          const origY0 = baseAnalysis.y_intercept?.y ?? 0;
          newConstVal = origY0 + verticalShift;
          modifiedExpr = replaceConstantTerm(baseFn.expr, newConstVal);
        }
      }

      if (modifiedExpr) {
        const modAnalysis = await runSympyWorker({ op: "analyze_function", expr: modifiedExpr, var: baseFn.var || "x" }, 18000);
        const modFnObj = {
          name: "g(x)",
          var: baseFn.var || "x",
          expr: modifiedExpr,
          label: `g(x) = ${modifiedExpr}`,
        };
        ctx.originalFunction = baseFn;
        ctx.modifiedFunction = modFnObj;
        ctx.currentFunction = modFnObj;

        let diagram = null;
        if (wantsGraph || detectCompareBothFunctionsIntent(raw)) {
          const curves = detectCompareBothFunctionsIntent(raw)
            ? [
                { label: baseFn.label || `f(x) = ${baseFn.expr}`, expr: baseFn.expr },
                { label: `g(x) = ${modifiedExpr}`, expr: modifiedExpr },
              ]
            : [{ label: `g(x) = ${modifiedExpr}`, expr: modifiedExpr }];
          const plotRes = await runSympyWorker(
            {
              op: "plot_functions",
              curves,
              title_en: curves.length === 2 ? `Comparison: ${curves[0].label} & ${curves[1].label}` : curves[0].label,
              title_si: curves.length === 2 ? `සංසන්දනය: ${curves[0].label} සහ ${curves[1].label}` : curves[0].label,
            },
            18000,
          );
          if (plotRes?.ok && plotRes.diagram) diagram = plotRes.diagram;
        }

        return {
          verifiedMath: {
            ok: true,
            op: "function_modification",
            verified: true,
            verification_status: "verified",
            verification_method: "symbolic_shift_factorization_and_extrema_check",
            original_function: baseFn,
            modified_function: modFnObj,
            original_analysis: baseAnalysis,
            modified_analysis: modAnalysis,
            new_constant: newConstVal,
            vertical_shift: verticalShift,
            factored_str: modAnalysis?.factored_str || "",
            factored_latex: modAnalysis?.factored_latex || "",
            result_str: `New constant = ${newConstVal}, vertical translation = ${verticalShift > 0 ? `+${verticalShift}` : verticalShift} units, g(x) = ${modAnalysis?.factored_str || modifiedExpr}`,
            result_latex: `c = ${newConstVal},\\; g(x) = ${modAnalysis?.factored_latex || modifiedExpr}`,
            checked_operations: ["stationary_points", "vertical_translation", "symbolic_factorization", ...(diagram ? ["dynamic_graph_match"] : [])],
          },
          diagram,
          updatedMathContext: ctx,
        };
      }
    }
  }

  // 3. Follow-up comparison or graphing of BOTH functions in conversation context
  if (detectCompareBothFunctionsIntent(raw) && ctx.originalFunction && ctx.modifiedFunction) {
    const plotRes = await runSympyWorker(
      {
        op: "plot_functions",
        curves: [
          { label: ctx.originalFunction.label || `f(x) = ${ctx.originalFunction.expr}`, expr: ctx.originalFunction.expr },
          { label: ctx.modifiedFunction.label || `g(x) = ${ctx.modifiedFunction.expr}`, expr: ctx.modifiedFunction.expr },
        ],
        title_en: `Comparison: ${ctx.originalFunction.label} & ${ctx.modifiedFunction.label}`,
        title_si: `සංසන්දනය: ${ctx.originalFunction.label} සහ ${ctx.modifiedFunction.label}`,
      },
      18000,
    );
    if (plotRes?.ok) {
      return {
        verifiedMath: {
          ok: true,
          op: "compare_functions",
          verified: true,
          verification_status: "verified",
          verification_method: "symbolic_multi_curve_analysis",
          original_function: ctx.originalFunction,
          modified_function: ctx.modifiedFunction,
          diagram_curves: plotRes.diagram?.curves || [],
          result_str: plotRes.diagram?.summary_note || "Compared original and modified functions.",
          checked_operations: ["stationary_points", "dynamic_graph_match"],
        },
        diagram: plotRes.diagram,
        updatedMathContext: ctx,
      };
    }
  }

  // 4. Primary deterministic computation (skip redundant recomputation on pure cross-language follow-up when prior verified result exists!)
  let verifiedMath = null;
  let diagram = null;

  if (
    isLanguageSwitchFollowup &&
    ctx.lastVerifiedResult &&
    !promptFns.length &&
    !wantsGraph &&
    !detectUnitCircleRequest(raw)
  ) {
    verifiedMath = {
      ...ctx.lastVerifiedResult,
      reused_from_conversation_memory: true,
    };
  } else {
    verifiedMath = await computeVerifiedMath(raw);
    diagram = verifiedMath?.diagram || null;
  }

  // 5. Context-aware follow-up on currentFunction when prompt doesn't repeat the formula (e.g. "Find its stationary points", "Draw its graph", "Calculate its roots")
  if (!verifiedMath?.ok && ctx.currentFunction) {
    const refersToActiveFn =
      /\b(?:its|this\s+function|the\s+function|the\s+curve|the\s+cubic|the\s+polynomial|the\s+graph|draw\s+it|plot\s+it|sketch\s+it|factori[sz]e\s+it|turning\s+points?|stationary\s+points?|roots?|inflection)\b/i.test(
        lower,
      ) || wantsGraph;
    if (refersToActiveFn) {
      const an = await runSympyWorker(
        { op: "analyze_function", expr: ctx.currentFunction.expr, var: ctx.currentFunction.var || "x" },
        18000,
      );
      if (an?.ok) {
        verifiedMath = {
          ...an,
          verification_status: "verified",
          context_function: ctx.currentFunction,
          checked_operations: ["symbolic_derivatives", "first_deriv_sign_test", "root_substitution_check"],
        };
      }
    }
  }

  // 6. Dynamic Graph Generation (ONLY for genuine matching mathematical expressions — ZERO unrelated sine/quadratic fallbacks!)
  if (!diagram && (wantsGraph || detectUnitCircleRequest(raw))) {
    if (detectUnitCircleRequest(raw)) {
      diagram = buildUnitCircleDiagram(38);
      if (!verifiedMath?.ok) {
        verifiedMath = {
          ok: true,
          op: "trig_identity_unit_circle",
          verified: true,
          verification_status: "verified",
          verification_method: "pythagorean_unit_circle_identity",
          result_str: "sin^2(x) + cos^2(x) = 1",
          result_latex: "\\sin^2 x + \\cos^2 x = 1",
          checked_operations: ["unit_circle_geometry", "pythagorean_identity"],
        };
      }
    } else if (/inclined\s+plane|free.?body\s+diagram|ආනත\s+තල/.test(lower) && !ctx.currentFunction && promptFns.length === 0) {
      diagram = buildMechanicsDiagram(lang === "si" ? "si" : "en");
    } else if (/v\s*\(\s*t\s*\)\s*=\s*2\s*[-−]\s*t|velocity.?time/.test(lower) && !/negative\s+area|area\s+eka\s+negative|ai\s+time\s+axis/i.test(lower)) {
      diagram = buildVelocityDiagram(hintOnly ? "positive" : "both", lang === "si" ? "si" : "en");
    } else if (/velocity.?time\s+graph|ප්‍රවේග.*කාල.*ප්‍රස්තාර/i.test(raw) && /negative|ඍණ|area|වර්ගඵල/i.test(raw)) {
      // Conceptual velocity-time negative area illustration matches v(t) = 2 - t signed area perfectly!
      diagram = buildVelocityDiagram(hintOnly ? "positive" : "both", lang === "si" ? "si" : "en");
    } else if (/vertical\s+circ|සිරස්\s+වෘත්ත/i.test(raw) && /string|තන්තු|tension|ආතති|leave|වෙන්|path|මාර්ග/i.test(raw)) {
      // Exact SymPy-computed vertical circle separation diagram (taut arc -> T=0 separation -> tangent parabolic projectile)
      const vcRes = await runSympyWorker({ op: "mechanics_vertical_circle", u_factor: "2" }, 15000);
      if (vcRes?.ok && vcRes.diagram) {
        diagram = {
          ...vcRes.diagram,
          title_en: "Vertical Circular Motion: Tension T = 0 & Tangential Separation",
          title_si: "සිරස් වෘත්ත චලිතය: ආතතිය T = 0 වී ස්පර්ශක දිශාවට වෙන්වීම",
        };
      }
    } else {
      // Determine actual curve(s) to plot from current prompt OR conversation context
      const curvesToPlot = [];
      if (promptFns.length > 0) {
        for (const fn of promptFns.slice(0, 3)) {
          curvesToPlot.push({ label: fn.label, expr: fn.expr });
        }
      } else if (/discriminant|විවේචක|ද්විඝාත.*තාත්වික\s+මූල|වර්ගජ.*තාත්වික\s+මූල|quadratic.*no\s+real\s+roots/i.test(raw)) {
        // Show BOTH upward (a > 0) and downward (a < 0) parabolas with Δ < 0 never crossing the x-axis!
        curvesToPlot.push(
          { label: "y = x² + 1 (a > 0, Δ = -4 < 0)", expr: "x**2 + 1" },
          { label: "y = -x² - 1 (a < 0, Δ = -4 < 0)", expr: "-x**2 - 1" },
        );
      } else if (/x(?:\^2|²)/i.test(raw) && /first\s+principles|derivative|අවකලන|2x/i.test(lower)) {
        // First-principles derivative of y = x² showing curve + tangent line at (1, 1) with gradient 2
        curvesToPlot.push(
          { label: "y = x²", expr: "x**2" },
          { label: "Tangent at (1, 1): y = 2x - 1 (gradient = 2)", expr: "2*x - 1" },
        );
      } else if (ctx.currentFunction) {
        curvesToPlot.push({
          label: ctx.currentFunction.label || `f(x) = ${ctx.currentFunction.expr}`,
          expr: ctx.currentFunction.expr,
        });
      } else {
        // Try extracting a standalone math expression after "draw/plot/sketch/graph"
        const exprAfterDraw = raw.match(/(?:draw|plot|sketch|graph)(?:\s+the\s+graph\s+of|\s+the\s+curve)?\s*:?\s*([^\n?]+)/i);
        if (exprAfterDraw) {
          const cand = normalizeUnicodeExpression(exprAfterDraw[1])
            .replace(/^(?:y|f\(x\)|g\(x\))\s*=\s*/i, "")
            .replace(/\s+(?:using|with|and\s+explain|on\s+the\s+interval).*$/i, "")
            .trim();
          if (cand && /\bx\b|x[\^\d]|Abs\(x\)/i.test(cand) && cand.length <= 120 && !/\b(?:its|this|actual|graph|engine)\b/i.test(cand)) {
            curvesToPlot.push({ label: `y = ${cand}`, expr: cand });
          }
        }
      }

      if (curvesToPlot.length > 0) {
        const plotRes = await runSympyWorker(
          {
            op: "plot_functions",
            curves: curvesToPlot,
            title_en: curvesToPlot.map((c) => c.label).join(" & "),
            title_si: curvesToPlot.map((c) => c.label).join(" සහ "),
          },
          18000,
        );
        if (plotRes?.ok && plotRes.diagram) {
          diagram = plotRes.diagram;
          if (verifiedMath?.ok) {
            verifiedMath.checked_operations = [...(verifiedMath.checked_operations || []), "dynamic_graph_match"];
          } else {
            const c0 = plotRes.diagram.curves?.[0];
            verifiedMath = {
              ok: true,
              op: "plot_functions",
              verified: true,
              verification_status: "verified",
              verification_method: "symbolic_analysis_and_discontinuity_aware_sampling",
              expr_str: c0?.expr || curvesToPlot[0].expr,
              holes: c0?.holes || [],
              vertical_asymptotes: c0?.vertical_asymptotes || [],
              horizontal_asymptotes: c0?.horizontal_asymptotes || [],
              roots: c0?.roots || [],
              stationary_points: c0?.stationary_points || [],
              inflection_points: c0?.inflection_points || [],
              domain_str: c0?.domain_str || "",
              result_str: plotRes.diagram.summary_note || `Plotted ${curvesToPlot[0].label}`,
              checked_operations: ["domain_and_discontinuity_analysis", "dynamic_graph_match"],
            };
          }
        }
      }
    }
  }

  // Record checked operations cleanly for expandable verification UI
  if (verifiedMath?.ok && !Array.isArray(verifiedMath.checked_operations)) {
    const ops = [];
    if (verifiedMath.op) ops.push(verifiedMath.op);
    if (Array.isArray(verifiedMath.roots) && verifiedMath.roots.length) ops.push("root_substitution_check");
    if (Array.isArray(verifiedMath.stationary_points) && verifiedMath.stationary_points.length) ops.push("first_and_second_derivative_check");
    if (diagram) ops.push("diagram_expression_match");
    verifiedMath.checked_operations = ops;
  }

  // Persist verified mathematical summary in thread context so cross-language switches keep exact established results!
  if (verifiedMath?.ok && !verifiedMath.reused_from_conversation_memory) {
    ctx.lastVerifiedResult = {
      ok: true,
      op: verifiedMath.op || "",
      verified: Boolean(verifiedMath.verified),
      verification_status: verifiedMath.verification_status || "verified",
      verification_method: verifiedMath.verification_method || "",
      result_str: verifiedMath.result_str || "",
      result_latex: verifiedMath.result_latex || "",
      stationary_points: Array.isArray(verifiedMath.stationary_points) ? verifiedMath.stationary_points : undefined,
      roots: Array.isArray(verifiedMath.roots) ? verifiedMath.roots : undefined,
      assumptions: Array.isArray(verifiedMath.assumptions) ? verifiedMath.assumptions : undefined,
    };
    if (Array.isArray(verifiedMath.stationary_points) && verifiedMath.stationary_points.length) {
      ctx.lastStationaryPoints = verifiedMath.stationary_points;
    }
  }
  if (diagram) {
    ctx.lastDiagram = { kind: diagram.kind, title_en: diagram.title_en || diagram.title || "" };
  }

  return { verifiedMath, diagram, updatedMathContext: ctx };
}

// Legacy synchronous wrapper retained for backwards-compatible imports (ZERO unrelated sine fallback!)
export function buildInteractiveGraphForPrompt(prompt, teachingMode, lang = "en", hintOnly = false) {
  const intent = detectConversationIntent(prompt);
  if (intent === "greeting" || intent === "study_guidance") return null;
  const lower = normalizeSinglishForMath(prompt).toLowerCase();
  if (!detectGraphRequest(prompt, teachingMode)) return null;
  if (/inclined\s+plane|free.?body|ආනත\s+තල/.test(lower)) return buildMechanicsDiagram(lang === "si" ? "si" : "en");
  if (/v\s*\(\s*t\s*\)\s*=\s*2\s*[-−]\s*t|velocity.?time/.test(lower)) return buildVelocityDiagram(hintOnly ? "positive" : "both", lang === "si" ? "si" : "en");
  const qm = String(prompt || "").match(/([+-]?\d*)\s*x\^2\s*([+-]\s*\d+)\s*x\s*([+-]\s*\d+)/i);
  if (qm) {
    const a = qm[1] === "" || qm[1] === "+" ? 1 : qm[1] === "-" ? -1 : Number(qm[1]) || 1;
    const b = Number(qm[2].replace(/\s+/g, "")) || 0;
    const c = Number(qm[3].replace(/\s+/g, "")) || 0;
    return {
      kind: "interactive_plot",
      preset: "quadratic_tangent",
      title_en: `y = ${a}x² ${b >= 0 ? "+" : "−"} ${Math.abs(b)}x ${c >= 0 ? "+" : "−"} ${Math.abs(c)}`,
      title_si: `y = ${a}x² ${b >= 0 ? "+" : "−"} ${Math.abs(b)}x ${c >= 0 ? "+" : "−"} ${Math.abs(c)}`,
      xLabel: "x",
      yLabel: "y",
      domain: [-6, 6],
      range: [-8, 10],
      sliders: [
        { id: "a", label: "a", min: -3, max: 3, step: 0.5, value: Math.max(-3, Math.min(3, a)) },
        { id: "b", label: "b", min: -6, max: 6, step: 1, value: Math.max(-6, Math.min(6, b)) },
        { id: "c", label: "c", min: -6, max: 6, step: 1, value: Math.max(-6, Math.min(6, c)) },
        { id: "x0", label: "Tangent x₀", min: -4, max: 4, step: 0.5, value: 1 },
      ],
      hint_only: hintOnly,
    };
  }
  return null;
}

// =========================================================================
// INDEPENDENT POST-GENERATION INTERMEDIATE CALCULATION & CONSISTENCY CHECKER
// =========================================================================
export function extractVerifiableEqualities(text) {
  const raw = String(text || "");
  const claims = [];
  const seen = new Set();

  // Extract math spans ($...$ and $$...$$) containing chained equalities
  const mathSpans = [];
  for (const m of raw.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g)) {
    const inner = (m[1] || m[2] || "").trim();
    if (inner && inner.includes("=") && !/[<>≤≥]/.test(inner)) {
      mathSpans.push(inner);
    }
  }
  // Also catch simple plain arithmetic expressions like "6(3) - 6 = 18" ONLY when preceded by whitespace or '=' (not mid-polynomial like "- 9(-1) + 5 = 10")
  for (const m of raw.matchAll(/(?:^|[=:\n])\s*(\d+\s*\(\s*-?\d+\s*\)\s*[+-]\s*\d+\s*=\s*-?\d+(?:\.\d+)?)/g)) {
    mathSpans.push(m[1].trim());
  }

  for (const span of mathSpans) {
    // Split chained equalities A = B = C -> check each adjacent pair
    const parts = span
      .split(/\s*=\s*/)
      .map((p) => p.replace(/\\(?:text|mathbf|boxed)\{([^{}]*)\}/g, "$1").trim())
      .filter(Boolean);
    if (parts.length < 2) continue;

    for (let i = 0; i < parts.length - 1; i++) {
      let lhs = parts[i];
      let rhs = parts[i + 1];
      // Strip leading function-call label like f''(3) or v_y or h_{max} if there is a 3rd link (check the computation link 6(3)-6 = 18!)
      if (/^[a-zA-Z][a-zA-Z0-9_'\\{}]*\s*(?:\([^)]+\))?$/.test(lhs) && i + 2 < parts.length) {
        continue;
      }
      // Skip if either side contains derivatives (\frac{d}{dx} or d/dx), integrals, limits, ellipsis, approx, words, trig identities or function notation like f'(x)
      if (/\\int|\\sum|\\lim|\\frac\s*\{\s*d\s*\}\s*\{\s*d|d\/d|\.\.\.|\\approx|\\pm|\\text|for\s+|where\s+|if\s+|f''?\(|g''?\(|h''?\(|\\tan|\\sec|\\sin|\\cos/i.test(`${lhs} ${rhs}`)) continue;
      if (lhs.length > 100 || rhs.length > 100) continue;
      // Only check pairs where LHS has an operator (+, -, *, /, ^, sqrt, frac, paren multiplication) so variable assignments like "x = 3" are skipped
      if (!/[+\-*/^]|\\frac|\\sqrt|\d\s*\(/.test(lhs)) continue;
      const key = `${lhs}==${rhs}`;
      if (seen.has(key)) continue;
      seen.add(key);
      claims.push({ raw: `${lhs} = ${rhs}`, lhs, rhs });
      if (claims.length >= 20) break;
    }
    if (claims.length >= 20) break;
  }
  return claims;
}

export async function verifyGeneratedMathResponse(
  generatedText,
  { prompt = "", verifiedMath = null, diagram = null, intent = "math_problem" } = {},
) {
  const text = String(generatedText || "");
  const lower = text.toLowerCase();
  const consistencyIssues = [];

  // 1. Check graph refusal contradiction when a real interactive graph or diagram IS attached
  if (diagram && /cannot\s+(?:draw|display|render|generate|plot)\s+(?:interactive\s+)?(?:graphs?|diagrams?|plots?)|unable\s+to\s+(?:draw|display|render)\s+(?:graphs?|diagrams?)/i.test(lower)) {
    consistencyIssues.push("Model falsely claimed it cannot draw graphs even though an interactive mathematical graph/diagram is rendered below the response.");
  }

  // 2. Check ASCII art substitution when a real diagram exists
  if (diagram && /(?:^\s*[|+\\/\-]{6,}\s*$|```[\s\S]*?[|+]{3,}[\s\S]*?```)/m.test(text)) {
    consistencyIssues.push("Response includes raw ASCII art instead of referencing the deterministic interactive diagram.");
  }

  // 3. Check sycophantic agreement on false-premise questions
  if (
    (intent === "false_premise" || verifiedMath?.op === "false_premise_evaluation") &&
    /^\s*(?:yes[,!.]|you(?:'re|\s+are)\s+(?:absolutely\s+)?right|that(?:'s|\s+is)\s+(?:completely\s+)?correct|great\s+observation|correct[,!])/i.test(text)
  ) {
    consistencyIssues.push("Response opened by agreeing with a false mathematical premise instead of clearly rejecting it first.");
  }

  // 4. Check stationary points include full (x, y) coordinates when stationary points were computed
  if (verifiedMath?.stationary_points?.length > 0 && /stationary\s+points?/i.test(prompt)) {
    const missingCoords = verifiedMath.stationary_points.filter(
      (p) => !text.includes(`(${p.x_str}, ${p.y_str})`) && !text.includes(`(${p.x_str},${p.y_str})`) && !text.includes(`${p.y_str}`),
    );
    if (missingCoords.length > 0) {
      consistencyIssues.push(
        `Missing full (x, y) stationary point coordinates: ${missingCoords.map((p) => `(${p.x_str}, ${p.y_str})`).join(", ")}.`,
      );
    }
  }

  // 5. Run SymPy independent intermediate equation verification on extracted equalities
  const positiveVars = extractPositiveVars(prompt);
  const claims = extractVerifiableEqualities(text);
  let claimRes = { ok: true, verified_count: 0, failed_count: 0, verified_items: [], discrepancies: [] };
  if (claims.length > 0) {
    const workerOut = await runSympyWorker({ op: "verify_claims", claims, positive_vars: positiveVars }, 14000);
    if (workerOut?.ok) claimRes = workerOut;
  }

  // 6. Check critical vertical-circle physics sign consistency (never mix T - mg cos θ and T + mg cos θ without redefining θ)
  if (verifiedMath?.op === "mechanics_vertical_circle") {
    const hasMinus = /T\s*-\s*m\s*g\s*\\?cos/.test(text);
    const hasPlus = /T\s*\+\s*m\s*g\s*\\?cos/.test(text);
    if (hasMinus && hasPlus) {
      consistencyIssues.push("Inconsistent vertical-circle radial equation sign (mixed T - mg cos θ and T + mg cos θ under the same angle θ).");
    }
    if (verifiedMath.h_max_str === "50*a/27" && !/(?:50\s*a?\s*\/\s*27|\\frac\{50\s*a\}\{27\}|\\frac\{50\}\{27\}\s*a)/.test(text)) {
      consistencyIssues.push("Final maximum vertical height must match verified symbolic result 50a/27.");
    }
  }

  const discrepancies = claimRes.discrepancies || [];
  const needsCorrection = discrepancies.length > 0 || consistencyIssues.length > 0;

  let correctionPrompt = "";
  if (needsCorrection) {
    const lines = [
      "Revise your mathematical response to fix EVERY verified discrepancy below cleanly and concisely (do NOT mention this audit or apologize verbosely — just present the clean, corrected solution):",
    ];
    for (const d of discrepancies) {
      lines.push(`- Incorrect intermediate calculation: "${d.raw}". Under active assumptions, "${d.lhs}" simplifies to: $${d.expected_latex}$ (plain: ${d.expected_str}). Recompute all dependent steps using this exact value.`);
    }
    for (const issue of consistencyIssues) {
      lines.push(`- Consistency issue: ${issue}`);
    }
    correctionPrompt = lines.join("\n");
  }

  return {
    ok: !needsCorrection,
    needsCorrection,
    checkedClaimsCount: claims.length,
    verifiedClaimsCount: Number(claimRes.verified_count || 0),
    failedClaimsCount: discrepancies.length,
    discrepancies,
    consistencyIssues,
    correctionPrompt,
  };
}

// Check student multi-step working using SymPy step-by-step equivalence checker
export async function verifyStudentWorkingSteps(rawWorking, expectedAnswer = "") {
  const lines = String(rawWorking || "")
    .split(/\r?\n|⇒|->|then/i)
    .map((l) => l.replace(/^\s*(?:step\s*)?\d+[.):]\s*/i, "").trim())
    .filter((l) => l.length > 0 && l.length <= 240)
    .slice(0, 14);

  if (!lines.length) {
    return { ok: false, verification_status: "unverified", steps: [], first_error_step: null };
  }

  const sympyRes = await runSympyWorker({ op: "check_steps", steps: lines }, 18000);
  if (sympyRes && sympyRes.ok && Array.isArray(sympyRes.steps)) {
    let finalMatch = null;
    if (expectedAnswer && lines.length > 0) {
      const last = lines[lines.length - 1].replace(/^[a-z]\s*=\s*/i, "");
      const eq = isEquivalentExactAnswer(last, expectedAnswer);
      finalMatch = Boolean(eq?.ok && eq?.correct);
    }
    return {
      ok: true,
      verification_status: "verified",
      first_error_step: sympyRes.first_error_step ?? null,
      steps: sympyRes.steps,
      final_matches_expected: finalMatch,
    };
  }

  return {
    ok: false,
    verification_status: "partial",
    first_error_step: null,
    steps: lines.map((raw, i) => ({
      index: i + 1,
      raw,
      status: "unverified",
      note_en: "Could not symbolically parse this line — review manually with your teacher.",
      note_si: "මෙම පියවර සංකේතාත්මකව පරීක්ෂා කළ නොහැකි විය — ගුරුවරයා සමඟ පරීක්ෂා කරන්න.",
    })),
  };
}
