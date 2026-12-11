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
  // Strip optional leading "I =" or "="
  s = s.replace(/^[iI]\s*=\s*/, "").replace(/^=\s*/, "");
  // Normalize common Unicode math symbols
  s = s
    .replace(/[−–—]/g, "-")
    .replace(/[×·•]/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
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
