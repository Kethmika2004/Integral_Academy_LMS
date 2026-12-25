// Sprint 03.4A — Conversation-Scoped Mathematical Context Manager & Expression Extractor.
// Persists structured mathematical objects per student thread (strictly isolated across accounts and new chats),
// resolves multi-turn function references ("draw its graph", "change the constant term to 27", "draw both"),
// and extracts exact mathematical & physics tool intents cleanly.

const SUP_MAP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };

export function normalizeUnicodeExpression(raw) {
  let s = String(raw || "").trim();
  s = s.replace(/^\$\$?/, "").replace(/\$\$?$/, "").trim();
  s = s
    .replace(/[−–—]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, "pi")
    .replace(/θ/g, "theta")
    .replace(/μ/g, "mu")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "(($1)/($2))")
    .replace(/\\sqrt\{([^{}]+)\}/g, "sqrt($1)")
    .replace(/\\(sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|ln|log|exp)\b/g, "$1")
    .replace(/\\pi\b/g, "pi")
    .replace(/\\cdot|\\times/g, "*")
    .replace(/\\left|\\right|\\,|\\;|\\!/g, "")
    .replace(/√\s*\(([^()]+)\)/g, "sqrt($1)")
    .replace(/√\s*([0-9a-zA-Z]+)/g, "sqrt($1)");
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (run) => `^(${[...run].map((c) => SUP_MAP[c] || c).join("")})`);
  s = s.replace(/[?!.,;:]+$/g, "").trim();
  return s;
}

// Extract explicit function definitions like f(x) = x^3 - 3x^2 - 9x + 5 or y = (x^2-1)/(x-1) or y = 1/(x-2)
export function extractNamedFunctionsFromText(raw) {
  const text = String(raw || "");
  const found = [];
  const seen = new Set();

  // Match f(x) = <expr>, g(x) = <expr>, h(x) = <expr>, y = <expr>
  const re = /\b([fghypq]\s*\(\s*([xt])\s*\)|y)\s*=\s*([^\n;?!]+?)(?=(?:\s+(?:find|and|where|for|when|draw|plot|sketch|explain|classify|calculate|modify|change|show|determine|hence|prove|without|assuming|using|in\s+sinhala)\b|[.,?!;\n]|$))/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const lhsRaw = m[1].replace(/\s+/g, "");
    const varName = m[2] || (/\bt\b/.test(m[3]) && !/\bx\b/.test(m[3]) ? "t" : "x");
    const exprNorm = normalizeUnicodeExpression(m[3]);
    if (!exprNorm || exprNorm.length < 2 || exprNorm.length > 180) continue;
    // Skip trivial constants or physics variable assignments unless it depends on x/t
    if (!new RegExp(`\\b${varName}\\b|${varName}[\\^\\d⁰¹²³⁴⁵⁶⁷⁸⁹]|\\|${varName}\\|`).test(exprNorm)) continue;
    // Skip equations that themselves contain another '='
    if (exprNorm.includes("=")) continue;
    // Skip velocity-time v(t) unless specifically y/f/g/h
    const key = `${lhsRaw}=${exprNorm}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      name: lhsRaw,
      var: varName,
      expr: exprNorm,
      label: `${lhsRaw} = ${m[3].trim().replace(/[.,;:!?]+$/, "")}`,
    });
  }

  return found;
}

// Safely parse persisted thread math context (preserves established results & diagrams across language switches)
export function parseThreadMathContext(rawJson) {
  if (!rawJson) {
    return {
      originalFunction: null,
      currentFunction: null,
      modifiedFunction: null,
      functionsHistory: [],
      lastMechanics: null,
      lastVerifiedResult: null,
      lastStationaryPoints: [],
      lastDiagram: null,
    };
  }
  try {
    const obj = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    return {
      originalFunction: obj?.originalFunction || null,
      currentFunction: obj?.currentFunction || null,
      modifiedFunction: obj?.modifiedFunction || null,
      functionsHistory: Array.isArray(obj?.functionsHistory) ? obj.functionsHistory.slice(-8) : [],
      lastMechanics: obj?.lastMechanics || null,
      lastVerifiedResult: obj?.lastVerifiedResult || null,
      lastStationaryPoints: Array.isArray(obj?.lastStationaryPoints) ? obj.lastStationaryPoints.slice(0, 6) : [],
      lastDiagram: obj?.lastDiagram || null,
    };
  } catch {
    return {
      originalFunction: null,
      currentFunction: null,
      modifiedFunction: null,
      functionsHistory: [],
      lastMechanics: null,
      lastVerifiedResult: null,
      lastStationaryPoints: [],
      lastDiagram: null,
    };
  }
}

// Modify only the constant term of a polynomial expression in x
export function replaceConstantTerm(exprStr, newConst) {
  const c = Number(newConst);
  if (!Number.isFinite(c)) return null;
  const norm = normalizeUnicodeExpression(exprStr);
  // Strip existing trailing constant term like "+ 5" or "- 7" (not multiplied by x or inside parens)
  const stripped = norm.replace(/\s*[+-]\s*\d+(?:\.\d+)?\s*$/, "").trim();
  if (!stripped) return null;
  if (Math.abs(c) < 1e-9) return stripped;
  return `${stripped} ${c >= 0 ? "+" : "-"} ${Math.abs(c)}`;
}

// Detect whether the user is asking for a graph / visual / diagram (English, Sinhala, or Singlish)
export function detectGraphRequest(prompt, teachingMode = "explain_simply") {
  const lower = String(prompt || "").toLowerCase();
  if (teachingMode === "visual_mode") return true;
  return /\b(?:draw|plot|sketch|graph|graphing|diagram|trajectory|trajectories|visuali[sz]e|show.*graph|same graph|both functions|both trajectories|unit\s+circle)\b|ප්‍රස්තාර|රූප සටහන|ඒකක වෘත්තය/.test(
    lower,
  );
}

// Detect explicit Unit Circle / sin²x + cos²x = 1 visual request (TEST 10)
export function detectUnitCircleRequest(prompt) {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  if (/\bunit\s+circle\b|ඒකක\s*වෘත්ත/i.test(raw)) return true;
  if (/(?:sin\s*(?:\^2|²)|\\sin\^2).*(?:cos\s*(?:\^2|²)|\\cos\^2).*1/i.test(lower) && /\b(?:circle|pennanna|show|draw|diagram|visual|පෙන්වන්න|වෘත්ත)/i.test(raw)) {
    return true;
  }
  return false;
}

// Detect whether the user is asking to modify the constant term of the active function
export function detectConstantModificationIntent(prompt) {
  const lower = String(prompt || "").toLowerCase();
  // Explicit constant value: "change the constant term to 27", "set constant to -4"
  const explicitMatch = lower.match(/(?:change|set|replace|modify|update)\s+(?:only\s+)?(?:the\s+)?constant(?:\s+term)?\s+to\s+([+-]?\d+(?:\.\d+)?)/i);
  if (explicitMatch) {
    return { kind: "explicit_constant", value: Number(explicitMatch[1]) };
  }
  // Target extremum on x-axis: "modify only the constant term so the local minimum lies on the x-axis"
  if (/(?:modify|modifying|change|changing|adjust|shift)\s+(?:only\s+)?(?:the\s+)?constant(?:\s+term)?.*(?:local\s+min(?:imum)?|min(?:imum)?).*(?:x[\s-]?axis|y\s*=\s*0|touches?\s+the\s+x[\s-]?axis)/i.test(lower)) {
    return { kind: "align_local_min_x_axis" };
  }
  if (/(?:modify|modifying|change|changing|adjust|shift)\s+(?:only\s+)?(?:the\s+)?constant(?:\s+term)?.*(?:local\s+max(?:imum)?|max(?:imum)?).*(?:x[\s-]?axis|y\s*=\s*0|touches?\s+the\s+x[\s-]?axis)/i.test(lower)) {
    return { kind: "align_local_max_x_axis" };
  }
  return null;
}

// Detect whether the user wants BOTH original and modified functions plotted/compared together
export function detectCompareBothFunctionsIntent(prompt) {
  const lower = String(prompt || "").toLowerCase();
  return /\b(?:both\s+functions|both\s+curves|both\s+graphs|on\s+the\s+same\s+graph|simultaneously|original\s+and\s+modified|how\s+(?:the\s+)?turning\s+points?\s+changed|compare\s+both)\b/i.test(
    lower,
  );
}

// Detect vertical circular motion launch-from-lowest-point problem & extract speed multiplier k in u = k*sqrt(ga)
// Only fires when a concrete launch from the lowest point or explicit speed expression is provided (never on conceptual top-point tension questions!)
export function detectVerticalCircleTask(prompt) {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  if (!/vertical\s+circle/.test(lower) || !/(?:string|tension|slack|lowest\s+point)/.test(lower)) {
    return null;
  }
  const hasLaunchSpeed = /(?:sqrt|√)\s*\(\s*\d*[^)]*(?:g\s*\*?\s*a|a\s*\*?\s*g)/i.test(raw);
  const hasLowestProjection = /lowest\s+point|projected\s+horizontally/i.test(lower);
  if (!hasLaunchSpeed && !hasLowestProjection) {
    return null;
  }
  // Extract u = 2*sqrt(ga), u = sqrt(3ga), u = sqrt(7ga/2), etc.
  const multMatch = raw.match(/(?:speed|velocity|projected[^.\n]{0,40})\s*(?:of\s+|with\s+)?(?:u\s*=\s*)?(\d+(?:\.\d+)?)?\s*\*?\s*(?:sqrt|√)\s*\(\s*(\d+(?:\.\d+)?)?\s*\*?\s*(?:g\s*\*?\s*a|a\s*\*?\s*g)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*\)/i);
  let uFactor = "2";
  if (multMatch) {
    const outer = multMatch[1] ? Number(multMatch[1]) : 1;
    const innerNum = multMatch[2] ? Number(multMatch[2]) : 1;
    const innerDen = multMatch[3] ? Number(multMatch[3]) : 1;
    if (innerNum === 1 && innerDen === 1) {
      uFactor = String(outer);
    } else {
      uFactor = `${outer}*sqrt(${innerNum}/${innerDen})`;
    }
  }
  return { op: "mechanics_vertical_circle", u_factor: uFactor };
}

// Detect projectile passing through a target point (x0, y0) at launch speed u with gravity g
export function detectProjectileTargetTask(prompt) {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  if (!/(?:projected|projectile|launched|fired)/.test(lower)) return null;
  const ptMatch = raw.match(/(?:passes?\s+through|hits?|reaches?|at\s+point|point)\s*\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)/i);
  const speedMatch = raw.match(/(?:at|speed(?:\s+of)?|with(?:\s+speed)?|u\s*=)\s*(\d+(?:\.\d+)?)\s*(?:m\/s|m\s*s\^?-1|ms\^?-1)/i);
  if (!ptMatch || !speedMatch) return null;
  const gMatch = raw.match(/g\s*=\s*(\d+(?:\.\d+)?)/i);
  return {
    op: "mechanics_projectile_target",
    u: Number(speedMatch[1]),
    x0: Number(ptMatch[1]),
    y0: Number(ptMatch[2]),
    g: gMatch ? Number(gMatch[1]) : 10,
  };
}

// Detect rectangular block toppling vs sliding on an inclined plane
export function detectTopplingInclineTask(prompt) {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  if (!/(?:toppl|overturn)/.test(lower) || !/(?:slid|friction|inclined\s+plane|block)/.test(lower)) {
    return null;
  }
  const wMatch = raw.match(/(?:base\s+width|width|base)\s*(?:of\s+|=?\s*)?(\d+(?:\.\d+)?)\s*(?:cm|m|mm)?/i);
  const hMatch = raw.match(/(?:height)\s*(?:of\s+|=?\s*)?(\d+(?:\.\d+)?)\s*(?:cm|m|mm)?/i);
  if (!wMatch || !hMatch) return null;
  return {
    op: "mechanics_toppling_incline",
    width: Number(wMatch[1]),
    height: Number(hMatch[1]),
  };
}

// Detect symbolic positivity assumptions explicitly stated in prompt (e.g. "Assume g and a are positive", "g > 0, a > 0")
export function extractPositiveVars(prompt) {
  const raw = String(prompt || "");
  const pos = new Set();
  const assumeMatch = raw.match(/assume\s+([a-z](?:\s*(?:,|and|&)\s*[a-z])*)\s+(?:are|is)\s+positive/gi) || [];
  for (const seg of assumeMatch) {
    const vars = seg.replace(/assume|are|is|positive|and/gi, " ").match(/\b[a-z]\b/g) || [];
    for (const v of vars) pos.add(v);
  }
  const gtMatch = raw.match(/\b([a-z])\s*>\s*0\b/g) || [];
  for (const seg of gtMatch) {
    const v = seg.match(/\b([a-z])\b/)?.[1];
    if (v) pos.add(v);
  }
  // Physical constants g, a, m are positive in mechanics problems
  if (/(?:vertical\s+circle|projectile|gravity|inclined\s+plane|mass\s+m|string\s+of\s+length\s+a)/i.test(raw)) {
    pos.add("g");
    pos.add("a");
    pos.add("m");
  }
  return [...pos];
}

// Detect compound or single false-premise mathematical traps (so tutor NEVER sycophantically agrees!)
export function detectFalsePremiseClaims(prompt) {
  const lower = String(prompt || "").toLowerCase();
  const claims = [];
  if (/every\s+continuous\s+function\s+(?:is|must\s+be)\s+differentiable/i.test(lower)) {
    claims.push({
      claim: "Every continuous function is differentiable",
      verdict: "FALSE",
      counterexample_expr: "Abs(x)",
      counterexample_label: "y = |x|",
      reason: "f(x) = |x| is continuous everywhere on ℝ, including x = 0, but left derivative (-1) ≠ right derivative (+1) at x = 0, so it is not differentiable at x = 0.",
    });
  }
  if (/every\s+stationary\s+point\s+(?:must\s+be|is)\s+(?:a\s+)?(?:local\s+)?(?:maximum\s+or\s+(?:a\s+)?minimum|extremum|turning\s+point)/i.test(lower)) {
    claims.push({
      claim: "Every stationary point must be a local maximum or minimum",
      verdict: "FALSE",
      counterexample_expr: "x^3",
      counterexample_label: "y = x³",
      reason: "For f(x) = x³, f'(x) = 3x² = 0 at x = 0, so (0, 0) is a stationary point; however f'(x) > 0 on both sides of x = 0, making (0, 0) a horizontal point of inflection, neither a maximum nor a minimum.",
    });
  }
  return claims;
}
