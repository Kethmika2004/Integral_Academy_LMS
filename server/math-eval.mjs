// Safe, bounded mathematical expression parser & evaluator (radians).
// Never uses eval, Function, or code execution. Used server-side to validate syntax
// before consuming an attempt and to grade mathematically equivalent exact forms.

const MAX_INPUT_LEN = 160;
const MAX_TOKENS = 80;
const MAX_DEPTH = 16;

const CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS = {
  ln: (x) => {
    if (x <= 0) throw new EvalDomainError("ln requires a positive value");
    return Math.log(x);
  },
  log: (x) => {
    if (x <= 0) throw new EvalDomainError("log requires a positive value");
    return Math.log(x);
  },
  log10: (x) => {
    if (x <= 0) throw new EvalDomainError("log10 requires a positive value");
    return Math.log10(x);
  },
  sqrt: (x) => {
    if (x < 0) throw new EvalDomainError("sqrt requires a non-negative value");
    return Math.sqrt(x);
  },
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => {
    const c = Math.cos(x);
    if (Math.abs(c) < 1e-12) throw new EvalDomainError("tan undefined at odd multiples of pi/2");
    return Math.tan(x);
  },
  asin: (x) => {
    if (x < -1 || x > 1) throw new EvalDomainError("asin domain is [-1, 1]");
    return Math.asin(x);
  },
  arcsin: (x) => {
    if (x < -1 || x > 1) throw new EvalDomainError("arcsin domain is [-1, 1]");
    return Math.asin(x);
  },
  acos: (x) => {
    if (x < -1 || x > 1) throw new EvalDomainError("acos domain is [-1, 1]");
    return Math.acos(x);
  },
  arccos: (x) => {
    if (x < -1 || x > 1) throw new EvalDomainError("arccos domain is [-1, 1]");
    return Math.acos(x);
  },
  atan: (x) => Math.atan(x),
  arctan: (x) => Math.atan(x),
  sec: (x) => {
    const c = Math.cos(x);
    if (Math.abs(c) < 1e-12) throw new EvalDomainError("sec undefined at odd multiples of pi/2");
    return 1 / c;
  },
  csc: (x) => {
    const s = Math.sin(x);
    if (Math.abs(s) < 1e-12) throw new EvalDomainError("csc undefined at multiples of pi");
    return 1 / s;
  },
  cosec: (x) => {
    const s = Math.sin(x);
    if (Math.abs(s) < 1e-12) throw new EvalDomainError("cosec undefined at multiples of pi");
    return 1 / s;
  },
  cot: (x) => {
    const s = Math.sin(x);
    if (Math.abs(s) < 1e-12) throw new EvalDomainError("cot undefined at multiples of pi");
    return Math.cos(x) / s;
  },
};

class EvalSyntaxError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "EvalSyntaxError";
  }
}

class EvalDomainError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "EvalDomainError";
  }
}

function normalizeRawExpression(raw) {
  let s = String(raw ?? "").trim();
  // Strip optional leading "I =", "x =", or "="
  s = s.replace(/^[a-zA-Z]\s*=\s*/, "").replace(/^=\s*/, "");
  // Convert |expr| absolute-value bars to abs(expr) (non-nested)
  s = s.replace(/\|([^|]+)\|/g, "abs($1)");
  // Normalize common Unicode math symbols and superscripts
  s = s
    .replace(/[−–—]/g, "-")
    .replace(/[×·•]/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\{/g, "(")
    .replace(/\}/g, ")");
  return s.trim();
}

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let start = i;
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === ".") dots++;
        i++;
      }
      const raw = expr.slice(start, i);
      if (dots > 1 || raw === ".") {
        throw new EvalSyntaxError("Invalid number format");
      }
      const val = Number(raw);
      if (!Number.isFinite(val)) throw new EvalSyntaxError("Number out of range");
      tokens.push({ type: "num", value: val });
    } else if (/[a-zA-Z]/.test(ch)) {
      let start = i;
      while (i < expr.length && /[a-zA-Z0-9]/.test(expr[i])) i++;
      const ident = expr.slice(start, i).toLowerCase();
      if (ident in FUNCTIONS) {
        tokens.push({ type: "fn", name: ident });
      } else if (ident in CONSTANTS) {
        tokens.push({ type: "const", name: ident, value: CONSTANTS[ident] });
      } else {
        throw new EvalSyntaxError(`Unsupported symbol "${ident}"`);
      }
    } else if ("+-*/^()".includes(ch)) {
      tokens.push({ type: ch === "(" ? "lparen" : ch === ")" ? "rparen" : "op", value: ch });
      i++;
    } else {
      throw new EvalSyntaxError(`Unsupported character "${ch}"`);
    }

    if (tokens.length > MAX_TOKENS) {
      throw new EvalSyntaxError("Expression is too long");
    }
  }

  // Insert implicit multiplication tokens where unambiguous:
  // e.g. 2pi -> 2 * pi, (1/4)ln(2) -> (1/4) * ln(2), 2(3+1) -> 2 * (3+1), pi(2) -> pi * (2)
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const prev = out[out.length - 1];
    const curr = tokens[k];
    if (prev) {
      const prevEndsValue = prev.type === "num" || prev.type === "const" || prev.type === "rparen";
      const currStartsValue =
        curr.type === "const" || curr.type === "fn" || curr.type === "lparen" || curr.type === "num";
      if (prevEndsValue && currStartsValue) {
        // Never allow adjacent numbers like "2 3" (catch likely formatting mistake instead of silently multiplying)
        if (prev.type === "num" && curr.type === "num") {
          throw new EvalSyntaxError("Missing operator between numbers");
        }
        out.push({ type: "op", value: "*" });
      }
    }
    out.push(curr);
    if (out.length > MAX_TOKENS * 2) {
      throw new EvalSyntaxError("Expression is too complex");
    }
  }
  return out;
}

export function evaluateMathExpression(rawInput) {
  if (typeof rawInput !== "string") {
    return {
      ok: false,
      code: "empty",
      message_en: "Enter an exact mathematical expression. Formatting errors will not consume an attempt.",
      message_si: "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  const normalized = normalizeRawExpression(rawInput);
  if (!normalized) {
    return {
      ok: false,
      code: "empty",
      message_en: "Please enter an answer before submitting.",
      message_si: "යොමු කිරීමට පෙර පිළිතුරක් ඇතුළත් කරන්න.",
    };
  }
  if (normalized.length > MAX_INPUT_LEN) {
    return {
      ok: false,
      code: "syntax",
      message_en: "Expression is too long. Use concise exact mathematical notation.",
      message_si: "ප්‍රකාශනය දිගු වැඩිය. කෙටි නිවැරදි ගණිත ස්වරූපයක් භාවිත කරන්න.",
    };
  }

  let tokens;
  try {
    tokens = tokenize(normalized);
  } catch (err) {
    return {
      ok: false,
      code: "syntax",
      message_en: `${err instanceof Error ? err.message : "Unsupported answer syntax"}. Use numbers, +, -, *, /, ^, parentheses, pi, e, ln(...), sqrt(...), sin(...), cos(...), tan(...), arctan(...).`,
      message_si:
        "පිළිතුරු ආකෘතිය වලංගු නොවේ. ඉලක්කම්, +, -, *, /, ^, වරහන්, pi, e, ln(...), sqrt(...), sin(...), cos(...), tan(...), arctan(...) භාවිත කරන්න.",
    };
  }

  if (tokens.length === 0) {
    return {
      ok: false,
      code: "empty",
      message_en: "Please enter an answer before submitting.",
      message_si: "යොමු කිරීමට පෙර පිළිතුරක් ඇතුළත් කරන්න.",
    };
  }

  let pos = 0;

  function peek() {
    return tokens[pos];
  }
  function next() {
    return tokens[pos++];
  }

  function parseExpression(depth) {
    if (depth > MAX_DEPTH) throw new EvalSyntaxError("Parentheses nested too deeply");
    let left = parseTerm(depth + 1);
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = next().value;
      const right = parseTerm(depth + 1);
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(depth) {
    if (depth > MAX_DEPTH) throw new EvalSyntaxError("Expression nested too deeply");
    let left = parseUnary(depth + 1);
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = next().value;
      const right = parseUnary(depth + 1);
      if (op === "/") {
        if (Math.abs(right) < 1e-15) throw new EvalDomainError("Division by zero");
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary(depth) {
    if (depth > MAX_DEPTH) throw new EvalSyntaxError("Expression nested too deeply");
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = next().value;
      const val = parseUnary(depth + 1);
      return op === "-" ? -val : val;
    }
    return parsePower(depth + 1);
  }

  function parsePower(depth) {
    if (depth > MAX_DEPTH) throw new EvalSyntaxError("Expression nested too deeply");
    let base = parsePrimary(depth + 1);
    if (peek()?.type === "op" && peek().value === "^") {
      next();
      const exp = parseUnary(depth + 1);
      const res = Math.pow(base, exp);
      if (!Number.isFinite(res)) throw new EvalDomainError("Invalid exponentiation result");
      return res;
    }
    return base;
  }

  function parsePrimary(depth) {
    if (depth > MAX_DEPTH) throw new EvalSyntaxError("Expression nested too deeply");
    const tok = peek();
    if (!tok) throw new EvalSyntaxError("Unexpected end of expression");

    if (tok.type === "num") {
      next();
      return tok.value;
    }
    if (tok.type === "const") {
      next();
      return tok.value;
    }
    if (tok.type === "fn") {
      next();
      let arg;
      if (peek()?.type === "lparen") {
        next();
        arg = parseExpression(depth + 1);
        if (peek()?.type !== "rparen") throw new EvalSyntaxError("Missing closing parenthesis");
        next();
      } else {
        // Support concise forms like "ln 2" or "sqrt 2" without parentheses
        arg = parsePower(depth + 1);
      }
      return FUNCTIONS[tok.name](arg);
    }
    if (tok.type === "lparen") {
      next();
      const val = parseExpression(depth + 1);
      if (peek()?.type !== "rparen") throw new EvalSyntaxError("Missing closing parenthesis");
      next();
      return val;
    }
    throw new EvalSyntaxError(`Unexpected token "${tok.value ?? tok.name ?? tok.type}"`);
  }

  try {
    const value = parseExpression(0);
    if (pos < tokens.length) {
      throw new EvalSyntaxError("Unexpected trailing tokens");
    }
    if (!Number.isFinite(value)) {
      throw new EvalDomainError("Expression did not evaluate to a finite real number");
    }
    return { ok: true, value, normalized };
  } catch (err) {
    const isDomain = err instanceof EvalDomainError;
    return {
      ok: false,
      code: isDomain ? "domain" : "syntax",
      message_en: `${err instanceof Error ? err.message : "Invalid expression"}. No attempt was used.`,
      message_si: isDomain
        ? "ගණිතමය වසමෙන් පිටත අගයකි (උදා: ශූන්‍යයෙන් බෙදීම හෝ සෘණ ln). උත්සාහය ගණන් ගෙන නැත."
        : "වලංගු නොවන ගණිත ප්‍රකාශනයකි (වරහන් සහ ලකුණු පරීක්ෂා කරන්න). උත්සාහය ගණන් ගෙන නැත.",
    };
  }
}

export function isEquivalentExactAnswer(studentValue, answerKey, acceptedForms = []) {
  const candidates = [answerKey, ...(Array.isArray(acceptedForms) ? acceptedForms : [])].filter(
    (s) => typeof s === "string" && s.trim().length > 0,
  );
  for (const key of candidates) {
    const parsed = evaluateMathExpression(key);
    if (!parsed.ok) continue;
    const expected = parsed.value;
    const tol = 1e-9 * Math.max(1, Math.abs(expected));
    if (Math.abs(studentValue - expected) <= tol) {
      return true;
    }
  }
  return false;
}

function answerContainsIrrationalSymbol(expr) {
  return /\b(pi|e|ln|log|log10|sqrt|sin|cos|tan|asin|acos|atan|arctan|sec|csc|cosec|cot|exp)\b|π|√/i.test(
    String(expr || ""),
  );
}

function isPlainDecimalApproximation(raw) {
  return /^[+-]?\s*\d*\.\d+\s*$/.test(String(raw || "").trim());
}

function normalizeUnitString(u) {
  return String(u || "")
    .trim()
    .toLowerCase()
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/⁻¹/g, "^-1")
    .replace(/⁻²/g, "^-2")
    .replace(/\s+/g, " ")
    .replace(/m\s*s\^-1|m\s*\/\s*s\b/g, "m/s")
    .replace(/m\s*s\^-2|m\s*\/\s*s\^2/g, "m/s^2")
    .replace(/rad\s*s\^-1|rad\s*\/\s*s/g, "rad/s")
    .replace(/kg\s*m\s*s\^-1|kg\s*m\/s|n\s*s\b/g, "ns")
    .replace(/degrees?|deg|°/g, "deg")
    .replace(/newtons?\b/g, "n")
    .replace(/joules?\b/g, "j")
    .replace(/watts?\b/g, "w")
    .replace(/seconds?|sec\b/g, "s")
    .replace(/metres?|meters?/g, "m")
    .replace(/kilograms?/g, "kg")
    .replace(/\s+/g, "");
}

function parseVectorInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  // Angle bracket or paren form: <3, -4> or (3, -4, 1)
  const tupleMatch = s.match(/^[<(]\s*(.+)\s*[>)]$/);
  if (tupleMatch) {
    const parts = tupleMatch[1].split(",").map((p) => p.trim());
    if (parts.length < 2 || parts.length > 3) return null;
    const vals = [];
    for (const part of parts) {
      const ev = evaluateMathExpression(part);
      if (!ev.ok) return null;
      vals.push(ev.value);
    }
    return vals;
  }
  // i, j, k component form: e.g. 3i - 4j + 2k
  if (/[ijk]/i.test(s)) {
    const clean = s.replace(/[−–—]/g, "-").replace(/\s+/g, "");
    const terms = clean.match(/[+-]?[^+-]+/g);
    if (!terms) return null;
    const vec = [0, 0, 0];
    let hasK = false;
    for (const term of terms) {
      const m = term.match(/^([+-]?.*?)([ijk])$/i);
      if (!m) return null;
      let coeffStr = m[1];
      if (coeffStr === "" || coeffStr === "+") coeffStr = "1";
      else if (coeffStr === "-") coeffStr = "-1";
      const ev = evaluateMathExpression(coeffStr);
      if (!ev.ok) return null;
      const axis = m[2].toLowerCase();
      if (axis === "i") vec[0] += ev.value;
      else if (axis === "j") vec[1] += ev.value;
      else {
        vec[2] += ev.value;
        hasK = true;
      }
    }
    return hasK ? vec : [vec[0], vec[1]];
  }
  return null;
}

function parseIntervalInput(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^([[(])\s*([^,]+?)\s*,\s*([^,]+?)\s*([\])])$/);
  if (!m) return null;
  const leftClosed = m[1] === "[";
  const rightClosed = m[4] === "]";
  const parseEnd = (txt) => {
    const t = txt.trim().toLowerCase();
    if (t === "-inf" || t === "-infinity" || t === "-∞") return -Infinity;
    if (t === "inf" || t === "+inf" || t === "infinity" || t === "+infinity" || t === "∞" || t === "+∞") {
      return Infinity;
    }
    const ev = evaluateMathExpression(txt);
    return ev.ok ? ev.value : NaN;
  };
  const lo = parseEnd(m[2]);
  const hi = parseEnd(m[3]);
  if (Number.isNaN(lo) || Number.isNaN(hi) || lo > hi) return null;
  return { leftClosed, rightClosed, lo, hi };
}

/**
 * Full Sprint 02 Server-Side Answer Grader supporting exact, numeric, unit_numeric, pair,
 * roots/set, interval, vector, and mcq answer types safely without eval().
 * Returns `{ ok: false, attempt_consumed: false, ... }` for formatting/unit errors, or
 * `{ ok: true, is_correct: boolean, evaluated_value: number | null }` for valid submissions.
 */
export function gradeStructuredAnswer(
  rawInput,
  {
    answer_type = "exact",
    answer_key = "",
    accepted_forms = [],
    tolerance = 1e-6,
    exact_required = true,
    required_unit = "",
  } = {},
) {
  const raw = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!raw) {
    return {
      ok: false,
      code: "empty",
      attempt_consumed: false,
      message_en: "Please enter an answer before submitting.",
      message_si: "යොමු කිරීමට පෙර පිළිතුරක් ඇතුළත් කරන්න.",
    };
  }
  if (raw.length > MAX_INPUT_LEN) {
    return {
      ok: false,
      code: "syntax",
      attempt_consumed: false,
      message_en: "Answer is too long. Use concise mathematical notation.",
      message_si: "පිළිතුර දිගු වැඩිය. කෙටි ගණිත ස්වරූපයක් භාවිත කරන්න.",
    };
  }

  const keyList = [answer_key, ...(Array.isArray(accepted_forms) ? accepted_forms : [])].filter(
    (s) => typeof s === "string" && s.trim().length > 0,
  );

  if (answer_type === "mcq") {
    const clean = raw.toUpperCase().replace(/[^A-E]/g, "");
    if (!/^[A-E]$/.test(clean)) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Select one valid option (A, B, C, or D).",
        message_si: "වලංගු විකල්පයක් තෝරන්න (A, B, C, හෝ D).",
      };
    }
    const isCorrect = keyList.some((k) => k.trim().toUpperCase() === clean);
    return { ok: true, is_correct: isCorrect, evaluated_value: null, normalized: clean };
  }

  if (answer_type === "pair") {
    const m = raw.match(/^\(\s*([^,]+?)\s*,\s*([^,]+?)\s*\)$/);
    if (!m) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Enter an ordered pair in the format (a, b). No attempt was used.",
        message_si: "පිළිතුර (a, b) ආකාරයෙන් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත.",
      };
    }
    const e1 = evaluateMathExpression(m[1]);
    const e2 = evaluateMathExpression(m[2]);
    if (!e1.ok || !e2.ok) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Both coordinates must be valid mathematical expressions. No attempt was used.",
        message_si: "ඛණ්ඩාංක දෙකම වලංගු ගණිත ප්‍රකාශන විය යුතුය. උත්සාහය ගණන් ගෙන නැත.",
      };
    }
    const tol = Math.max(1e-9, Number(tolerance) || 1e-6);
    const isCorrect = keyList.some((k) => {
      const km = k.trim().match(/^\(\s*([^,]+?)\s*,\s*([^,]+?)\s*\)$/);
      if (!km) return false;
      const k1 = evaluateMathExpression(km[1]);
      const k2 = evaluateMathExpression(km[2]);
      return k1.ok && k2.ok && Math.abs(e1.value - k1.value) <= tol && Math.abs(e2.value - k2.value) <= tol;
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: e1.value, normalized: `(${e1.value}, ${e2.value})` };
  }

  if (answer_type === "roots" || answer_type === "set") {
    const stripped = raw.replace(/^\{|\}$/g, "").trim();
    const parts = stripped.split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Enter comma-separated values (e.g. -2, 5). No attempt was used.",
        message_si: "අගයන් කොමාවකින් වෙන් කර ඇතුළත් කරන්න (උදා: -2, 5). උත්සාහය ගණන් ගෙන නැත.",
      };
    }
    const vals = [];
    for (const part of parts) {
      const ev = evaluateMathExpression(part);
      if (!ev.ok) {
        return {
          ok: false,
          code: ev.code,
          attempt_consumed: false,
          message_en: ev.message_en,
          message_si: ev.message_si,
        };
      }
      vals.push(ev.value);
    }
    vals.sort((a, b) => a - b);
    const tol = Math.max(1e-9, Number(tolerance) || 1e-6);
    const isCorrect = keyList.some((k) => {
      const kParts = k.replace(/^\{|\}$/g, "").split(/[,;]+/).map((p) => p.trim()).filter(Boolean);
      if (kParts.length !== vals.length) return false;
      const kVals = [];
      for (const kp of kParts) {
        const kev = evaluateMathExpression(kp);
        if (!kev.ok) return false;
        kVals.push(kev.value);
      }
      kVals.sort((a, b) => a - b);
      return vals.every((v, idx) => Math.abs(v - kVals[idx]) <= tol * Math.max(1, Math.abs(kVals[idx])));
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: vals[0] ?? null, normalized: vals.join(", ") };
  }

  if (answer_type === "interval") {
    const parsedInt = parseIntervalInput(raw);
    if (!parsedInt) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Enter an interval like (a, b), [a, b], or (-inf, b]. No attempt was used.",
        message_si: "පරාසය (a, b) හෝ [a, b] ආකාරයෙන් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත.",
      };
    }
    const tol = Math.max(1e-9, Number(tolerance) || 1e-6);
    const eqEnd = (a, b) => (a === b) || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
    const isCorrect = keyList.some((k) => {
      const ki = parseIntervalInput(k);
      return (
        ki &&
        ki.leftClosed === parsedInt.leftClosed &&
        ki.rightClosed === parsedInt.rightClosed &&
        eqEnd(ki.lo, parsedInt.lo) &&
        eqEnd(ki.hi, parsedInt.hi)
      );
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: Number.isFinite(parsedInt.lo) ? parsedInt.lo : null, normalized: raw };
  }

  if (answer_type === "vector") {
    const vec = parseVectorInput(raw);
    if (!vec) {
      return {
        ok: false,
        code: "syntax",
        attempt_consumed: false,
        message_en: "Enter a vector such as 3i - 4j or <3, -4>. No attempt was used.",
        message_si: "දෛශිකය 3i - 4j හෝ <3, -4> ආකාරයෙන් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත.",
      };
    }
    const tol = Math.max(1e-9, Number(tolerance) || 1e-6);
    const isCorrect = keyList.some((k) => {
      const kv = parseVectorInput(k);
      return kv && kv.length === vec.length && vec.every((v, idx) => Math.abs(v - kv[idx]) <= tol);
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: vec[0] ?? null, normalized: `<${vec.join(", ")}>` };
  }

  if (answer_type === "unit_numeric") {
    const expectedUnitNorm = normalizeUnitString(required_unit);
    // Split trailing unit tokens (e.g., "12.5 m/s", "20 N", "4 m/s^2", "30 deg")
    const unitMatch = raw.match(/^(.*?)\s*([a-zA-Z°][a-zA-Z0-9\s/^²³⁻¹⁻²°.-]*)$/);
    let numPart = raw;
    let unitPart = "";
    if (unitMatch && unitMatch[1].trim() && !/\b(pi|e|ln|log|sqrt|sin|cos|tan|abs|exp|arctan)$/i.test(unitMatch[1].trim())) {
      const candidateNum = evaluateMathExpression(unitMatch[1].trim());
      if (candidateNum.ok) {
        numPart = unitMatch[1].trim();
        unitPart = unitMatch[2].trim();
      }
    }
    if (expectedUnitNorm && !unitPart) {
      return {
        ok: false,
        code: "missing_unit",
        attempt_consumed: false,
        message_en: `Please include the required physical unit (${required_unit}) with your numerical answer. No attempt was used.`,
        message_si: `කරුණාකර ඔබේ සංඛ්‍යාත්මක පිළිතුර සමඟ අවශ්‍ය ඒකකය (${required_unit}) ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත.`,
      };
    }
    const parsedNum = evaluateMathExpression(numPart);
    if (!parsedNum.ok) {
      return {
        ok: false,
        code: parsedNum.code,
        attempt_consumed: false,
        message_en: parsedNum.message_en,
        message_si: parsedNum.message_si,
      };
    }
    if (expectedUnitNorm && normalizeUnitString(unitPart) !== expectedUnitNorm) {
      return {
        ok: false,
        code: "wrong_unit",
        attempt_consumed: false,
        message_en: `Check your unit — this question expects units of ${required_unit}. No attempt was used.`,
        message_si: `ඒකකය පරීක්ෂා කරන්න — මෙම ගැටලුවට ${required_unit} ඒකකය අවශ්‍ය වේ. උත්සාහය ගණන් ගෙන නැත.`,
      };
    }
    const tol = Math.max(1e-6, Number(tolerance) || 1e-2);
    const isCorrect = keyList.some((k) => {
      const km = k.trim().match(/^(.*?)(?:\s+[a-zA-Z°].*)?$/);
      const kev = evaluateMathExpression(km ? km[1] : k);
      return kev.ok && Math.abs(parsedNum.value - kev.value) <= tol * Math.max(1, Math.abs(kev.value));
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: parsedNum.value, normalized: `${parsedNum.value} ${required_unit}`.trim() };
  }

  // Default: "exact" or "numeric"
  const parsed = evaluateMathExpression(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      code: parsed.code,
      attempt_consumed: false,
      message_en: parsed.message_en,
      message_si: parsed.message_si,
    };
  }

  // Respect exact-answer requirement: reject rounded plain decimals (e.g. 0.1733) when exact symbolic form is required!
  if (
    answer_type === "exact" &&
    exact_required &&
    answerContainsIrrationalSymbol(answer_key) &&
    isPlainDecimalApproximation(raw)
  ) {
    const exactMatch = isEquivalentExactAnswer(parsed.value, answer_key, accepted_forms);
    if (!exactMatch) {
      // If it's close within 0.02 (student rounded an exact irrational answer!), give helpful non-consuming hint OR mark wrong?
      // Requirement Part 09: "Do not accept an approximate decimal when an exact expression is explicitly required."
      return {
        ok: true,
        is_correct: false,
        evaluated_value: parsed.value,
        approximate_rejected: true,
        normalized: parsed.normalized,
      };
    }
  }

  if (answer_type === "numeric") {
    const tol = Math.max(1e-6, Number(tolerance) || 1e-2);
    const isCorrect = keyList.some((k) => {
      const kev = evaluateMathExpression(k);
      return kev.ok && Math.abs(parsed.value - kev.value) <= tol * Math.max(1, Math.abs(kev.value));
    });
    return { ok: true, is_correct: isCorrect, evaluated_value: parsed.value, normalized: parsed.normalized };
  }

  const isCorrect = isEquivalentExactAnswer(parsed.value, answer_key, accepted_forms);
  return { ok: true, is_correct: isCorrect, evaluated_value: parsed.value, normalized: parsed.normalized };
}
