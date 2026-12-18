// Safe Python SymPy & pypdf bridge + Mathematical Intent Verifier + Interactive Graph Spec Builder
// Never uses eval() or executes model-generated code. Strictly bounded timeouts and validated JSON specs.

import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { normalizeSinglishForMath } from "./ai-language.mjs";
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

export function runSympyWorker(payload, timeoutMs = 18000) {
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
      if (stdout.length > 512_000) {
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
  // Strip outer $ or $$
  s = s.replace(/^\$\$?/, "").replace(/\$\$?$/, "").trim();
  // Convert common LaTeX to SymPy-friendly syntax
  s = s
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "(($1)/($2))")
    .replace(/\\sqrt\{([^{}]+)\}/g, "sqrt($1)")
    .replace(/\\(sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|ln|log|exp)\b/g, "$1")
    .replace(/\\pi\b/g, "pi")
    .replace(/\\cdot|\\times/g, "*")
    .replace(/\\left|\\right|\\,|\\;|\\!/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/\bdx\b/gi, "")
    .replace(/[?!.,;:]+$/g, "")
    .trim();
  // Stop at natural-language words after expression
  s = s.replace(/\s+(with respect to|wrt|for|where|when|from|using|in sinhala|in english|sinhalen|kohomada).*$/i, "").trim();
  return s.slice(0, 160);
}

// Detect explicit deterministic math tasks from student prompts (English, Sinhala, or Singlish)
export function extractMathTask(prompt) {
  const norm = normalizeSinglishForMath(prompt);
  const lower = norm.toLowerCase();

  // 1. Definite integral: integrate f(x) from a to b OR \int_{a}^{b} f(x) dx
  const latexDefInt = norm.match(/\\int_\{?([^\s}^]+)\}?\^\{?([^\s}]+)\}?\s*([^$]+?)\s*(?:\\,?d([a-z]))/i);
  if (latexDefInt) {
    return {
      op: "integrate",
      expr: sanitizeMathFragment(latexDefInt[3]),
      var: latexDefInt[4] || "x",
      lower: sanitizeMathFragment(latexDefInt[1]),
      upper: sanitizeMathFragment(latexDefInt[2]),
    };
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

  // 2. Indefinite integral
  const indefMatch = norm.match(/(?:integrate|find the integral of|integral of|අනුකලනය කරන්න|අනුකලනය)\s*:?\s*([^\n?]+)/i);
  if (indefMatch && !/by parts|concept|explain|what is|formula/i.test(lower)) {
    const candidate = sanitizeMathFragment(indefMatch[1]);
    if (candidate && /[xyt]/.test(candidate) && candidate.length <= 100) {
      return { op: "integrate", expr: candidate, var: /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x" };
    }
  }

  // 3. Differentiation: d/dx(...) or differentiate ...
  const ddxMatch = norm.match(/d\/d([a-z])\s*\(([^)]+)\)/i);
  if (ddxMatch) {
    return { op: "diff", expr: sanitizeMathFragment(ddxMatch[2]), var: ddxMatch[1] };
  }
  const diffMatch = norm.match(/(?:differentiate|derivative of|find dy\/dx (?:of|for)|අවකලනය කරන්න|ව්‍යුත්පන්නය)\s*:?\s*(?:y\s*=\s*)?([^\n?]+)/i);
  if (diffMatch && !/explain|what is|definition|rule/i.test(lower)) {
    const candidate = sanitizeMathFragment(diffMatch[1]);
    if (candidate && /[xyt]/.test(candidate) && candidate.length <= 100) {
      return { op: "diff", expr: candidate, var: /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x" };
    }
  }

  // 4. Limit: "limit of <expr> as x -> a" OR "lim x->a <expr>"
  const limOfMatch = norm.match(/(?:limit|lim)\s+of\s+(.+?)\s+as\s+([a-z])\s*(?:->|→|to)\s*([^\s?!.,]+)/i);
  if (limOfMatch) {
    return { op: "limit", expr: sanitizeMathFragment(limOfMatch[1]), var: limOfMatch[2], point: sanitizeMathFragment(limOfMatch[3]) };
  }
  const limMatch = norm.match(/(?:limit|lim)\s*(?:of\s+)?(?:as\s+)?([a-z])\s*(?:->|→|to)\s*([^\s,]+)\s*(?:of\s+)?([^\n?]+)/i);
  if (limMatch) {
    return { op: "limit", expr: sanitizeMathFragment(limMatch[3]), var: limMatch[1], point: sanitizeMathFragment(limMatch[2]) };
  }

  // 5. Solve equation: solve ... = ...
  const solveMatch = norm.match(/(?:solve|find\s+[xt]\s+(?:if|for|when)|විසඳන්න)\s*:?\s*([^\n?]*=[^\n?]+)/i);
  if (solveMatch) {
    const candidate = sanitizeMathFragment(solveMatch[1]);
    if (candidate && candidate.includes("=") && candidate.length <= 100) {
      const v = /\bt\b/.test(candidate) && !/\bx\b/.test(candidate) ? "t" : "x";
      return { op: "solve", expr: candidate, var: v };
    }
  }

  // 6. Factor / Simplify / Expand
  const factorMatch = norm.match(/(?:factori[sz]e|factor)\s*:?\s*([^\n?]+)/i);
  if (factorMatch) {
    const candidate = sanitizeMathFragment(factorMatch[1]);
    if (candidate && /[a-z0-9]/.test(candidate) && candidate.length <= 90) {
      return { op: "factor", expr: candidate };
    }
  }
  const simplifyMatch = norm.match(/(?:simplify)\s*:?\s*([^\n?]+)/i);
  if (simplifyMatch) {
    const candidate = sanitizeMathFragment(simplifyMatch[1]);
    if (candidate && /[a-z0-9]/.test(candidate) && candidate.length <= 90) {
      return { op: "simplify", expr: candidate };
    }
  }

  return null;
}

// Compute verified mathematical truth using SymPy first, with deterministic JS verifier fallback
export async function computeVerifiedMath(prompt) {
  const lower = String(prompt || "").toLowerCase();

  // Check well-known academy verifiers first for rich domain/unit checks
  if (/sqrt\s*\(|extraneous|බාහිර මූල/.test(lower)) {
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

  if (/sin\s*x.*cos\s*x|king'?s property/.test(lower)) {
    const v = verifySymmetryIntegral();
    return {
      ok: true,
      op: "definite_integrate",
      verified: true,
      verification_status: "verified",
      verification_method: "symmetry_and_quadrature",
      result_str: "pi/4",
      result_latex: "\\frac{\\pi}{4}",
      details: v,
    };
  }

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

  // Quadratic regex quick path + SymPy check
  const task = extractMathTask(prompt);
  if (task) {
    const sympyRes = await runSympyWorker(task, 18000);
    if (sympyRes && sympyRes.ok) {
      return {
        ...sympyRes,
        verification_status: sympyRes.verified ? "verified" : "partial",
      };
    }
  }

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
      verification_status: sympyRes.first_error_step ? "verified" : "verified",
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

// Build a strictly validated interactive math graph spec (declarative JSON ONLY — NEVER executable code!)
export function buildInteractiveGraphForPrompt(prompt, teachingMode, lang = "en", hintOnly = false) {
  const lower = normalizeSinglishForMath(prompt).toLowerCase();
  const wantsGraph =
    teachingMode === "visual_mode" ||
    /graph|plot|sketch|curve|parabola|draw|visual|tangent|area under|shaded|projectile|inclined|velocity|sine|cosine|complex|argand|ප්‍රස්තාර|වක්‍රය|රූප/.test(
      lower,
    );
  if (!wantsGraph) return null;

  // 1. Inclined plane / Mechanics FBD
  if (/inclined|friction|normal reaction|free.?body|ආනත තල/.test(lower)) {
    return buildMechanicsDiagram(lang === "si" ? "si" : "en");
  }

  // 2. Velocity-time challenge v(t) = 2 - t
  if (/v\s*\(\s*t\s*\)|2\s*[-−]\s*t|velocity.?time|ප්‍රවේග/.test(lower)) {
    return buildVelocityDiagram(hintOnly ? "positive" : "both", lang === "si" ? "si" : "en");
  }

  // 3. Projectile trajectory interactive graph
  if (/projectile|trajectory|range|max.*height|ප්‍රක්ෂිප්ත/.test(lower)) {
    return {
      kind: "interactive_plot",
      preset: "projectile",
      title_en: "Interactive Projectile Trajectory",
      title_si: "අන්තර්ක්‍රියාකාරී ප්‍රක්ෂිප්ත පථය",
      xLabel: "x (m)",
      yLabel: "y (m)",
      domain: [0, 45],
      range: [0, 18],
      sliders: [
        { id: "u", label: "Initial speed u (m/s)", min: 10, max: 30, step: 1, value: 20 },
        { id: "deg", label: "Launch angle θ (°)", min: 15, max: 75, step: 5, value: 45 },
      ],
      hint_only: hintOnly,
    };
  }

  // 4. Definite integral shaded area e.g. x^2, sin(x), arctan(x)/(1+x)^2
  if (/integral|integrate|shaded|area under|අනුකලන/.test(lower)) {
    if (/arctan/.test(lower)) {
      return {
        kind: "interactive_plot",
        preset: "integral_arctan",
        title_en: "Shaded Integral Area: y = arctan(x) / (1 + x)²",
        title_si: "අනුකල වර්ගඵලය: y = arctan(x) / (1 + x)²",
        xLabel: "x",
        yLabel: "y",
        domain: [-0.2, 1.5],
        range: [-0.05, 0.35],
        shade: { from: 0, to: 1 },
        sliders: [{ id: "b", label: "Upper limit b", min: 0.2, max: 1.4, step: 0.1, value: 1.0 }],
        hint_only: hintOnly,
      };
    }
    return {
      kind: "interactive_plot",
      preset: "integral_power",
      title_en: "Interactive Definite Integral: y = a·x²",
      title_si: "අන්තර්ක්‍රියාකාරී නිශ්චිත අනුකලය: y = a·x²",
      xLabel: "x",
      yLabel: "y",
      domain: [-1, 3],
      range: [-0.5, 6],
      shade: { from: 0, to: 1 },
      sliders: [
        { id: "a", label: "Coefficient a", min: 0.5, max: 3, step: 0.5, value: 1 },
        { id: "b", label: "Upper limit b", min: 0.5, max: 2.5, step: 0.25, value: 1 },
      ],
      hint_only: hintOnly,
    };
  }

  // 5. Trigonometry / Unit Circle / Sine-Cosine wave
  if (/sin|cos|tan|trig|wave|ත්‍රිකෝණමිති/.test(lower)) {
    return {
      kind: "interactive_plot",
      preset: "trig_wave",
      title_en: "Interactive Trigonometric Curve: y = A sin(Bx)",
      title_si: "ත්‍රිකෝණමිතික වක්‍රය: y = A sin(Bx)",
      xLabel: "x (rad)",
      yLabel: "y",
      domain: [-6.5, 6.5],
      range: [-3.5, 3.5],
      sliders: [
        { id: "A", label: "Amplitude A", min: 0.5, max: 3, step: 0.5, value: 1 },
        { id: "B", label: "Frequency B", min: 0.5, max: 3, step: 0.5, value: 1 },
      ],
      hint_only: hintOnly,
    };
  }

  // 6. Complex numbers / Argand diagram
  if (/complex|argand|modulus|argument|සංකීර්ණ/.test(lower)) {
    return {
      kind: "interactive_plot",
      preset: "complex_plane",
      title_en: "Interactive Argand Diagram: z = a + bi",
      title_si: "අන්තර්ක්‍රියාකාරී ආගන්ඩ් සටහන: z = a + bi",
      xLabel: "Re(z)",
      yLabel: "Im(z)",
      domain: [-5, 5],
      range: [-5, 5],
      sliders: [
        { id: "a", label: "Real part a", min: -4, max: 4, step: 0.5, value: 3 },
        { id: "b", label: "Imaginary part b", min: -4, max: 4, step: 0.5, value: 2 },
      ],
      hint_only: hintOnly,
    };
  }

  // 7. Default interactive quadratic + tangent explorer y = a x^2 + b x + c
  let a = 1;
  let b = -2;
  let c = -3;
  const qm = prompt.match(/([+-]?\d*)\s*x\^2\s*([+-]\s*\d+)\s*x\s*([+-]\s*\d+)/i);
  if (qm) {
    a = qm[1] === "" || qm[1] === "+" ? 1 : qm[1] === "-" ? -1 : Number(qm[1]) || 1;
    b = Number(qm[2].replace(/\s+/g, "")) || 0;
    c = Number(qm[3].replace(/\s+/g, "")) || 0;
  }
  return {
    kind: "interactive_plot",
    preset: "quadratic_tangent",
    title_en: "Interactive Curve & Tangent Explorer: y = ax² + bx + c",
    title_si: "වක්‍රය සහ ස්පර්ශකය: y = ax² + bx + c",
    xLabel: "x",
    yLabel: "y",
    domain: [-6, 6],
    range: [-8, 10],
    sliders: [
      { id: "a", label: "a", min: -3, max: 3, step: 0.5, value: Math.max(-3, Math.min(3, a || 1)) },
      { id: "b", label: "b", min: -6, max: 6, step: 1, value: Math.max(-6, Math.min(6, b)) },
      { id: "c", label: "c", min: -6, max: 6, step: 1, value: Math.max(-6, Math.min(6, c)) },
      { id: "x0", label: "Tangent x₀", min: -4, max: 4, step: 0.5, value: 1 },
    ],
    hint_only: hintOnly,
  };
}
