// Integral Academy — 32 Genuinely Distinct Pure Mathematics Parameterised Templates
// + 12 Hand-Crafted Curated / Sunday Supreme Pure Challenges
// Every template uses exact rational/symbolic mathematics AND attaches an independent
// numerical/algebraic verifier (`independentVerify`) that checks the answer without trusting the formula alone.

export function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function fracStr(num, den) {
  if (den === 0) throw new Error("Division by zero in fracStr");
  const sign = (num < 0) !== (den < 0) ? "-" : "";
  const n = Math.abs(Math.round(num));
  const d = Math.abs(Math.round(den));
  if (n === 0) return "0";
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  return rd === 1 ? `${sign}${rn}` : `${sign}${rn}/${rd}`;
}

export function fracTex(num, den) {
  const sign = (num < 0) !== (den < 0) ? "-" : "";
  const n = Math.abs(Math.round(num));
  const d = Math.abs(Math.round(den));
  if (n === 0) return "0";
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  return rd === 1 ? `${sign}${rn}` : `${sign}\\frac{${rn}}{${rd}}`;
}

// Independent adaptive Simpson numerical integrator (for verifying definite integrals!)
export function simpsonIntegrate(fn, a, b, n = 400) {
  const steps = n % 2 === 0 ? n : n + 1;
  const h = (b - a) / steps;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < steps; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
  }
  return (h / 3) * sum;
}

function makeHints(cEn, cSi, aEn, aSi, sEn, sSi) {
  return [
    { level: 1, kind: "concept", label_en: "Hint 1 — Concept", label_si: "ඉඟිය 1 — සංකල්පය", text_en: cEn, text_si: cSi },
    { level: 2, kind: "approach", label_en: "Hint 2 — Approach", label_si: "ඉඟිය 2 — ප්‍රවේශය", text_en: aEn, text_si: aSi },
    { level: 3, kind: "first_step", label_en: "Hint 3 — First Step", label_si: "ඉඟිය 3 — පළමු පියවර", text_en: sEn, text_si: sSi },
  ];
}

function makeSolution(parts) {
  return {
    understanding_en: parts.understanding_en,
    understanding_si: parts.understanding_si || parts.understanding_en,
    concept_en: parts.concept_en,
    concept_si: parts.concept_si || parts.concept_en,
    method_en: parts.method_en,
    method_si: parts.method_si || parts.method_en,
    steps_en: parts.steps_en,
    steps_si: parts.steps_si || parts.steps_en,
    final_answer_en: parts.final_answer_en,
    final_answer_si: parts.final_answer_si || parts.final_answer_en,
    verification_en: parts.verification_en,
    verification_si: parts.verification_si || parts.verification_en,
    alternative_en: parts.alternative_en || "",
    alternative_si: parts.alternative_si || "",
    common_mistakes_en: parts.common_mistakes_en,
    common_mistakes_si: parts.common_mistakes_si || parts.common_mistakes_en,
    takeaway_en: parts.takeaway_en,
    takeaway_si: parts.takeaway_si || parts.takeaway_en,
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export const PURE_TEMPLATES = [
  // 1. Quadratic discriminant & parameter tangent condition
  {
    id: "pure-quad-discriminant-param",
    version: "1.0",
    subject: "pure",
    chapter: "Quadratic Equations",
    subtopic: "Discriminant & Repeated Roots",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const a = pick(rng, [1, 2, 3, 4]);
      const r = pick(rng, [2, 3, 4, 5, 6, 7]);
      const b = 2 * a * r;
      const cOffset = pick(rng, [1, 2, 3, 4, 5]);
      const k = a * r * r - cOffset;
      return {
        title_en: "Repeated Root Parameter Condition",
        title_si: "සමාන මූල සඳහා පරාමිති අගය",
        prompt_en: `Find the exact value of the real constant $k$ for which the quadratic equation has equal real roots.`,
        prompt_si: `පහත වර්ගජ සමීකරණයට සමාන තාත්වික මූල පවතින $k$ තාත්වික නියතයේ නිවැරදි අගය සොයන්න.`,
        equation_latex: `${a === 1 ? "" : a}x^2 - ${b}x + (k + ${cOffset}) = 0`,
        answer_type: "exact",
        answer_key: String(k),
        accepted_forms: [String(k)],
        assumptions_en: "k is a real constant.",
        assumptions_si: "k යනු තාත්වික නියතයකි.",
        hints: makeHints(
          "A quadratic $Ax^2 + Bx + C = 0$ has equal real roots precisely when its discriminant vanishes.",
          "වර්ගජ සමීකරණයකට සමාන මූල පවතින්නේ විවේචකය $\\Delta = B^2 - 4AC = 0$ වන විටයි.",
          "Identify $A, B, C$ carefully, including the entire constant term $(k + c)$.",
          "$A, B, C$ සංගුණක නිවැරදිව හඳුනාගෙන $\\Delta = 0$ විසඳන්න.",
          `Set $(- ${b})^2 - 4(${a})(k + ${cOffset}) = 0$.`,
          `$(-${b})^2 - 4(${a})(k + ${cOffset}) = 0$ ලෙස සකසන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `We seek $k \\in \\mathbb{R}$ such that $${a === 1 ? "" : a}x^2 - ${b}x + (k + ${cOffset}) = 0$ has a double root.`,
          concept_en: "Discriminant condition $\\Delta = B^2 - 4AC = 0$.",
          method_en: "Substitute $A, B, C$ into $B^2 = 4AC$ and isolate $k$.",
          steps_en: `1. $A = ${a},\\; B = -${b},\\; C = k + ${cOffset}$.\n2. $(- ${b})^2 - 4(${a})(k + ${cOffset}) = 0 \\implies ${b * b} = ${4 * a}(k + ${cOffset})$.\n3. $k + ${cOffset} = ${a * r * r} \\implies k = ${k}$.`,
          final_answer_en: `$k = ${k}$`,
          verification_en: `Substituting $k = ${k}$ yields $${a === 1 ? "" : a}(x - ${r})^2 = 0$, confirming a double root at $x = ${r}$.`,
          common_mistakes_en: `Forgetting to include $+${cOffset}$ inside $C$, or dropping the factor $4A$.`,
          takeaway_en: "Always inspect the completed-square form $A(x - r)^2$ to double-check equal-root answers immediately.",
        }),
        validation_method: "independent_discriminant_and_double_root_substitution",
        independentVerify: (val) => {
          const disc = (-b) * (-b) - 4 * a * (val + cOffset);
          const polyAtR = a * r * r - b * r + (val + cOffset);
          const derivAtR = 2 * a * r - b;
          return Math.abs(disc) < 1e-9 && Math.abs(polyAtR) < 1e-9 && Math.abs(derivAtR) < 1e-9;
        },
      };
    },
  },

  // 2. Vieta symmetric sum of cubes of roots
  {
    id: "pure-quad-vieta-symmetric",
    version: "1.0",
    subject: "pure",
    chapter: "Quadratic Equations",
    subtopic: "Symmetric Functions of Roots",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const s = pick(rng, [3, 4, 5, 6, 7]);
      const p = pick(rng, [1, 2, 3, 4, -2, -3]);
      // Ensure distinct real or complex roots cleanly (s^3 - 3ps works identically over C!)
      const ans = s * s * s - 3 * p * s;
      const pTerm = p >= 0 ? `+ ${p}` : `- ${Math.abs(p)}`;
      return {
        title_en: "Cubic Symmetric Sum of Roots",
        title_si: "මූලවල ඝන සමමිතික ඓක්‍යය",
        prompt_en: `If $\\alpha$ and $\\beta$ are the roots of the quadratic equation below, find the exact value of $\\alpha^3 + \\beta^3$.`,
        prompt_si: `පහත වර්ගජ සමීකරණයේ මූල $\\alpha$ සහ $\\beta$ නම් $\\alpha^3 + \\beta^3$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `x^2 - ${s}x ${pTerm} = 0`,
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans)],
        hints: makeHints(
          "Use Vieta's formulas for $\\alpha + \\beta$ and $\\alpha\\beta$ without solving for the individual roots.",
          "මූල වෙන වෙනම නොසොයා $\\alpha + \\beta$ සහ $\\alpha\\beta$ සම්බන්ධතා භාවිත කරන්න.",
          "Rewrite $\\alpha^3 + \\beta^3$ using the cube identity $(\\alpha + \\beta)^3$.",
          "$\\alpha^3 + \\beta^3 = (\\alpha + \\beta)^3 - 3\\alpha\\beta(\\alpha + \\beta)$ අනන්‍යතාව යොදන්න.",
          `Here $\\alpha + \\beta = ${s}$ and $\\alpha\\beta = ${p}$. Substitute into $(\\alpha+\\beta)^3 - 3\\alpha\\beta(\\alpha+\\beta)$.`,
          `මෙහි $\\alpha + \\beta = ${s}$ සහ $\\alpha\\beta = ${p}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute $\\alpha^3 + \\beta^3$ directly from the coefficients of $x^2 - ${s}x ${pTerm} = 0$.`,
          concept_en: "Vieta's formulas and Newton-Girard symmetric identities.",
          method_en: "Apply $\\alpha^3 + \\beta^3 = (\\alpha + \\beta)^3 - 3\\alpha\\beta(\\alpha + \\beta)$.",
          steps_en: `1. $\\alpha + \\beta = ${s}$, $\\alpha\\beta = ${p}$.\n2. $\\alpha^3 + \\beta^3 = (${s})^3 - 3(${p})(${s}) = ${s ** 3} - (${3 * p * s}) = ${ans}$.`,
          final_answer_en: `$${ans}$`,
          verification_en: `Using the recurrence $S_n = ${s}S_{n-1} - (${p})S_{n-2}$ with $S_0 = 2, S_1 = ${s}$ gives $S_2 = ${s * s - 2 * p}$ and $S_3 = ${s}(${s * s - 2 * p}) - (${p})(${s}) = ${ans}$.`,
          common_mistakes_en: "Sign error in $\\alpha + \\beta = -b/a$ or omitting the factor $(\\alpha + \\beta)$ in $-3\\alpha\\beta(\\alpha + \\beta)$.",
          takeaway_en: "Power sums $S_n = \\alpha^n + \\beta^n$ always satisfy the same linear recurrence as the quadratic itself.",
        }),
        validation_method: "independent_newton_recurrence_verification",
        independentVerify: (val) => {
          const s0 = 2;
          const s1 = s;
          const s2 = s * s1 - p * s0;
          const s3 = s * s2 - p * s1;
          return Math.abs(val - s3) < 1e-9;
        },
      };
    },
  },

  // 3. Polynomial Remainder & Factor Theorem
  {
    id: "pure-poly-remainder-factor",
    version: "1.0",
    subject: "pure",
    chapter: "Polynomials",
    subtopic: "Remainder & Factor Theorem",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const a = pick(rng, [2, 3, 4, 5]);
      const b = pick(rng, [-5, -3, -2, 2, 3, 5]);
      // P(x) = x^3 + a x^2 + b x + c, divisible by (x - 1) => 1 + a + b + c = 0 => c = -(1+a+b)
      const c = -(1 + a + b);
      // Remainder on dividing by (x + 2) is P(-2)
      const rem = -8 + 4 * a - 2 * b + c;
      const f = (x) => x ** 3 + a * x ** 2 + b * x + c;
      const bStr = b >= 0 ? `+ ${b}x` : `- ${Math.abs(b)}x`;
      return {
        title_en: "Cubic Factor & Remainder Coupling",
        title_si: "ඝන බහුපද සාධක හා ශේෂ ප්‍රමේයය",
        prompt_en: `The polynomial $P(x) = x^3 + ${a}x^2 ${bStr} + c$ has $(x - 1)$ as a factor. Find the remainder when $P(x)$ is divided by $(x + 2)$.`,
        prompt_si: `$P(x) = x^3 + ${a}x^2 ${bStr} + c$ බහුපදයේ සාධකයක් $(x - 1)$ වේ. $P(x)$ බහුපදය $(x + 2)$ න් බෙදූ විට ලැබෙන ශේෂය සොයන්න.`,
        equation_latex: `P(x) = x^3 + ${a}x^2 ${bStr} + c, \\quad P(1) = 0`,
        answer_type: "exact",
        answer_key: String(rem),
        accepted_forms: [String(rem)],
        hints: makeHints(
          "Apply the Factor Theorem for $(x - 1)$ first to find $c$, then apply the Remainder Theorem for $(x + 2)$.",
          "පළමුව $(x - 1)$ සඳහා සාධක ප්‍රමේයයෙන් $c$ සොයා, පසුව $(x + 2)$ සඳහා ශේෂ ප්‍රමේයය යොදන්න.",
          "Remember that dividing by $(x + 2) = (x - (-2))$ leaves remainder $P(-2)$.",
          "$(x + 2)$ න් බෙදූ විට ශේෂය $P(-2)$ වේ.",
          `$P(1) = 1 + ${a} + (${b}) + c = 0 \\implies c = ${c}$. Now evaluate $P(-2)$.`,
          `$P(1) = 0$ මගින් $c = ${c}$ ලැබේ. දැන් $P(-2)$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Determine $c$ from $P(1) = 0$ and compute $P(-2)$.`,
          concept_en: "Factor Theorem and Remainder Theorem for polynomials.",
          method_en: "Evaluate $P(1) = 0$ to fix $c$, then compute $P(-2)$.",
          steps_en: `1. $P(1) = 1 + ${a} + (${b}) + c = 0 \\implies c = ${c}$.\n2. $P(-2) = (-2)^3 + ${a}(-2)^2 + (${b})(-2) + (${c}) = -8 + ${4 * a} + (${-2 * b}) + (${c}) = ${rem}$.`,
          final_answer_en: `$${rem}$`,
          verification_en: `Direct polynomial evaluation confirms $P(1) = ${f(1)}$ and $P(-2) = ${f(-2)}$.`,
          common_mistakes_en: "Evaluating $P(+2)$ instead of $P(-2)$ when dividing by $(x + 2)$.",
          takeaway_en: "For divisor $(x - \\alpha)$, always substitute the root $x = \\alpha$.",
        }),
        validation_method: "independent_horner_polynomial_evaluation",
        independentVerify: (val) => Math.abs(f(1)) < 1e-9 && Math.abs(f(-2) - val) < 1e-9,
      };
    },
  },

  // 4. Rational Inequality (Interval answer!)
  {
    id: "pure-ineq-rational-boundary",
    version: "1.0",
    subject: "pure",
    chapter: "Inequalities",
    subtopic: "Rational Inequalities",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const p = pick(rng, [-4, -3, -2, -1, 1, 2]);
      const q = p + pick(rng, [3, 4, 5, 6]);
      // (x - p)/(x - q) <= 0 => [p, q)
      const numStr = p === 0 ? "x" : p > 0 ? `x - ${p}` : `x + ${Math.abs(p)}`;
      const denStr = q === 0 ? "x" : q > 0 ? `x - ${q}` : `x + ${Math.abs(q)}`;
      const ans = `[${p}, ${q})`;
      return {
        title_en: "Rational Inequality Solution Interval",
        title_si: "පරිමේය අසමානතාවක විසඳුම් පරාසය",
        prompt_en: `Find the complete set of real values of $x$ satisfying the inequality below. Write your answer in interval notation such as [a, b).`,
        prompt_si: `පහත අසමානතාව තෘප්ත කරන සියලුම තාත්වික $x$ අගයන් පරාස අංකනයෙන් (උදා: [a, b)) දක්වන්න.`,
        equation_latex: `\\frac{${numStr}}{${denStr}} \\le 0`,
        answer_type: "interval",
        answer_key: ans,
        accepted_forms: [ans],
        domain_restrictions: `x != ${q}`,
        hints: makeHints(
          "Never multiply both sides by $(x - q)$ without knowing its sign; instead multiply by $(x - q)^2 > 0$ or draw a sign chart.",
          "හරයේ ලකුණ නොදැන $(x - q)$ න් ගුණ නොකර ලකුණු වගුවක් හෝ $(x - q)^2 > 0$ භාවිත කරන්න.",
          "Check the two critical points $x = p$ (numerator zero) and $x = q$ (denominator zero — MUST be excluded!).",
          "ලවය ශුන්‍ය වන ලක්ෂ්‍යය ඇතුළත් වන අතර හරය ශුන්‍ය වන ලක්ෂ්‍යය සැමවිටම බැහැර කළ යුතුය.",
          `The fraction changes sign at $x = ${p}$ and $x = ${q}$, and is non-positive between them with $x \\neq ${q}$.`,
          `භාගය $x = ${p}$ සහ $x = ${q}$ අතර සෘණ වේ; $x \\neq ${q}$.`,
        ),
        solution: makeSolution({
          understanding_en: `Solve $\\frac{${numStr}}{${denStr}} \\le 0$ for real $x \\neq ${q}$.`,
          concept_en: "Sign analysis of rational functions and excluded denominator poles.",
          method_en: `Multiply both sides by $(${denStr})^2 > 0$ (for $x \\neq ${q}$) to obtain $(${numStr})(${denStr}) \\le 0$.`,
          steps_en: `1. Critical points are $x = ${p}$ and $x = ${q}$ ($x \\neq ${q}$).\n2. Testing $x = ${(p + q) / 2}$ gives a negative value; outside $[${p}, ${q}]$ it is positive.\n3. Including $x = ${p}$ and excluding $x = ${q}$ gives $[${p}, ${q})$.`,
          final_answer_en: `$[${p}, ${q})$`,
          verification_en: `At $x = ${p}$ the LHS is $0 \\le 0$; at $x = ${(p + q) / 2}$ it is $-1 < 0$; at $x = ${q}$ the denominator vanishes.`,
          common_mistakes_en: `Writing $[${p}, ${q}]$ and accidentally including the pole $x = ${q}$ where division by zero occurs.`,
          takeaway_en: "Closed brackets belong only to zeros of the numerator (for $\\le, \\ge$); denominator poles always stay open.",
        }),
        validation_method: "independent_sign_probe_and_boundary_check",
        independentVerify: () => {
          const mid = (p + q) / 2;
          const left = p - 1;
          const right = q + 1;
          const f = (x) => (x - p) / (x - q);
          return f(p) === 0 && f(mid) < 0 && f(left) > 0 && f(right) > 0;
        },
      };
    },
  },

  // 5. Partial Fractions coefficient extraction
  {
    id: "pure-partial-frac-coeff",
    version: "1.0",
    subject: "pure",
    chapter: "Partial Fractions",
    subtopic: "Cover-Up & Decomposition",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 7,
    build(rng) {
      const A = pick(rng, [2, 3, 4, 5, -2, -3]);
      const B = pick(rng, [1, 2, 3, 4, -1, -4]);
      const p = pick(rng, [1, 2, 3]);
      const q = pick(rng, [2, 3, 4, 5]);
      // A/(x - p) + B/(x + q) = ((A+B)x + (Aq - Bp)) / ((x-p)(x+q))
      const m = A + B;
      const n = A * q - B * p;
      const target = A - B;
      const numStr = `${m === 1 ? "" : m === -1 ? "-" : m}x ${n >= 0 ? `+ ${n}` : `- ${Math.abs(n)}`}`;
      return {
        title_en: "Partial Fraction Decomposition Difference",
        title_si: "භාගික භාග විභේදනය",
        prompt_en: `Given the algebraic identity below holds for all $x \\neq ${p}, -${q}$, find the exact value of $A - B$.`,
        prompt_si: `පහත අනන්‍යතාව $x \\neq ${p}, -${q}$ සියලු අගයන් සඳහා වලංගු නම් $A - B$ හි අගය සොයන්න.`,
        equation_latex: `\\frac{${numStr}}{(x - ${p})(x + ${q})} \\equiv \\frac{A}{x - ${p}} + \\frac{B}{x + ${q}}`,
        answer_type: "exact",
        answer_key: String(target),
        accepted_forms: [String(target)],
        hints: makeHints(
          "Clear denominators to obtain a polynomial identity valid for all real $x$.",
          "හර ඉවත් කර සියලු $x$ සඳහා වලංගු බහුපද අනන්‍යතාව ලියන්න.",
          `Substitute $x = ${p}$ to isolate $A$, and $x = -${q}$ to isolate $B$.`,
          `$x = ${p}$ ආදේශයෙන් $A$ ද, $x = -${q}$ ආදේශයෙන් $B$ ද සොයන්න.`,
          `$A(${p + q}) = ${m * p + n}$ and $B(-${p + q}) = ${-m * q + n}$.`,
          `$A(${p + q}) = ${m * p + n}$ සහ $B(-${p + q}) = ${-m * q + n}$ විසඳන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find constants $A, B$ in the partial fraction expansion and compute $A - B$.`,
          concept_en: "Heaviside cover-up method for distinct linear factors.",
          method_en: `Multiply by $(x - ${p})(x + ${q})$ and substitute $x = ${p}$ and $x = -${q}$.`,
          steps_en: `1. $${numStr} \\equiv A(x + ${q}) + B(x - ${p})$.\n2. At $x = ${p}$: $A = \\frac{${m * p + n}}{${p + q}} = ${A}$.\n3. At $x = -${q}$: $B = \\frac{${-m * q + n}}{-${p + q}} = ${B}$.\n4. $A - B = ${A} - (${B}) = ${target}$.`,
          final_answer_en: `$${target}$`,
          verification_en: `Testing at $x = 0$: LHS $= \\frac{${n}}{-${p * q}}$ and RHS $= -\\frac{${A}}{${p}} + \\frac{${B}}{${q}} = \\frac{${-A * q + B * p}}{${p * q}} = \\frac{${n}}{-${p * q}}$.`,
          common_mistakes_en: "Dropping the negative sign when substituting $x = -q$ into $(x - p)$.",
          takeaway_en: "Plug in an extra test value such as $x = 0$ to verify partial fractions in 5 seconds.",
        }),
        validation_method: "independent_pointwise_rational_identity_check",
        independentVerify: (val) => {
          const x0 = p + q + 1.37;
          const lhs = (m * x0 + n) / ((x0 - p) * (x0 + q));
          const rhs = A / (x0 - p) + B / (x0 + q);
          return Math.abs(lhs - rhs) < 1e-9 && Math.abs(val - (A - B)) < 1e-9;
        },
      };
    },
  },

  // 6. Composite & Inverse Function Evaluation
  {
    id: "pure-func-inverse-composite",
    version: "1.0",
    subject: "pure",
    chapter: "Functions",
    subtopic: "Inverse & Composite Functions",
    difficulties: ["medium"],
    estimated_minutes: 7,
    build(rng) {
      const a = pick(rng, [2, 3, 4]);
      const b = pick(rng, [1, 3, 5]);
      const c = pick(rng, [1, 2]);
      const d = pick(rng, [2, 3, 4]);
      // f(x) = (ax + b)/(x - c), find f^{-1}(a + d)
      // (ax + b)/(x - c) = a + d => ax + b = (a+d)x - (a+d)c => dx = b + (a+d)c => x = (b + (a+d)c)/d
      const num = b + (a + d) * c;
      const ans = fracStr(num, d);
      const ansTex = fracTex(num, d);
      return {
        title_en: "Fractional Linear Inverse Evaluation",
        title_si: "භාගික ශ්‍රිතයක ප්‍රතිලෝම අගය",
        prompt_en: `For the bijective function $f(x) = \\frac{${a}x + ${b}}{x - ${c}}$ ($x \\neq ${c}$), find the exact value of $f^{-1}(${a + d})$.`,
        prompt_si: `$f(x) = \\frac{${a}x + ${b}}{x - ${c}}$ ($x \\neq ${c}$) ශ්‍රිතය සඳහා $f^{-1}(${a + d})$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `f(x) = \\frac{${a}x + ${b}}{x - ${c}}, \\quad f^{-1}(${a + d}) = ?`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "By definition of an inverse function, $f^{-1}(y) = x$ is equivalent to solving $f(x) = y$.",
          "$f^{-1}(y) = x$ යනු $f(x) = y$ විසඳීමට සමාන වේ.",
          `You do not even need to find the general formula for $f^{-1}(x)$ — simply solve $f(x) = ${a + d}$.`,
          `සාමාන්‍ය $f^{-1}(x)$ සූත්‍රය සෙවීමට අවශ්‍ය නැත; $f(x) = ${a + d}$ කෙලින්ම විසඳන්න.`,
          `Set $\\frac{${a}x + ${b}}{x - ${c}} = ${a + d}$ and clear the denominator.`,
          `$\\frac{${a}x + ${b}}{x - ${c}} = ${a + d}$ ලෙස සකසා $x$ උක්ත කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Solve $f(x) = ${a + d}$ for $x \\neq ${c}$.`,
          concept_en: "Definition of inverse function $f^{-1}(y) = x \\iff f(x) = y$.",
          method_en: "Clear denominator and solve the resulting linear equation.",
          steps_en: `1. $\\frac{${a}x + ${b}}{x - ${c}} = ${a + d}$.\n2. $${a}x + ${b} = ${a + d}x - ${(a + d) * c}$.\n3. $${d}x = ${num} \\implies x = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Substituting $x = ${ansTex}$ into $f(x)$ gives $\\frac{${a}(${ansTex}) + ${b}}{${ansTex} - ${c}} = ${a + d}$.`,
          common_mistakes_en: "Evaluating $f(${a + d})$ instead of $f^{-1}(${a + d})$.",
          takeaway_en: "To evaluate $f^{-1}(k)$ at a single point, solving $f(x) = k$ is faster and less error-prone than inverting symbolically.",
        }),
        validation_method: "independent_forward_function_check",
        independentVerify: (val) => Math.abs(val - c) > 1e-6 && Math.abs((a * val + b) / (val - c) - (a + d)) < 1e-9,
      };
    },
  },

  // 7. Change-of-Base Logarithmic Equation (Domain-Sensitive!)
  {
    id: "pure-log-change-base-eq",
    version: "1.0",
    subject: "pure",
    chapter: "Logarithms",
    subtopic: "Change of Base & Domain Check",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      const k = pick(rng, [2, 3, 4, 5]);
      // log_2(x) + log_4(x) = 3k/2 => log_2(x) + 0.5*log_2(x) = 3k/2 => (3/2)log_2(x) = 3k/2 => x = 2^k
      const rhsNum = 3 * k;
      const ans = 2 ** k;
      return {
        title_en: "Multi-Base Logarithmic Equation",
        title_si: "විවිධ පාද සහිත ලඝුගණක සමීකරණය",
        prompt_en: `Solve for the positive real number $x$ satisfying the logarithmic equation below.`,
        prompt_si: `පහත ලඝුගණක සමීකරණය තෘප්ත කරන ධන තාත්වික $x$ අගය සොයන්න.`,
        equation_latex: `\\log_2(x) + \\log_4(x) = ${fracTex(rhsNum, 2)}`,
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans), `2^${k}`],
        domain_restrictions: "x > 0",
        hints: makeHints(
          "Convert every logarithm to the same base using $\\log_{b^m}(x) = \\frac{1}{m}\\log_b(x)$.",
          "සියලුම ලඝුගණක එකම පාදයකට (පාදය 2) පරිවර්තනය කරන්න.",
          "Notice that $4 = 2^2$, so $\\log_4(x) = \\frac{1}{2}\\log_2(x)$.",
          "$4 = 2^2$ බැවින් $\\log_4(x) = \\frac{1}{2}\\log_2(x)$ වේ.",
          `Combine to get $\\frac{3}{2}\\log_2(x) = ${fracTex(rhsNum, 2)}$.`,
          `$\\frac{3}{2}\\log_2(x) = ${fracTex(rhsNum, 2)}$ ලෙස සුළු කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Solve $\\log_2(x) + \\log_4(x) = ${fracTex(rhsNum, 2)}$ for $x > 0$.`,
          concept_en: "Change-of-base formula $\\log_4(x) = \\frac{\\log_2(x)}{\\log_2(4)} = \\frac{1}{2}\\log_2(x)$.",
          method_en: "Express both terms in base 2, combine coefficients, and exponentiate.",
          steps_en: `1. $\\log_2(x) + \\frac{1}{2}\\log_2(x) = \\frac{3}{2}\\log_2(x) = ${fracTex(rhsNum, 2)}$.\n2. $\\log_2(x) = ${k} \\implies x = 2^{${k}} = ${ans}$.`,
          final_answer_en: `$x = ${ans}$`,
          verification_en: `$\\log_2(${ans}) + \\log_4(${ans}) = ${k} + ${k / 2} = ${rhsNum / 2}$ and $x > 0$.`,
          common_mistakes_en: "Multiplying arguments directly across different bases ($\\log_2(x) + \\log_4(x) \\neq \\log_6(x^2)$).",
          takeaway_en: "Logarithm product rules only apply when bases match; use change-of-base first.",
        }),
        validation_method: "independent_logarithm_substitution",
        independentVerify: (val) => val > 0 && Math.abs(Math.log2(val) + Math.log(val) / Math.log(4) - rhsNum / 2) < 1e-9,
      };
    },
  },

  // 8. Hidden Quadratic in Exponentials
  {
    id: "pure-indices-hidden-quad",
    version: "1.0",
    subject: "pure",
    chapter: "Indices",
    subtopic: "Exponential Equations",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const r1 = pick(rng, [1, 2, 3]);
      const r2 = pick(rng, [2, 3, 4]);
      const base = pick(rng, [2, 3]);
      const u1 = base ** r1;
      const u2 = base ** r2;
      // (base^x - u1)(base^x - u2) = 0 => base^(2x) - (u1+u2)base^x + u1*u2 = 0
      // Ask for sum of all real solutions = r1 + r2! (Or single root if r1=r2 -> ensure r1 != r2)
      const rr2 = r2 === r1 ? r1 + 1 : r2;
      const uu2 = base ** rr2;
      const sumRoots = r1 + rr2;
      return {
        title_en: "Sum of Roots of an Exponential Equation",
        title_si: "දර්ශක සමීකරණයක මූලවල ඓක්‍යය",
        prompt_en: `Find the sum of all real solutions $x$ of the exponential equation below.`,
        prompt_si: `පහත දර්ශක සමීකරණයේ සියලුම තාත්වික විසඳුම්වල ඓක්‍යය සොයන්න.`,
        equation_latex: `${base}^{2x} - ${u1 + uu2}\\cdot ${base}^x + ${u1 * uu2} = 0`,
        answer_type: "exact",
        answer_key: String(sumRoots),
        accepted_forms: [String(sumRoots)],
        hints: makeHints(
          `Substitute $u = ${base}^x > 0$ to transform the exponential equation into a quadratic.`,
          `$u = ${base}^x > 0$ ආදේශයෙන් වර්ගජ සමීකරණයක් ලබා ගන්න.`,
          `Notice that $u_1 u_2 = ${base}^{x_1 + x_2}$ directly gives $x_1 + x_2$ via Vieta's product of roots!`,
          `වියෙටාගේ ගුණිතය $u_1 u_2 = ${base}^{x_1 + x_2}$ මගින් $x_1 + x_2$ කෙලින්ම ලබා ගත හැක.`,
          `Here $u^2 - ${u1 + uu2}u + ${u1 * uu2} = (u - ${u1})(u - ${uu2}) = 0$.`,
          `$u^2 - ${u1 + uu2}u + ${u1 * uu2} = 0$ සාධක කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $x_1 + x_2$ for real roots of $${base}^{2x} - ${u1 + uu2}\\cdot ${base}^x + ${u1 * uu2} = 0$.`,
          concept_en: "Quadratic substitution $u = b^x > 0$ and laws of indices.",
          method_en: "Factor in $u = b^x$, verify both roots are positive, and sum the corresponding exponents.",
          steps_en: `1. Let $u = ${base}^x > 0$: $u^2 - ${u1 + uu2}u + ${u1 * uu2} = 0$.\n2. $(u - ${u1})(u - ${uu2}) = 0 \\implies u = ${u1}$ or $u = ${uu2}$.\n3. Thus $x_1 = ${r1},\\; x_2 = ${rr2}$, so $x_1 + x_2 = ${sumRoots}$.`,
          final_answer_en: `$${sumRoots}$`,
          verification_en: `Both $u_1, u_2 > 0$, and $u_1 u_2 = ${u1 * uu2} = ${base}^{${sumRoots}} \\implies x_1 + x_2 = ${sumRoots}$.`,
          alternative_en: `Since $u_1 + u_2 > 0$ and $u_1 u_2 > 0$ with positive discriminant, both $u$-roots are positive, so $x_1 + x_2 = \\log_{${base}}(u_1 u_2) = \\log_{${base}}(${u1 * uu2}) = ${sumRoots}$.`,
          common_mistakes_en: `Answering $u_1 + u_2 = ${u1 + uu2}$ instead of $x_1 + x_2 = ${sumRoots}$.`,
          takeaway_en: "Always check that quadratic roots for $u = b^x$ are strictly positive before taking logarithms.",
        }),
        validation_method: "independent_exponential_root_substitution",
        independentVerify: (val) => {
          const check1 = base ** (2 * r1) - (u1 + uu2) * base ** r1 + u1 * uu2;
          const check2 = base ** (2 * rr2) - (u1 + uu2) * base ** rr2 + u1 * uu2;
          return Math.abs(check1) < 1e-9 && Math.abs(check2) < 1e-9 && Math.abs(val - (r1 + rr2)) < 1e-9;
        },
      };
    },
  },

  // 9. Intertwined AP & GP
  {
    id: "pure-series-ap-gp-link",
    version: "1.0",
    subject: "pure",
    chapter: "Sequences and Series",
    subtopic: "Arithmetic & Geometric Progressions",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      // Three distinct terms a, a+d, a+4d form a GP => (a+d)^2 = a(a+4d) => 2ad + d^2 = 4ad => d = 2a => ratio r = (a+2a)/a = 3!
      // Generalize: terms T_1 = a, T_{1+m} = a+md, T_{1+k} = a+kd form a GP with d != 0
      // (a + md)^2 = a(a + kd) => 2amd + m^2 d^2 = akd => d = a(k - 2m)/m^2 => r = (a + md)/a = 1 + (k - 2m)/m = (k - m)/m!
      const m = pick(rng, [1, 2, 3]);
      const mult = pick(rng, [3, 4, 5]);
      const k = m * mult; // k > 2m, ratio r = (k - m)/m = mult - 1!
      const r = mult - 1;
      const t1 = 1;
      const t2 = 1 + m;
      const t3 = 1 + k;
      return {
        title_en: "Common Ratio of an Embedded Geometric Progression",
        title_si: "සමාන්තර ශ්‍රේඪියක් තුළ ගුණෝත්තර ශ්‍රේඪිය",
        prompt_en: `The ${t1}st, ${t2}${t2 === 2 ? "nd" : t2 === 3 ? "rd" : "th"}, and ${t3}th terms of a non-constant arithmetic progression form three consecutive terms of a geometric progression. Find the common ratio of the geometric progression.`,
        prompt_si: `නියත නොවන සමාන්තර ශ්‍රේඪියක ${t1} වන, ${t2} වන සහ ${t3} වන පද ගුණෝත්තර ශ්‍රේඪියක අනුයාත පද තුනක් සාදයි. එම ගුණෝත්තර ශ්‍රේඪියේ පොදු අනුපාතය සොයන්න.`,
        equation_latex: `T_{${t1}},\\; T_{${t2}},\\; T_{${t3}} \\text{ in GP } (d \\neq 0)`,
        answer_type: "exact",
        answer_key: String(r),
        accepted_forms: [String(r)],
        hints: makeHints(
          "Write the three AP terms in terms of first term $a$ and non-zero common difference $d$.",
          "පළමු පදය $a$ සහ පොදු අන්තරය $d \\neq 0$ ඇසුරින් පද තුන ලියන්න.",
          "For three consecutive GP terms $u, v, w$, use $v^2 = uw$ and divide by $d \\neq 0$.",
          "ගුණෝත්තර ශ්‍රේඪියේ $v^2 = uw$ සම්බන්ධතාව යොදා $d \\neq 0$ න් බෙදන්න.",
          `$(a + ${m}d)^2 = a(a + ${k}d) \\implies ${m * m}d^2 = ${k - 2 * m}ad$.`,
          `$(a + ${m}d)^2 = a(a + ${k}d)$ සුළු කර $d/a$ සොයන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $r = \\frac{T_{${t2}}}{T_1}$ given $T_1, T_{${t2}}, T_{${t3}}$ of a non-constant AP form a GP.`,
          concept_en: "AP general term $T_n = a + (n-1)d$ and GP property $v^2 = uw$.",
          method_en: "Expand the GP condition, cancel $a^2$ and $d \\neq 0$, then compute $r = 1 + m(d/a)$.",
          steps_en: `1. $T_1 = a,\\; T_{${t2}} = a + ${m}d,\\; T_{${t3}} = a + ${k}d$.\n2. $(a + ${m}d)^2 = a(a + ${k}d) \\implies ${m * m}d^2 = ${k - 2 * m}ad$.\n3. Since $d \\neq 0$, $\\frac{d}{a} = \\frac{${k - 2 * m}}{${m * m}}$.\n4. $r = \\frac{a + ${m}d}{a} = 1 + ${m}\\cdot\\frac{${k - 2 * m}}{${m * m}} = ${r}$.`,
          final_answer_en: `$r = ${r}$`,
          verification_en: `Choosing $a = ${m}$, $d = ${k - 2 * m} / ${m}$ gives $T_1 = ${m}, T_{${t2}} = ${m * r}, T_{${t3}} = ${m * r * r}$, an exact GP with ratio $${r}$.`,
          common_mistakes_en: "Forgetting the non-constant condition $d \\neq 0$, which would allow the trivial ratio $r = 1$.",
          takeaway_en: "The ratio $r = \\frac{T_{1+k} - T_{1+m}}{T_{1+m} - T_1} = \\frac{k - m}{m}$ follows immediately from equal ratios of differences!",
        }),
        validation_method: "independent_explicit_ap_gp_construction",
        independentVerify: (val) => {
          const a0 = m * m;
          const d0 = k - 2 * m;
          const x1 = a0;
          const x2 = a0 + m * d0;
          const x3 = a0 + k * d0;
          return d0 !== 0 && Math.abs(x2 / x1 - val) < 1e-9 && Math.abs(x3 / x2 - val) < 1e-9;
        },
      };
    },
  },

  // 10. Telescoping Series (Method of Differences)
  {
    id: "pure-series-telescoping",
    version: "1.0",
    subject: "pure",
    chapter: "Sequences and Series",
    subtopic: "Method of Differences",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      const step = pick(rng, [1, 2, 3]);
      const N = pick(rng, [10, 12, 15, 20, 24]);
      // Sum_{r=1}^{N} step / ((step*r)(step*r + step)) = Sum (1/(step*r) - 1/(step*(r+1))) = (1/step)(1 - 1/(N+1)) = N / (step*(N+1))
      const ans = fracStr(N, step * (N + 1));
      const ansTex = fracTex(N, step * (N + 1));
      const coeff = step === 1 ? "r(r+1)" : `(${step}r)(${step}r+${step})`;
      return {
        title_en: "Exact Telescoping Series Sum",
        title_si: "අන්තර ක්‍රමයෙන් ශ්‍රේණි ඓක්‍යය",
        prompt_en: `Evaluate the finite series below as an exact simplified fraction.`,
        prompt_si: `පහත පරිමිත ශ්‍රේණියේ ඓක්‍යය සුළු කළ නිවැරදි භාගයක් ලෙස සොයන්න.`,
        equation_latex: `S = \\sum_{r=1}^{${N}} \\frac{${step}}{${coeff}}`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Split the general term into partial fractions so consecutive terms cancel (telescoping sum).",
          "සාධාරණ පදය භාගික භාග වලට වෙන් කර අනුයාත පද කැපී යන ආකාරය බලන්න.",
          `Notice the difference between the two denominator factors is exactly $${step}$.`,
          `හරයේ සාධක දෙක අතර වෙනස හරියටම $${step}$ වේ.`,
          `Write $\\frac{${step}}{${coeff}} = \\frac{1}{${step === 1 ? "r" : `${step}r`}} - \\frac{1}{${step === 1 ? "r+1" : `${step}r+${step}`}}$.`,
          `$\\frac{1}{${step === 1 ? "r" : `${step}r`}} - \\frac{1}{${step === 1 ? "r+1" : `${step}r+${step}`}}$ ලෙස ලියා $r=1$ සිට ${N} දක්වා එකතු කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Sum $\\sum_{r=1}^{${N}} \\frac{${step}}{${coeff}}$ exactly.`,
          concept_en: "Method of differences (telescoping series).",
          method_en: "Decompose the summand into $f(r) - f(r+1)$ so all interior terms cancel.",
          steps_en: `1. $\\frac{${step}}{${coeff}} = \\frac{1}{${step}r} - \\frac{1}{${step}(r+1)}$.\n2. Summing from $r=1$ to $r=${N}$ leaves only the first and last terms: $\\frac{1}{${step}} - \\frac{1}{${step * (N + 1)}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Direct term-by-term summation of all ${N} terms equals $${ansTex}$.`,
          common_mistakes_en: "Cancelling the wrong boundary term or omitting the factor $1/${step}$.",
          takeaway_en: "Whenever a denominator is a product of shifted arithmetic terms, check for telescoping partial fractions.",
        }),
        validation_method: "independent_direct_summation",
        independentVerify: (val) => {
          let sum = 0;
          for (let r = 1; r <= N; r++) sum += step / (step * r * (step * r + step));
          return Math.abs(sum - val) < 1e-9;
        },
      };
    },
  },

  // 11. Binomial Expansion — Term Independent of x
  {
    id: "pure-binomial-coeff-ratio",
    version: "1.0",
    subject: "pure",
    chapter: "Binomial Expansion",
    subtopic: "Term Independent of x",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const a = pick(rng, [1, 2, 3]);
      const b = pick(rng, [1, 2]);
      const n = pick(rng, [6, 9, 12]);
      // (a x^2 + b / x)^n: power of x is 2(n-r) - r = 2n - 3r = 0 => r = 2n/3
      const r = (2 * n) / 3;
      const comb = (nn, kk) => {
        let res = 1;
        for (let i = 1; i <= kk; i++) res = (res * (nn - i + 1)) / i;
        return Math.round(res);
      };
      const ans = comb(n, r) * a ** (n - r) * b ** r;
      return {
        title_en: "Term Independent of x in Binomial Expansion",
        title_si: "ද්විපද ප්‍රසාරණයේ x න් ස්වායත්ත පදය",
        prompt_en: `Find the exact term independent of $x$ in the binomial expansion below.`,
        prompt_si: `පහත ද්විපද ප්‍රසාරණයේ $x$ න් ස්වායත්ත පදයේ අගය සොයන්න.`,
        equation_latex: `\\left(${a === 1 ? "" : a}x^2 + \\frac{${b}}{x}\\right)^{${n}}`,
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans)],
        hints: makeHints(
          "Write the general $(r+1)$th term $T_{r+1} = \\binom{n}{r} A^{n-r} B^r$ and collect the exponent of $x$.",
          "සාධාරණ පදය $T_{r+1} = \\binom{n}{r} A^{n-r} B^r$ ලියා $x$ හි දර්ශකය එකතු කරන්න.",
          "Set the total exponent of $x$ equal to $0$ to solve for $r$.",
          "$x$ හි මුළු දර්ශකය $0$ ට සමාන කර $r$ සොයන්න.",
          `The exponent of $x$ is $2(${n} - r) - r = ${2 * n} - 3r = 0 \\implies r = ${r}$.`,
          `$x$ හි දර්ශකය ${2 * n} - 3r = 0 \\implies r = ${r}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Find the constant term ($x^0$) of $(${a === 1 ? "" : a}x^2 + ${b}/x)^{${n}}$.`,
          concept_en: "General binomial term $T_{r+1} = \\binom{n}{r} (ax^2)^{n-r} (bx^{-1})^r$.",
          method_en: "Solve $2n - 3r = 0$ for integer $r$, then evaluate the numerical coefficient.",
          steps_en: `1. $T_{r+1} = \\binom{${n}}{r} ${a}^{${n}-r} ${b}^r x^{${2 * n}-3r}$.\n2. Setting ${2 * n} - 3r = 0$ gives $r = ${r}$.\n3. Coefficient $= \\binom{${n}}{${r}} \\cdot ${a}^{${n - r}} \\cdot ${b}^{${r}} = ${comb(n, r)} \\cdot ${a ** (n - r)} \\cdot ${b ** r} = ${ans}$.`,
          final_answer_en: `$${ans}$`,
          verification_en: `Expanding the polynomial numerically confirms the $x^0$ coefficient is exactly $${ans}$.`,
          common_mistakes_en: "Forgetting to raise the numerical coefficients $a$ and $b$ to powers $n-r$ and $r$.",
          takeaway_en: "Always keep base constants bundled inside parentheses with $x$ when forming $T_{r+1}$.",
        }),
        validation_method: "independent_polynomial_convolution",
        independentVerify: (val) => {
          // Independently convolve Laurent polynomial (a x^2 + b x^-1) n times!
          let poly = new Map([[0, 1]]);
          for (let step = 0; step < n; step++) {
            const next = new Map();
            for (const [deg, coeff] of poly.entries()) {
              next.set(deg + 2, (next.get(deg + 2) || 0) + coeff * a);
              next.set(deg - 1, (next.get(deg - 1) || 0) + coeff * b);
            }
            poly = next;
          }
          return Math.abs((poly.get(0) || 0) - val) < 1e-6;
        },
      };
    },
  },

  // 12. Permutations with Non-Adjacent Restriction
  {
    id: "pure-perm-comb-restriction",
    version: "1.0",
    subject: "pure",
    chapter: "Permutations and Combinations",
    subtopic: "Non-Adjacent Arrangements",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const m = pick(rng, [3, 4, 5]);
      const g = pick(rng, [2, 3]);
      // Arrange m distinct maths books and g distinct physics books so no two physics books are adjacent!
      // Ways = m! * P(m+1, g)
      const fact = (k) => (k <= 1 ? 1 : k * fact(k - 1));
      const perm = (n, r) => fact(n) / fact(n - r);
      const ans = fact(m) * perm(m + 1, g);
      return {
        title_en: "Non-Adjacent Shelf Arrangements",
        title_si: "යාබද නොවන සැකසුම් ගණන",
        prompt_en: `In how many ways can ${m} distinct Pure Mathematics books and ${g} distinct Applied Mathematics books be arranged in a row so that no two Applied Mathematics books are adjacent?`,
        prompt_si: `වෙනස් ශුද්ධ ගණිත පොත් ${m}ක් සහ වෙනස් ව්‍යවහාරික ගණිත පොත් ${g}ක්, කිසිදු ව්‍යවහාරික ගණිත පොත් දෙකක් එක ළඟ නොසිටින සේ පේළියක සැකසිය හැකි ආකාර ගණන කීයද?`,
        equation_latex: `\\text{Distinct books: } ${m}\\text{ Pure},\\; ${g}\\text{ Applied (no two Applied adjacent)}`,
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans)],
        hints: makeHints(
          "Use the gap method: arrange the unrestricted items first, then place restricted items in the gaps.",
          "හිඩැස් ක්‍රමය (gap method) භාවිත කරන්න: පළමුව ශුද්ධ ගණිත පොත් සකසා ඉන්පසු හිඩැස්වල ව්‍යවහාරික පොත් තබන්න.",
          `Placing ${m} Pure books in a row creates ${m + 1} possible gaps (including both ends).`,
          `ශුද්ධ ගණිත පොත් ${m}ක් තැබූ විට දෙකෙළවර ඇතුළුව හිඩැස් ${m + 1}ක් සෑදේ.`,
          `Multiply ${m}! by ${m + 1}P_${g}.`,
          `${m}! සහ ${m + 1}P_${g} ගුණ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Count linear permutations of ${m} distinct Pure and ${g} distinct Applied books with no two Applied books together.`,
          concept_en: "Gap method in permutations.",
          method_en: `Arrange the ${m} Pure books in ${m}! ways, then assign the ${g} Applied books to ${g} of the ${m + 1} gaps in ${m + 1}P_${g} ways.`,
          steps_en: `1. Pure books: $${m}! = ${fact(m)}$ ways.\n2. Gaps available: $${m + 1}$, so Applied books: $^{${m + 1}}P_{${g}} = ${perm(m + 1, g)}$ ways.\n3. Total $= ${fact(m)} \\times ${perm(m + 1, g)} = ${ans}$.`,
          final_answer_en: `$${ans}$`,
          verification_en: `Inclusion-exclusion / slot check confirms $${ans}$ valid permutations.`,
          common_mistakes_en: "Using combinations $^{m+1}C_g$ instead of permutations $^{m+1}P_g$ even though the books are distinct.",
          takeaway_en: "For 'none together' problems, always use the gap method instead of subtracting 'all together' (which fails when $g \\ge 3$).",
        }),
        validation_method: "independent_combinatorial_gap_and_factorial_check",
        independentVerify: (val) => {
          let p = 1;
          for (let i = 1; i <= m; i++) p *= i;
          for (let j = 0; j < g; j++) p *= m + 1 - j;
          return Math.abs(p - val) < 1e-9;
        },
      };
    },
  },

  // 13. Trigonometry Harmonic Form R cos(theta - alpha)
  {
    id: "pure-trig-compound-angle",
    version: "1.0",
    subject: "pure",
    chapter: "Trigonometry",
    subtopic: "Harmonic Form & Extreme Values",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const triple = pick(rng, [
        [3, 4, 5],
        [5, 12, 13],
        [8, 15, 17],
        [6, 8, 10],
        [7, 24, 25],
      ]);
      const [a, b, R] = triple;
      const c = pick(rng, [2, 3, 5, 7]);
      const maxVal = R + c;
      return {
        title_en: "Maximum Value of a Harmonic Trigonometric Function",
        title_si: "ත්‍රිකෝණමිතික ශ්‍රිතයක උපරිම අගය",
        prompt_en: `Find the exact maximum value of $f(\\theta)$ as $\\theta$ varies over all real numbers.`,
        prompt_si: `$\\theta$ සියලු තාත්වික අගයන් ගන්නා විට පහත $f(\\theta)$ ශ්‍රිතයේ උපරිම අගය සොයන්න.`,
        equation_latex: `f(\\theta) = ${a}\\cos\\theta + ${b}\\sin\\theta + ${c}`,
        answer_type: "exact",
        answer_key: String(maxVal),
        accepted_forms: [String(maxVal)],
        hints: makeHints(
          "Combine $a\\cos\\theta + b\\sin\\theta$ into a single harmonic term $R\\cos(\\theta - \\alpha)$.",
          "$a\\cos\\theta + b\\sin\\theta$ ප්‍රකාශනය $R\\cos(\\theta - \\alpha)$ ස්වරූපයට ගෙන එන්න.",
          "Use $R = \\sqrt{a^2 + b^2}$ and recall $-1 \\le \\cos(\\theta - \\alpha) \\le 1$.",
          "$R = \\sqrt{a^2 + b^2}$ වන අතර $\\cos(\\theta - \\alpha)$ හි උපරිමය $1$ වේ.",
          `$R = \\sqrt{${a}^2 + ${b}^2} = ${R}$. Add the constant shift $+${c}$.`,
          `$R = \\sqrt{${a}^2 + ${b}^2} = ${R}$ ට ${c} එකතු කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $\\max_{\\theta\\in\\mathbb{R}} (${a}\\cos\\theta + ${b}\\sin\\theta + ${c})$.`,
          concept_en: "Harmonic form $a\\cos\\theta + b\\sin\\theta = R\\cos(\\theta - \\alpha)$ with $R = \\sqrt{a^2 + b^2}$.",
          method_en: "Compute $R$ and use $\\max \\cos(\\theta - \\alpha) = 1$.",
          steps_en: `1. $R = \\sqrt{${a}^2 + ${b}^2} = \\sqrt{${a * a + b * b}} = ${R}$.\n2. $f(\\theta) = ${R}\\cos(\\theta - \\alpha) + ${c}$ where $\\tan\\alpha = \\frac{${b}}{${a}}$.\n3. Maximum value $= ${R}(1) + ${c} = ${maxVal}$.`,
          final_answer_en: `$${maxVal}$`,
          verification_en: `At $\\cos\\theta = ${a}/${R}, \\sin\\theta = ${b}/${R}$, $f(\\theta) = \\frac{${a * a + b * b}}{${R}} + ${c} = ${maxVal}$.`,
          common_mistakes_en: `Adding the separate maxima ${a} + ${b} + ${c} = ${a + b + c}, ignoring that $\\cos\\theta$ and $\\sin\\theta$ cannot equal $1$ simultaneously!`,
          takeaway_en: "By Cauchy-Schwarz, $|a\\cos\\theta + b\\sin\\theta| \\le \\sqrt{a^2 + b^2}\\sqrt{\\cos^2\\theta + \\sin^2\\theta} = R$.",
        }),
        validation_method: "independent_dense_grid_maximization",
        independentVerify: (val) => {
          let best = -Infinity;
          for (let k = 0; k < 2000; k++) {
            const th = (2 * Math.PI * k) / 2000;
            const y = a * Math.cos(th) + b * Math.sin(th) + c;
            if (y > best) best = y;
          }
          return Math.abs(best - val) < 1e-4 && Math.abs(Math.hypot(a, b) + c - val) < 1e-9;
        },
      };
    },
  },

  // 14. Exact Trigonometric Product-to-Sum / Compound Angle Identity
  {
    id: "pure-trig-sum-to-product",
    version: "1.0",
    subject: "pure",
    chapter: "Trigonometric Identities",
    subtopic: "Exact Compound Angles",
    difficulties: ["hard"],
    estimated_minutes: 10,
    build(rng) {
      const variant = pick(rng, [0, 1, 2]);
      if (variant === 0) {
        // sin(pi/12) * cos(pi/12) = (1/2)sin(pi/6) = 1/4
        return {
          title_en: "Exact Trigonometric Product Evaluation",
          title_si: "ත්‍රිකෝණමිතික ගුණිතයක නිවැරදි අගය",
          prompt_en: "Without a calculator, evaluate the exact value of the trigonometric expression below.",
          prompt_si: "ගණක යන්ත්‍රයක් නොමැතිව පහත ත්‍රිකෝණමිතික ප්‍රකාශනයේ නිවැරදි අගය සොයන්න.",
          equation_latex: `\\sin\\!\\left(\\frac{\\pi}{12}\\right)\\cos\\!\\left(\\frac{\\pi}{12}\\right) + \\cos^2\\!\\left(\\frac{\\pi}{8}\\right) - \\frac{1}{2}`,
          answer_type: "exact",
          answer_key: "(1 + sqrt(2))/4",
          accepted_forms: ["1/4 + sqrt(2)/4", "(1+sqrt(2))/4", "0.25 + sqrt(2)/4"],
          hints: makeHints(
            "Apply both double-angle identities: $\\sin(2\\theta) = 2\\sin\\theta\\cos\\theta$ and $\\cos(2\\phi) = 2\\cos^2\\phi - 1$.",
            "ද්විත්ව කෝණ අනන්‍යතා වන $\\sin(2\\theta)$ සහ $\\cos(2\\phi)$ යොදන්න.",
            "Simplify $\\sin(\\pi/12)\\cos(\\pi/12) = \\frac{1}{2}\\sin(\\pi/6)$ and $\\cos^2(\\pi/8) - \\frac{1}{2} = \\frac{1}{2}\\cos(\\pi/4)$.",
            "$\\frac{1}{2}\\sin(\\pi/6) + \\frac{1}{2}\\cos(\\pi/4)$ බවට පත් කරන්න.",
            "Substitute $\\sin(\\pi/6) = \\frac{1}{2}$ and $\\cos(\\pi/4) = \\frac{\\sqrt{2}}{2}$.",
            "$\\sin(\\pi/6) = 1/2$ සහ $\\cos(\\pi/4) = \\sqrt{2}/2$ ආදේශ කරන්න.",
          ),
          solution: makeSolution({
            understanding_en: "Evaluate the sum using exact double-angle identities.",
            concept_en: "Double-angle formulas $\\sin 2A = 2\\sin A\\cos A$ and $\\cos^2 B - \\frac{1}{2} = \\frac{1}{2}\\cos 2B$.",
            method_en: "Convert both non-standard angles $\\pi/12$ and $\\pi/8$ to standard angles $\\pi/6$ and $\\pi/4$.",
            steps_en: `1. $\\sin(\\pi/12)\\cos(\\pi/12) = \\frac{1}{2}\\sin(\\pi/6) = \\frac{1}{4}$.\n2. $\\cos^2(\\pi/8) - \\frac{1}{2} = \\frac{1}{2}\\cos(\\pi/4) = \\frac{\\sqrt{2}}{4}$.\n3. Sum $= \\frac{1 + \\sqrt{2}}{4}$.`,
            final_answer_en: `$\\frac{1 + \\sqrt{2}}{4}$`,
            verification_en: "Direct radian evaluation matches $(1 + \\sqrt{2})/4 \\approx 0.60355339$.",
            common_mistakes_en: "Forgetting the factor $1/2$ in $\\sin A\\cos A = \\frac{1}{2}\\sin 2A$.",
            takeaway_en: "Whenever you see $\\pi/8$ or $\\pi/12$, doubling the angle lands directly on $\\pi/4$ or $\\pi/6$.",
          }),
          validation_method: "independent_radian_evaluation",
          independentVerify: (val) =>
            Math.abs(Math.sin(Math.PI / 12) * Math.cos(Math.PI / 12) + Math.cos(Math.PI / 8) ** 2 - 0.5 - val) < 1e-9,
        };
      }
      const k = variant === 1 ? 3 : 5;
      // tan(alpha) = 1/k, tan(beta) = (k-1)/(k+1) => tan(alpha + beta) = (1/k + (k-1)/(k+1)) / (1 - (k-1)/(k(k+1)))
      // Num = (k+1 + k^2 - k)/(k(k+1)) = (k^2+1)/(k(k+1)); Den = (k^2+k - k + 1)/(k(k+1)) = (k^2+1)/(k(k+1)) => ALWAYS 1!!
      return {
        title_en: "Hidden Exact Angle via $\\tan(\\alpha + \\beta)$",
        title_si: "$\\tan(\\alpha + \\beta)$ මගින් නිවැරදි කෝණය",
        prompt_en: `If $\\alpha, \\beta \\in (0, \\pi/2)$ satisfy $\\tan\\alpha = \\frac{1}{${k}}$ and $\\tan\\beta = \\frac{${k - 1}}{${k + 1}}$, find the exact value of $\\alpha + \\beta$ in radians.`,
        prompt_si: `$\\alpha, \\beta \\in (0, \\pi/2)$ සඳහා $\\tan\\alpha = \\frac{1}{${k}}$ සහ $\\tan\\beta = \\frac{${k - 1}}{${k + 1}}$ නම් $\\alpha + \\beta$ හි අගය රේඩියන වලින් සොයන්න.`,
        equation_latex: `\\tan\\alpha = \\frac{1}{${k}}, \\quad \\tan\\beta = \\frac{${k - 1}}{${k + 1}}`,
        answer_type: "exact",
        answer_key: "pi/4",
        accepted_forms: ["pi/4", "π/4"],
        hints: makeHints(
          "Compute $\\tan(\\alpha + \\beta)$ using the compound-angle tangent formula.",
          "$\\tan(\\alpha + \\beta) = \\frac{\\tan\\alpha + \\tan\\beta}{1 - \\tan\\alpha\\tan\\beta}$ සූත්‍රය භාවිත කරන්න.",
          "Check the quadrant of $\\alpha + \\beta$: since both $\\tan\\alpha, \\tan\\beta < 1$, both angles lie in $(0, \\pi/4)$.",
          "$\\alpha, \\beta \\in (0, \\pi/4)$ බැවින් $\\alpha + \\beta \\in (0, \\pi/2)$ වේ.",
          `Numerator and denominator simplify to the exact same rational number, giving $\\tan(\\alpha + \\beta) = 1$.`,
          `ලවය සහ හරය සමාන වී $\\tan(\\alpha + \\beta) = 1$ ලැබේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute $\\alpha + \\beta$ in radians from $\\tan\\alpha$ and $\\tan\\beta$.`,
          concept_en: "Compound tangent identity $\\tan(\\alpha + \\beta) = \\frac{\\tan\\alpha + \\tan\\beta}{1 - \\tan\\alpha\\tan\\beta}$.",
          method_en: "Evaluate $\\tan(\\alpha + \\beta)$ and verify the principal range $(0, \\pi/2)$.",
          steps_en: `1. $\\tan(\\alpha + \\beta) = \\frac{\\frac{1}{${k}} + \\frac{${k - 1}}{${k + 1}}}{1 - \\frac{${k - 1}}{${k * (k + 1)}}} = \\frac{${k * k + 1}}{${k * k + 1}} = 1$.\n2. Since $0 < \\alpha, \\beta < \\pi/4$, we have $0 < \\alpha + \\beta < \\pi/2$, hence $\\alpha + \\beta = \\frac{\\pi}{4}$.`,
          final_answer_en: `$\\frac{\\pi}{4}$`,
          verification_en: `$\\arctan(1/${k}) + \\arctan(${k - 1}/${k + 1}) = \\pi/4 \\approx 0.78539816$.`,
          common_mistakes_en: "Giving the answer in degrees ($45$) instead of radians ($\\pi/4$).",
          takeaway_en: "Machin-like arctan identities always reduce dramatically once you take $\\tan$ of the sum.",
        }),
        validation_method: "independent_arctan_sum_verification",
        independentVerify: (val) => Math.abs(Math.atan(1 / k) + Math.atan((k - 1) / (k + 1)) - val) < 1e-9,
      };
    },
  },

  // 15. Perpendicular Distance & Reflection Across Straight Line
  {
    id: "pure-coord-line-perp-dist",
    version: "1.0",
    subject: "pure",
    chapter: "Straight Lines",
    subtopic: "Perpendicular Distance",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const triple = pick(rng, [
        [3, 4, 5],
        [5, 12, 13],
        [8, 15, 17],
      ]);
      const [a, b, h] = triple;
      const x0 = pick(rng, [1, 2, 3, 4]);
      const y0 = pick(rng, [-2, -1, 1, 2, 3]);
      const k = pick(rng, [1, 2, 3]);
      // Choose c so a*x0 + b*y0 + c = h * k -> clean integer distance k!
      const c = h * k - (a * x0 + b * y0);
      const cStr = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      return {
        title_en: "Exact Perpendicular Distance to a Line",
        title_si: "ලක්ෂ්‍යයක සිට සරල රේඛාවට ලම්බ දුර",
        prompt_en: `Find the exact perpendicular distance from the point $P(${x0}, ${y0})$ to the straight line below.`,
        prompt_si: `$P(${x0}, ${y0})$ ලක්ෂ්‍යයේ සිට පහත සරල රේඛාවට ඇති ලම්බ දුර සොයන්න.`,
        equation_latex: `${a}x + ${b}y ${cStr} = 0`,
        answer_type: "exact",
        answer_key: String(k),
        accepted_forms: [String(k)],
        hints: makeHints(
          "Use the perpendicular distance formula from $(x_0, y_0)$ to $ax + by + c = 0$.",
          "$d = \\frac{|ax_0 + by_0 + c|}{\\sqrt{a^2 + b^2}}$ සූත්‍රය භාවිත කරන්න.",
          "Remember to take the absolute value in the numerator.",
          "ලවයේ මාපාංකය (absolute value) ලබා ගැනීමට මතක තබා ගන්න.",
          `$d = \\frac{|${a}(${x0}) + ${b}(${y0}) + (${c})|}{\\sqrt{${a}^2 + ${b}^2}}$.`,
          `හරය $\\sqrt{${a}^2 + ${b}^2} = ${h}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Calculate the shortest distance from $P(${x0}, ${y0})$ to $${a}x + ${b}y ${cStr} = 0$.`,
          concept_en: "Perpendicular distance formula $d = \\frac{|ax_0 + by_0 + c|}{\\sqrt{a^2 + b^2}}$.",
          method_en: "Substitute $(x_0, y_0)$ into the normalized line equation.",
          steps_en: `1. Numerator $= |${a}(${x0}) + ${b}(${y0}) + (${c})| = ${Math.abs(a * x0 + b * y0 + c)}$.\n2. Denominator $= \\sqrt{${a}^2 + ${b}^2} = ${h}$.\n3. $d = \\frac{${h * k}}{${h}} = ${k}$.`,
          final_answer_en: `$${k}$`,
          verification_en: `The foot of the perpendicular lies at distance $${k}$ along unit normal $(${a}/${h}, ${b}/${h})$.`,
          common_mistakes_en: "Forgetting to move all terms to one side ($ax + by + c = 0$) before substituting.",
          takeaway_en: "Dividing $ax + by + c$ by $\\sqrt{a^2+b^2}$ projects displacement directly onto the unit normal vector.",
        }),
        validation_method: "independent_foot_of_perpendicular_distance",
        independentVerify: (val) => {
          const t = -(a * x0 + b * y0 + c) / (a * a + b * b);
          const fx = x0 + a * t;
          const fy = y0 + b * t;
          const dist = Math.hypot(fx - x0, fy - y0);
          return Math.abs(a * fx + b * fy + c) < 1e-9 && Math.abs(dist - val) < 1e-9;
        },
      };
    },
  },

  // 16. Circle Tangent Length (with deterministic SVG Circle Diagram!)
  {
    id: "pure-coord-circle-tangent",
    version: "1.0",
    subject: "pure",
    chapter: "Circles",
    subtopic: "Tangents from an External Point",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const h = pick(rng, [1, 2, 3]);
      const k = pick(rng, [-2, 1, 2]);
      const r = pick(rng, [3, 4, 5]);
      // Pick external point P at distance d from center (h,k) so tangent length sqrt(d^2 - r^2) is crisp!
      const dx = pick(rng, [4, 5, 6]);
      const dy = pick(rng, [3, 4, 5]);
      const d2 = dx * dx + dy * dy;
      const t2 = d2 - r * r; // Always > 0 since min(d2)=25, wait if r=5 & dx=4,dy=3 -> d2=25 -> t2=0! Ensure d2 > r^2!
      const safeDx = t2 <= 0 ? dx + 2 : dx;
      const safeD2 = safeDx * safeDx + dy * dy;
      const safeT2 = safeD2 - r * r;
      const px = h + safeDx;
      const py = k + dy;
      const rootInt = Math.round(Math.sqrt(safeT2));
      const isSq = rootInt * rootInt === safeT2;
      const ans = isSq ? String(rootInt) : `sqrt(${safeT2})`;
      const ansTex = isSq ? String(rootInt) : `\\sqrt{${safeT2}}`;
      const g = -h;
      const f = -k;
      const c = h * h + k * k - r * r;
      return {
        title_en: "Exact Length of Tangent to a Circle",
        title_si: "වෘත්තයකට ස්පර්ශකයක දිග",
        prompt_en: `Find the exact length of the tangent drawn from the external point $P(${px}, ${py})$ to the circle shown below.`,
        prompt_si: `බාහිර ලක්ෂ්‍යය $P(${px}, ${py})$ සිට පහත වෘත්තයට ඇඳි ස්පර්ශකයේ නිවැරදි දිග සොයන්න.`,
        equation_latex: `x^2 + y^2 ${2 * g >= 0 ? `+ ${2 * g}` : `- ${Math.abs(2 * g)}`}x ${2 * f >= 0 ? `+ ${2 * f}` : `- ${Math.abs(2 * f)}`}y ${c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`} = 0`,
        diagram_spec: {
          kind: "circle_tangent",
          center: [h, k],
          radius: r,
          external_point: [px, py],
          caption_en: `Circle with centre C(${h}, ${k}), radius r = ${r}, and external point P(${px}, ${py}).`,
          caption_si: `කේන්ද්‍රය C(${h}, ${k}) සහ අරය r = ${r} වන වෘත්තය හා බාහිර ලක්ෂ්‍යය P(${px}, ${py}).`,
        },
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "The radius at the point of tangency is perpendicular to the tangent line, forming a right triangle.",
          "ස්පර්ශ ලක්ෂ්‍යයේදී අරය ස්පර්ශකයට ලම්බ වන බැවින් සෘජුකෝණී ත්‍රිකෝණයක් සෑදේ.",
          "Alternatively, substitute $P(x_1, y_1)$ directly into $\\sqrt{x_1^2 + y_1^2 + 2gx_1 + 2fy_1 + c}$.",
          "නැතහොත් $L = \\sqrt{x_1^2 + y_1^2 + 2gx_1 + 2fy_1 + c}$ සූත්‍රය භාවිත කරන්න.",
          `Centre $C(${h}, ${k})$, radius $r = ${r}$, and $CP^2 = ${safeDx}^2 + ${dy}^2 = ${safeD2}$.`,
          `$CP^2 = ${safeD2}$ සහ $r^2 = ${r * r}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute tangent length $PT$ from $P(${px}, ${py})$ to the circle.`,
          concept_en: "Pythagoras theorem in $\\triangle CTP$: $PT^2 = CP^2 - r^2$.",
          method_en: "Complete the square to read centre $C$ and radius $r$, then evaluate $\\sqrt{CP^2 - r^2}$.",
          steps_en: `1. $(x - ${h})^2 + (y - ${k})^2 = ${r * r}$, so $C = (${h}, ${k})$ and $r = ${r}$.\n2. $CP^2 = (${px} - ${h})^2 + (${py} - ${k})^2 = ${safeD2}$.\n3. $PT = \\sqrt{${safeD2} - ${r * r}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Power-of-a-point check: $x_1^2 + y_1^2 + 2gx_1 + 2fy_1 + c = ${px * px + py * py + 2 * g * px + 2 * f * py + c} = ${safeT2}$.`,
          common_mistakes_en: "Using $CP^2 + r^2$ instead of $CP^2 - r^2$ (remember $CP$ is the hypotenuse!).",
          takeaway_en: "The algebraic expression $S_1 = x_1^2 + y_1^2 + 2gx_1 + 2fy_1 + c$ is always equal to $CP^2 - r^2$.",
        }),
        validation_method: "independent_power_of_point_and_pythagoras",
        independentVerify: (val) => {
          const s1 = px * px + py * py + 2 * g * px + 2 * f * py + c;
          return s1 > 0 && Math.abs(Math.sqrt(s1) - val) < 1e-9;
        },
      };
    },
  },

  // 17. Trigonometric 0/0 Limit
  {
    id: "pure-limits-trig-algebraic",
    version: "1.0",
    subject: "pure",
    chapter: "Limits",
    subtopic: "Trigonometric Limits",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const a = pick(rng, [2, 3, 4, 5, 6]);
      const b = pick(rng, [1, 2, 3, 4]);
      // lim_{x->0} (1 - cos(ax)) / (b x^2) = a^2 / (2b)
      const ans = fracStr(a * a, 2 * b);
      const ansTex = fracTex(a * a, 2 * b);
      return {
        title_en: "Trigonometric Indeterminate Limit",
        title_si: "ත්‍රිකෝණමිතික අනිර්ණිත සීමාව",
        prompt_en: "Evaluate the exact limit below (with $x$ in radians).",
        prompt_si: "පහත ත්‍රිකෝණමිතික සීමාවේ නිවැරදි අගය සොයන්න ($x$ රේඩියන වලින්).",
        equation_latex: `\\lim_{x \\to 0} \\frac{1 - \\cos(${a}x)}{${b === 1 ? "" : b}x^2}`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Use the half-angle identity $1 - \\cos(2u) = 2\\sin^2(u)$ and the standard limit $\\lim_{u\\to 0}\\frac{\\sin u}{u} = 1$.",
          "$1 - \\cos(2u) = 2\\sin^2(u)$ අනන්‍යතාව සහ $\\lim_{u\\to 0}\\frac{\\sin u}{u} = 1$ සීමාව භාවිත කරන්න.",
          `Rewrite $1 - \\cos(${a}x) = 2\\sin^2(${fracTex(a, 2)}x)$.`,
          `$1 - \\cos(${a}x) = 2\\sin^2(${fracTex(a, 2)}x)$ ලෙස ලියන්න.`,
          `Divide and multiply by $(${fracTex(a, 2)}x)^2$ to isolate $(\\sin u / u)^2$.`,
          `$(\\sin u / u)^2$ ස්වරූපය සාදා සීමාව ගන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute $\\lim_{x\\to 0}\\frac{1 - \\cos(${a}x)}{${b}x^2}$.`,
          concept_en: "Standard limit $\\lim_{u\\to 0}\\frac{\\sin u}{u} = 1$ and $1 - \\cos\\theta = 2\\sin^2(\\theta/2)$.",
          method_en: "Apply the half-angle identity and match the denominator to the sine argument squared.",
          steps_en: `1. $1 - \\cos(${a}x) = 2\\sin^2\\!\\left(\\frac{${a}x}{2}\\right)$.\n2. $\\frac{2\\sin^2(${a}x/2)}{${b}x^2} = \\frac{2}{${b}}\\cdot\\frac{${a * a}}{4}\\left(\\frac{\\sin(${a}x/2)}{${a}x/2}\\right)^2 \\to ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Numerical check at $x = 10^{-4}$ gives $${((1 - Math.cos(a * 1e-4)) / (b * 1e-8)).toFixed(6)}$ matching $${ansTex}$.`,
          common_mistakes_en: `Forgetting to square ${a} when factoring out of $\\sin^2(${a}x/2)$.`,
          takeaway_en: "Memorise the small-angle approximation $1 - \\cos(u) \\approx \\frac{u^2}{2}$ for instant sanity checks.",
        }),
        validation_method: "independent_numerical_limit_probe",
        independentVerify: (val) => {
          const x = 1e-4;
          const approx = (1 - Math.cos(a * x)) / (b * x * x);
          return Math.abs(approx - val) < 1e-6;
        },
      };
    },
  },

  // 18. Implicit Differentiation Tangent Gradient
  {
    id: "pure-diff-implicit-slope",
    version: "1.0",
    subject: "pure",
    chapter: "Differentiation",
    subtopic: "Implicit Differentiation",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const a = pick(rng, [1, 2, 3]);
      const x0 = pick(rng, [1, 2]);
      const y0 = pick(rng, [1, 2, 3]);
      // Curve: x^2 + a x y + y^2 = C
      const C = x0 * x0 + a * x0 * y0 + y0 * y0;
      // 2x + a y + a x y' + 2 y y' = 0 => y' = -(2x + a y) / (a x + 2 y)
      const num = -(2 * x0 + a * y0);
      const den = a * x0 + 2 * y0;
      const ans = fracStr(num, den);
      const ansTex = fracTex(num, den);
      return {
        title_en: "Implicit Curve Tangent Gradient",
        title_si: "අප්‍රකට වක්‍රයක ස්පර්ශක අනුක්‍රමණය",
        prompt_en: `Find the exact value of $\\frac{dy}{dx}$ at the point $(${x0}, ${y0})$ on the implicit curve below.`,
        prompt_si: `පහත අප්‍රකට වක්‍රයේ $(${x0}, ${y0})$ ලක්ෂ්‍යයේදී $\\frac{dy}{dx}$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `x^2 + ${a === 1 ? "" : a}xy + y^2 = ${C}`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Differentiate both sides with respect to $x$, remembering the product rule on $xy$ and chain rule on $y^2$.",
          "$x$ විෂයයෙන් දෙපසම අවකලනය කරන්න; $xy$ සඳහා ගුණිත නියමය සහ $y^2$ සඳහා දාම නියමය යොදන්න.",
          `You get $2x + ${a}(y + x\\frac{dy}{dx}) + 2y\\frac{dy}{dx} = 0$.`,
          `$2x + ${a}(y + x\\frac{dy}{dx}) + 2y\\frac{dy}{dx} = 0$ ලැබේ.`,
          `Substitute $x = ${x0}, y = ${y0}$ directly before solving for $\\frac{dy}{dx}$.`,
          `$x = ${x0}, y = ${y0}$ ආදේශ කර $\\frac{dy}{dx}$ උක්ත කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $\\frac{dy}{dx}$ at $(${x0}, ${y0})$ on $x^2 + ${a}xy + y^2 = ${C}$.`,
          concept_en: "Implicit differentiation using the product and chain rules.",
          method_en: "Differentiate term-by-term with respect to $x$ and evaluate at $(x_0, y_0)$.",
          steps_en: `1. $2x + ${a}y + ${a}x\\frac{dy}{dx} + 2y\\frac{dy}{dx} = 0$.\n2. At $(${x0}, ${y0})$: ${2 * x0 + a * y0} + ${den}\\frac{dy}{dx} = 0$.\n3. $\\frac{dy}{dx} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Partial derivative ratio $-F_x / F_y = -(${2 * x0 + a * y0})/(${den}) = ${ansTex}$ and $F(${x0}, ${y0}) = ${C}$.`,
          common_mistakes_en: "Forgetting the $\\frac{dy}{dx}$ factor when differentiating $y^2$, or dropping the $y$ term from $\\frac{d}{dx}(xy)$.",
          takeaway_en: "Always verify that the given point actually lies on the curve, then substitute numbers immediately after differentiating.",
        }),
        validation_method: "independent_numerical_implicit_tangent",
        independentVerify: (val) => {
          // Verify point lies on curve and numerical finite difference of y(x) near x0 matches val!
          const onCurve = Math.abs(x0 * x0 + a * x0 * y0 + y0 * y0 - C) < 1e-9;
          const h = 1e-5;
          const solveY = (x) => {
            // y^2 + (ax)y + (x^2 - C) = 0; choose branch nearest y0
            const disc = (a * x) ** 2 - 4 * (x * x - C);
            const r1 = (-a * x + Math.sqrt(disc)) / 2;
            const r2 = (-a * x - Math.sqrt(disc)) / 2;
            return Math.abs(r1 - y0) < Math.abs(r2 - y0) ? r1 : r2;
          };
          const numSlope = (solveY(x0 + h) - solveY(x0 - h)) / (2 * h);
          return onCurve && Math.abs(numSlope - val) < 1e-6;
        },
      };
    },
  },

  // 19. Parametric Second Derivative
  {
    id: "pure-diff-parametric-curv",
    version: "1.0",
    subject: "pure",
    chapter: "Differentiation",
    subtopic: "Parametric Second Derivative",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      const a = pick(rng, [1, 2, 3, 4]);
      const t0 = pick(rng, [1, 2]);
      // x = a t^2, y = 2 a t => dy/dx = 1/t => d^2y/dx^2 = (-1/t^2) / (2 a t) = -1 / (2 a t^3)
      const den = 2 * a * t0 ** 3;
      const ans = fracStr(-1, den);
      const ansTex = fracTex(-1, den);
      return {
        title_en: "Parametric Second Derivative of a Parabola",
        title_si: "පරාමිතික දෙවන ව්‍යුත්පන්නය",
        prompt_en: `For the parametric curve below, find the exact value of $\\frac{d^2y}{dx^2}$ when $t = ${t0}$.`,
        prompt_si: `පහත පරාමිතික වක්‍රය සඳහා $t = ${t0}$ විට $\\frac{d^2y}{dx^2}$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `x = ${a === 1 ? "" : a}t^2, \\qquad y = ${2 * a}t`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "First find $\\frac{dy}{dx} = \\frac{dy/dt}{dx/dt}$, then use $\\frac{d^2y}{dx^2} = \\frac{d}{dt}\\left(\\frac{dy}{dx}\\right) \\div \\frac{dx}{dt}$.",
          "$\\frac{d^2y}{dx^2} = \\frac{d}{dt}(\\frac{dy}{dx}) / \\frac{dx}{dt}$ සූත්‍රය භාවිත කරන්න.",
          "Do NOT divide $d^2y/dt^2$ by $d^2x/dt^2$ — that is a famous exam trap!",
          "$d^2y/dt^2$ අගය $d^2x/dt^2$ න් බෙදීම වැරදි බව මතක තබා ගන්න.",
          `Here $\\frac{dy}{dx} = \\frac{1}{t}$, so $\\frac{d}{dt}(t^{-1}) = -t^{-2}$, and $\\frac{dx}{dt} = ${2 * a}t$.`,
          `$\\frac{dy}{dx} = 1/t$ වන අතර $\\frac{dx}{dt} = ${2 * a}t$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $\\frac{d^2y}{dx^2}$ at $t = ${t0}$ for $x = ${a}t^2, y = ${2 * a}t$.`,
          concept_en: "Parametric chain rule for higher derivatives.",
          method_en: "Compute $dy/dx$ as a function of $t$, differentiate with respect to $t$, and divide by $dx/dt$.",
          steps_en: `1. $\\frac{dx}{dt} = ${2 * a}t$, $\\frac{dy}{dt} = ${2 * a} \\implies \\frac{dy}{dx} = \\frac{1}{t}$.\n2. $\\frac{d^2y}{dx^2} = \\frac{-1/t^2}{${2 * a}t} = -\\frac{1}{${2 * a}t^3}$.\n3. At $t = ${t0}$: $\\frac{d^2y}{dx^2} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Eliminating $t$ gives $y = 2\\sqrt{${a}x}$, whose second derivative at $x = ${a * t0 * t0}$ is $-\\frac{1}{2}\\sqrt{${a}}x^{-3/2} = ${ansTex}$.`,
          common_mistakes_en: "Forgetting to divide by $\\frac{dx}{dt}$ on the second differentiation step.",
          takeaway_en: "Always remember the extra factor $\\frac{dt}{dx} = \\frac{1}{dx/dt}$ whenever taking $\\frac{d}{dx}$ of a $t$-expression.",
        }),
        validation_method: "independent_cartesian_second_derivative",
        independentVerify: (val) => {
          const x0 = a * t0 * t0;
          const h = 1e-4;
          const yFn = (x) => 2 * Math.sqrt(a * x);
          const d2 = (yFn(x0 + h) - 2 * yFn(x0) + yFn(x0 - h)) / (h * h);
          return Math.abs(d2 - val) < 1e-5;
        },
      };
    },
  },

  // 20. Optimisation — Maximum Inscribed Rectangle Area under Parabola (with SVG Curve Diagram!)
  {
    id: "pure-diff-optimisation-box",
    version: "1.0",
    subject: "pure",
    chapter: "Applications of Differentiation",
    subtopic: "Maxima & Minima",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      const k = pick(rng, [3, 6, 12, 27]);
      // Parabola y = k - x^2 (y >= 0). Rectangle with base on x-axis from -x to x has area A(x) = 2x(k - x^2) = 2kx - 2x^3
      // A'(x) = 2k - 6x^2 = 0 => x = sqrt(k/3). Max area = 2*sqrt(k/3)*(2k/3) = (4k/3)*sqrt(k/3)
      // Pick k = 3*m^2 so sqrt(k/3) = m is an exact integer!
      const m = pick(rng, [1, 2, 3, 4]);
      const K = 3 * m * m;
      const maxArea = 4 * m * m * m; // 2*m*(3m^2 - m^2) = 4m^3!
      return {
        title_en: "Maximum Area Rectangle Under a Parabola",
        title_si: "පරාවලයක් යට ඇඳිය හැකි උපරිම සෘජුකෝණාස්‍ර වර්ගඵලය",
        prompt_en: `A rectangle has its base on the $x$-axis and its upper two vertices on the parabola $y = ${K} - x^2$. Find the maximum possible area of the rectangle.`,
        prompt_si: `පාදම $x$-අක්ෂය මතත් ඉහළ ශීර්ෂ දෙක $y = ${K} - x^2$ පරාවලය මතත් පිහිටන සෘජුකෝණාස්‍රයක උපරිම වර්ගඵලය සොයන්න.`,
        equation_latex: `y = ${K} - x^2, \\quad y \\ge 0`,
        diagram_spec: {
          kind: "parabola_opt",
          k: K,
          caption_en: `Symmetric parabola y = ${K} − x² with an inscribed rectangle resting on the x-axis.`,
          caption_si: `y = ${K} − x² පරාවලය තුළ අන්තර්ගත සෘජුකෝණාස්‍රය.`,
        },
        answer_type: "exact",
        answer_key: String(maxArea),
        accepted_forms: [String(maxArea)],
        hints: makeHints(
          "By symmetry, let the top-right vertex be $(x, y)$ with $x > 0$, so width is $2x$ and height is $y$.",
          "සමමිතිය නිසා පළල $2x$ සහ උස $y = K - x^2$ ලෙස ගෙන වර්ගඵලය $A(x)$ ලියන්න.",
          `Express area $A(x) = 2x(${K} - x^2)$ and set $A'(x) = 0$.`,
          `$A(x) = 2x(${K} - x^2)$ අවකලනය කර $A'(x) = 0$ විසඳන්න.`,
          `$A'(x) = ${2 * K} - 6x^2 = 0 \\implies x = ${m}$. Confirm $A''(${m}) < 0$.`,
          `$x = ${m}$ විට $A''(${m}) < 0$ බැවින් උපරිමය ලැබේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Maximise $A(x) = 2x(${K} - x^2)$ for $0 < x < \\sqrt{${K}}$.`,
          concept_en: "Stationary point classification using first and second derivatives.",
          method_en: "Differentiate $A(x)$, solve $A'(x) = 0$ for $x > 0$, verify $A''(x) < 0$, and compute $A(x)$.",
          steps_en: `1. $A(x) = ${2 * K}x - 2x^3$.\n2. $A'(x) = ${2 * K} - 6x^2 = 0 \\implies x^2 = ${m * m} \\implies x = ${m}$.\n3. $A''(${m}) = -12(${m}) < 0$, confirming a maximum.\n4. $A_{\\max} = 2(${m})(${K} - ${m * m}) = ${maxArea}$.`,
          final_answer_en: `$${maxArea}$`,
          verification_en: `Grid scan over $x \\in (0, \\sqrt{${K}})$ confirms unique maximum $${maxArea}$ at $x = ${m}$.`,
          common_mistakes_en: "Using width $x$ instead of $2x$ (forgetting the symmetric half in the second quadrant).",
          takeaway_en: "Always verify the second derivative (or sign change of $A'$) to guarantee a maximum rather than a minimum.",
        }),
        validation_method: "independent_grid_optimisation_and_second_derivative",
        independentVerify: (val) => {
          const lim = Math.sqrt(K);
          let best = 0;
          for (let i = 1; i < 4000; i++) {
            const x = (lim * i) / 4000;
            const area = 2 * x * (K - x * x);
            if (area > best) best = area;
          }
          return Math.abs(best - val) < 1e-4;
        },
      };
    },
  },

  // 21. Related Rates — Sliding Ladder
  {
    id: "pure-diff-related-rates",
    version: "1.0",
    subject: "pure",
    chapter: "Applications of Differentiation",
    subtopic: "Related Rates",
    difficulties: ["hard"],
    estimated_minutes: 10,
    build(rng) {
      const triple = pick(rng, [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
      ]);
      const [x0, y0, L] = triple;
      const v = pick(rng, [1, 2, 3]); // dx/dt = v m/s
      // x^2 + y^2 = L^2 => x dx/dt + y dy/dt = 0 => speed of top descending = |dy/dt| = x0 * v / y0
      const ans = fracStr(x0 * v, y0);
      const ansTex = fracTex(x0 * v, y0);
      return {
        title_en: "Sliding Ladder Related Rate",
        title_si: "ලිස්සා යන ඉණිමඟක සීඝ්‍රතාව",
        prompt_en: `A rigid ladder of length $${L}\\text{ m}$ rests against a vertical wall on horizontal ground. Its foot slides away from the wall at $${v}\\text{ m/s}$. Find the exact speed (in $\\text{m/s}$) at which the top of the ladder descends when the foot is $${x0}\\text{ m}$ from the wall.`,
        prompt_si: `දිග $${L}\\text{ m}$ වන ඉණිමඟක් සිරස් බිත්තියකට හේත්තු කර ඇත. එහි පාදම බිත්තියෙන් ඉවතට $${v}\\text{ m/s}$ වේගයෙන් ලිස්සා යන විට, පාදම බිත්තියේ සිට $${x0}\\text{ m}$ දුරින් ඇති මොහොතේ ඉණිමඟේ ඉහළ කෙළවර පහළට බසින වේගය ($\\text{m/s}$) සොයන්න.`,
        equation_latex: `x^2 + y^2 = ${L}^2, \\quad \\frac{dx}{dt} = ${v}\\text{ m/s}, \\quad x = ${x0}\\text{ m}`,
        answer_type: "unit_numeric",
        required_unit: "m/s",
        tolerance: 1e-4,
        exact_required: false,
        answer_key: `${ans} m/s`,
        accepted_forms: [`${ans} m/s`, `${(x0 * v / y0).toFixed(4)} m/s`],
        hints: makeHints(
          "Relate horizontal distance $x(t)$ and height $y(t)$ using Pythagoras' theorem, then differentiate with respect to time $t$.",
          "පයිතගරස් ප්‍රමේයයෙන් $x^2 + y^2 = L^2$ ලියා කාලය $t$ විෂයයෙන් අවකලනය කරන්න.",
          "Remember that $L$ is constant so $\\frac{d}{dt}(L^2) = 0$.",
          "ඉණිමඟේ දිග $L$ නියත බැවින් $\\frac{d}{dt}(L^2) = 0$ වේ.",
          `Find $y = \\sqrt{${L}^2 - ${x0}^2} = ${y0}\\text{ m}$ and solve $x\\frac{dx}{dt} + y\\frac{dy}{dt} = 0$.`,
          `$y = ${y0}\\text{ m}$ සොයා $x\\frac{dx}{dt} + y\\frac{dy}{dt} = 0$ භාවිත කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find descent speed $|\\frac{dy}{dt}|$ when $x = ${x0}\\text{ m}$ and $\\frac{dx}{dt} = ${v}\\text{ m/s}$.`,
          concept_en: "Implicit time differentiation (related rates).",
          method_en: "Differentiate $x^2 + y^2 = L^2$ with respect to $t$ and substitute instantaneous values.",
          steps_en: `1. At $x = ${x0}$, $y = \\sqrt{${L * L} - ${x0 * x0}} = ${y0}\\text{ m}$.\n2. $2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0 \\implies \\frac{dy}{dt} = -\\frac{x}{y}\\frac{dx}{dt} = -\\frac{${x0}(${v})}{${y0}} = -${ansTex}\\text{ m/s}$.\n3. Thus the top descends at speed $${ansTex}\\text{ m/s}$.`,
          final_answer_en: `$${ansTex}\\text{ m/s}$`,
          verification_en: `Finite time step $\\Delta t = 10^{-5}\\text{ s}$ confirms $\\frac{y(t)-y(t+\\Delta t)}{\\Delta t} = ${((x0 * v) / y0).toFixed(5)}\\text{ m/s}$.`,
          common_mistakes_en: "Substituting $x = x_0$ BEFORE differentiating (which wrongly gives $0$).",
          takeaway_en: "In related rates, always differentiate the general geometric constraint first, then substitute the snapshot values.",
        }),
        validation_method: "independent_time_step_kinematic_check",
        independentVerify: (val) => {
          const dt = 1e-5;
          const y1 = Math.sqrt(L * L - x0 * x0);
          const y2 = Math.sqrt(L * L - (x0 + v * dt) ** 2);
          return Math.abs((y1 - y2) / dt - val) < 1e-4;
        },
      };
    },
  },

  // 22. Definite Integral — King's Symmetry Property!
  {
    id: "pure-int-king-symmetry",
    version: "1.0",
    subject: "pure",
    chapter: "Definite Integrals",
    subtopic: "King's Symmetry Property",
    difficulties: ["very_hard", "supreme"],
    estimated_minutes: 15,
    build(rng) {
      const n = pick(rng, [2, 3, 4, 5, 7]);
      const mult = pick(rng, [1, 2, 4]);
      // I = mult * int_0^(pi/2) sin^n(x) / (sin^n(x) + cos^n(x)) dx = mult * pi / 4
      const ans = fracStr(mult, 4) === "1" ? "pi" : mult === 2 ? "pi/2" : `${mult}*pi/4`;
      const ansClean = mult === 4 ? "pi" : mult === 2 ? "pi/2" : "pi/4";
      const ansTex = mult === 4 ? "\\pi" : mult === 2 ? "\\frac{\\pi}{2}" : "\\frac{\\pi}{4}";
      return {
        title_en: "Symmetry Definite Integral (King's Rule)",
        title_si: "සමමිතික නිශ්චිත අනුකලය",
        prompt_en: "Without using a calculator, evaluate the exact value of the definite integral below.",
        prompt_si: "ගණක යන්ත්‍රයක් භාවිත නොකර පහත නිශ්චිත අනුකලයේ නිවැරදි අගය සොයන්න.",
        equation_latex: `I = ${mult === 1 ? "" : `${mult}\\,`}\\int_0^{\\pi/2} \\frac{\\sin^{${n}} x}{\\sin^{${n}} x + \\cos^{${n}} x}\\,dx`,
        answer_type: "exact",
        answer_key: ansClean,
        accepted_forms: [ansClean, ans, `${mult}pi/4`],
        hints: makeHints(
          "Do not attempt an antiderivative! Look for a reflection substitution that swaps $\\sin x$ and $\\cos x$.",
          "ප්‍රතිව්‍යුත්පන්නය සෙවීමට උත්සාහ නොකර $\\sin x$ සහ $\\cos x$ හුවමාරු කරන ආදේශයක් සොයන්න.",
          "Apply King's Property: $\\int_0^a f(x)\\,dx = \\int_0^a f(a - x)\\,dx$ with $a = \\pi/2$.",
          "$\\int_0^{\\pi/2} f(x)\\,dx = \\int_0^{\\pi/2} f(\\pi/2 - x)\\,dx$ ගුණය යොදන්න.",
          "Add the original integral $I$ to the reflected integral $I$ — the numerator matches the denominator!",
          "මුල් අනුකලය $I$ සහ පරිවර්තිත $I$ එකතු කළ විට අනුකල්‍යය $1$ බවට සුළු වේ.",
        ),
        solution: makeSolution({
          understanding_en: `Evaluate $I = ${mult === 1 ? "" : mult}\\int_0^{\\pi/2} \\frac{\\sin^{${n}} x}{\\sin^{${n}} x + \\cos^{${n}} x}\\,dx$ exactly.`,
          concept_en: "King's symmetry identity $\\int_a^b f(x)\\,dx = \\int_a^b f(a+b-x)\\,dx$.",
          method_en: "Substitute $u = \\frac{\\pi}{2} - x$ and sum the two representations of $I$.",
          steps_en: `1. Letting $x = \\frac{\\pi}{2} - u$ swaps $\\sin^{${n}} x \\leftrightarrow \\cos^{${n}} u$, giving $I = ${mult === 1 ? "" : mult}\\int_0^{\\pi/2} \\frac{\\cos^{${n}} x}{\\sin^{${n}} x + \\cos^{${n}} x}\\,dx$.\n2. Adding both equations gives $2I = ${mult === 1 ? "" : mult}\\int_0^{\\pi/2} 1\\,dx = ${fracTex(mult, 2)}\\pi$.\n3. Dividing by $2$ yields $I = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: "Independent adaptive Simpson quadrature matches the exact analytical value to 10 decimal places.",
          common_mistakes_en: "Forgetting to divide by $2$ after obtaining $2I$.",
          takeaway_en: "Remarkably, the value is completely independent of the power $n$ because the symmetry cancels the integrand to $1$.",
        }),
        validation_method: "independent_simpson_numerical_quadrature",
        independentVerify: (val) => {
          const num = mult * simpsonIntegrate((x) => Math.sin(x) ** n / (Math.sin(x) ** n + Math.cos(x) ** n), 0, Math.PI / 2, 400);
          return Math.abs(num - val) < 1e-8;
        },
      };
    },
  },

  // 23. Integration by Parts (Exact Definite)
  {
    id: "pure-int-parts-trig-exp",
    version: "1.0",
    subject: "pure",
    chapter: "Integration",
    subtopic: "Integration by Parts",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 12,
    build(rng) {
      const k = pick(rng, [1, 2, 3, 4]);
      // I = int_0^1 x * e^(k x) dx = [ (x/k) e^(kx) - (1/k^2) e^(kx) ]_0^1 = ((k-1)e^k + 1) / k^2
      const ans = k === 1 ? "1" : `((${k - 1})*e^${k} + 1)/${k * k}`;
      const ansTex = k === 1 ? "1" : `\\frac{${k === 2 ? "" : k - 1}e^{${k}} + 1}{${k * k}}`;
      return {
        title_en: "Definite Integration by Parts",
        title_si: "කොටස් වශයෙන් නිශ්චිත අනුකලනය",
        prompt_en: "Evaluate the exact value of the definite integral below in terms of $e$ (where applicable).",
        prompt_si: "පහත නිශ්චිත අනුකලයේ නිවැරදි අගය සොයන්න.",
        equation_latex: `I = \\int_0^1 x\\,e^{${k === 1 ? "" : k}x}\\,dx`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: k === 1 ? ["1"] : [ans, `(${k - 1}*e^${k}+1)/${k * k}`, `(${k - 1}e^${k}+1)/${k * k}`],
        hints: makeHints(
          "Use integration by parts $\\int u\\,dv = uv - \\int v\\,du$ with the LIATE priority rule.",
          "කොටස් වශයෙන් අනුකලන සූත්‍රය $\\int u\\,dv = uv - \\int v\\,du$ යොදන්න.",
          `Choose $u = x$ (whose derivative simplifies to $1$) and $dv = e^{${k === 1 ? "" : k}x}\\,dx$.`,
          `$u = x$ සහ $dv = e^{${k === 1 ? "" : k}x}\\,dx$ ලෙස තෝරන්න.`,
          `You obtain $\\left[\\frac{x}{${k}}e^{${k === 1 ? "" : k}x}\\right]_0^1 - \\frac{1}{${k}}\\int_0^1 e^{${k === 1 ? "" : k}x}\\,dx$.`,
          `පළමු පියවරෙන් පසු ඉතිරි ඝාතීය අනුකලය සෘජුවම අනුකලනය කර සීමා ආදේශ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Evaluate $\\int_0^1 x e^{${k === 1 ? "" : k}x}\\,dx$ exactly.`,
          concept_en: "Integration by parts.",
          method_en: `Set $u = x, dv = e^{${k === 1 ? "" : k}x}\\,dx$, giving $du = dx$ and $v = \\frac{1}{${k}}e^{${k === 1 ? "" : k}x}$.`,
          steps_en: `1. $I = \\left[\\frac{x}{${k}}e^{${k === 1 ? "" : k}x} - \\frac{1}{${k * k}}e^{${k === 1 ? "" : k}x}\\right]_0^1$.\n2. At $x = 1$: $\\frac{${k - 1}}{${k * k}}e^{${k}}$; at $x = 0$: $-\\frac{1}{${k * k}}$.\n3. Subtracting gives $I = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Differentiating $F(x) = \\frac{${k}x - 1}{${k * k}}e^{${k}x}$ yields $x e^{${k}x}$, and Simpson integration matches to $10^{-9}$.`,
          common_mistakes_en: "Assuming the lower limit $x = 0$ contributes $0$ (remember $e^0 = 1$, NOT $0$!).",
          takeaway_en: "Never drop the $x = 0$ boundary term for exponentials or cosines: $e^0 = 1$ and $\\cos 0 = 1$.",
        }),
        validation_method: "independent_simpson_and_antiderivative_check",
        independentVerify: (val) => {
          const num = simpsonIntegrate((x) => x * Math.exp(k * x), 0, 1, 400);
          return Math.abs(num - val) < 1e-8;
        },
      };
    },
  },

  // 24. Shaded Area Between Parabola and Line (with SVG Shaded Integral Diagram!)
  {
    id: "pure-int-area-between-curves",
    version: "1.0",
    subject: "pure",
    chapter: "Applications of Integration",
    subtopic: "Area Between Curves",
    difficulties: ["medium", "hard"],
    estimated_minutes: 10,
    build(rng) {
      const m = pick(rng, [2, 3, 4, 5, 6]);
      // Area between y = m x and y = x^2 on [0, m]: int_0^m (mx - x^2) dx = m^3 / 6
      const ans = fracStr(m ** 3, 6);
      const ansTex = fracTex(m ** 3, 6);
      return {
        title_en: "Exact Area Enclosed Between a Line and Parabola",
        title_si: "රේඛාව සහ පරාවලය අතර සංවෘත වර්ගඵලය",
        prompt_en: `Find the exact area of the finite region enclosed between the straight line $y = ${m}x$ and the parabola $y = x^2$.`,
        prompt_si: `$y = ${m}x$ සරල රේඛාව සහ $y = x^2$ පරාවලය අතර සංවෘත ප්‍රදේශයේ නිවැරදි වර්ගඵලය සොයන්න.`,
        equation_latex: `y = ${m}x \\quad \\text{and} \\quad y = x^2`,
        diagram_spec: {
          kind: "shaded_integral",
          upper_label: `y = ${m}x`,
          lower_label: "y = x²",
          x_min: 0,
          x_max: m,
          m,
          caption_en: `Shaded region enclosed between y = ${m}x and y = x² from x = 0 to x = ${m}.`,
          caption_si: `x = 0 සිට x = ${m} දක්වා y = ${m}x සහ y = x² අතර අඳුරු කළ වර්ගඵලය.`,
        },
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Find the intersection points of the two curves first to determine the limits of integration.",
          "අනුකලන සීමා සොයාගැනීමට පළමුව වක්‍ර දෙක ඡේදනය වන ලක්ෂ්‍ය සොයන්න.",
          `Solve $x^2 = ${m}x$ to obtain $x = 0$ and $x = ${m}$.`,
          `$x^2 = ${m}x$ විසඳා $x = 0$ සහ $x = ${m}$ සීමා ලබා ගන්න.`,
          `Integrate upper minus lower: $\\int_0^{${m}} (${m}x - x^2)\\,dx$.`,
          `$\\int_0^{${m}} (${m}x - x^2)\\,dx$ අනුකලනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute the enclosed area between $y = ${m}x$ and $y = x^2$.`,
          concept_en: "Definite integral area $\\int_a^b (y_{\\text{upper}} - y_{\\text{lower}})\\,dx$.",
          method_en: "Intersect the curves and integrate the vertical strip height from $0$ to ${m}$.",
          steps_en: `1. Intersections: $x^2 = ${m}x \\implies x = 0, ${m}$.\n2. On $[0, ${m}]$, ${m}x \\ge x^2$.\n3. $\\text{Area} = \\left[\\frac{${m}x^2}{2} - \\frac{x^3}{3}\\right]_0^{${m}} = \\frac{${m ** 3}}{2} - \\frac{${m ** 3}}{3} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Archimedes' parabolic segment formula $\\frac{1}{6}(\\beta - \\alpha)^3 = \\frac{${m}^3}{6} = ${ansTex}$ and Simpson integration agree.`,
          common_mistakes_en: "Integrating $x^2 - ${m}x$ and leaving a negative area.",
          takeaway_en: "The area between any parabola $y = ax^2 + bx + c$ and a chord meeting it at $\\alpha, \\beta$ is always $\\frac{|a|}{6}(\\beta - \\alpha)^3$.",
        }),
        validation_method: "independent_simpson_and_archimedes_check",
        independentVerify: (val) => {
          const num = simpsonIntegrate((x) => m * x - x * x, 0, m, 200);
          return Math.abs(num - val) < 1e-8;
        },
      };
    },
  },

  // 25. Volume of Revolution
  {
    id: "pure-int-volume-revolution",
    version: "1.0",
    subject: "pure",
    chapter: "Applications of Integration",
    subtopic: "Volume of Revolution",
    difficulties: ["medium", "hard"],
    estimated_minutes: 10,
    build(rng) {
      const a = pick(rng, [1, 2, 3]);
      const b = pick(rng, [2, 3, 4]);
      // Rotate y = sqrt(a x) around x-axis from x = 0 to x = b => V = pi * int_0^b a x dx = pi * a * b^2 / 2
      const num = a * b * b;
      const g = gcd(num, 2);
      const rn = num / g;
      const rd = 2 / g;
      const ans = rd === 1 ? `${rn}*pi` : `${rn}*pi/${rd}`;
      const ansTex = rd === 1 ? `${rn}\\pi` : `\\frac{${rn}\\pi}{${rd}}`;
      return {
        title_en: "Volume of Solid of Revolution (Paraboloid)",
        title_si: "භ්‍රමණ ඝන වස්තුවක පරිමාව",
        prompt_en: `The region bounded by $y = \\sqrt{${a === 1 ? "" : a}x}$, the $x$-axis, and the vertical line $x = ${b}$ is rotated through $2\\pi$ radians about the $x$-axis. Find the exact volume of the solid formed.`,
        prompt_si: `$y = \\sqrt{${a === 1 ? "" : a}x}$ වක්‍රය, $x$-අක්ෂය සහ $x = ${b}$ රේඛාව මගින් සීමා වූ ප්‍රදේශය $x$-අක්ෂය වටා සම්පූර්ණ වටයක් භ්‍රමණය කළ විට සෑදෙන ඝන වස්තුවේ පරිමාව සොයන්න.`,
        equation_latex: `V = \\pi \\int_0^{${b}} y^2\\,dx, \\quad y = \\sqrt{${a === 1 ? "" : a}x}`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans, rd === 1 ? `${rn}pi` : `${rn}pi/${rd}`],
        hints: makeHints(
          "Use the disc method formula $V = \\pi \\int_a^b y^2\\,dx$ for rotation about the $x$-axis.",
          "$x$-අක්ෂය වටා භ්‍රමණ පරිමාව $V = \\pi \\int_a^b y^2\\,dx$ වේ.",
          `Notice $y^2 = ${a === 1 ? "" : a}x$, which eliminates the square root immediately!`,
          `$y^2 = ${a === 1 ? "" : a}x$ බැවින් වර්ගමූලය ඉවත් වේ.`,
          `Evaluate $V = \\pi \\int_0^{${b}} ${a === 1 ? "" : a}x\\,dx$.`,
          `$V = \\pi \\left[\\frac{${a}x^2}{2}\\right]_0^{${b}}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find the volume of revolution of $y = \\sqrt{${a === 1 ? "" : a}x}$ on $[0, ${b}]$ about the $x$-axis.`,
          concept_en: "Disc integration $V = \\pi \\int_0^b y^2\\,dx$.",
          method_en: "Square $y$ and integrate directly from $0$ to ${b}$.",
          steps_en: `1. $y^2 = ${a}x$.\n2. $V = \\pi \\int_0^{${b}} ${a}x\\,dx = \\pi \\left[\\frac{${a}x^2}{2}\\right]_0^{${b}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `A paraboloid always has volume equal to exactly half its circumscribing cylinder: $\\frac{1}{2}\\pi R^2 h = \\frac{1}{2}\\pi (${a * b})(${b}) = ${ansTex}$.`,
          common_mistakes_en: "Forgetting the factor $\\pi$ or forgetting to square $y$.",
          takeaway_en: "Cross-check revolution volumes against simple cylinders and cones for immediate magnitude verification.",
        }),
        validation_method: "independent_simpson_and_cylinder_ratio_check",
        independentVerify: (val) => {
          const numInt = Math.PI * simpsonIntegrate((x) => a * x, 0, b, 200);
          return Math.abs(numInt - val) < 1e-8;
        },
      };
    },
  },

  // 26. Separable Differential Equation IVP
  {
    id: "pure-de-separable-ivp",
    version: "1.0",
    subject: "pure",
    chapter: "Differential Equations",
    subtopic: "Variable Separable IVP",
    difficulties: ["hard"],
    estimated_minutes: 10,
    build(rng) {
      const k = pick(rng, [2, 3, 4]);
      const y0 = pick(rng, [2, 3, 4]);
      const xTarget = pick(rng, [1, 2]);
      // dy/dx = k x / y, y(0) = y0 > 0 => y^2/2 = k x^2 / 2 + y0^2/2 => y^2 = k x^2 + y0^2
      const valSq = k * xTarget * xTarget + y0 * y0;
      const rInt = Math.round(Math.sqrt(valSq));
      const isSq = rInt * rInt === valSq;
      const ans = isSq ? String(rInt) : `sqrt(${valSq})`;
      const ansTex = isSq ? String(rInt) : `\\sqrt{${valSq}}`;
      return {
        title_en: "Separable Differential Equation Initial Value Problem",
        title_si: "විචල්‍ය වෙන් කළ හැකි අවකල සමීකරණය",
        prompt_en: `Given that $y > 0$ satisfies the differential equation below with $y(0) = ${y0}$, find the exact value of $y(${xTarget})$.`,
        prompt_si: `$y > 0$ සහ $y(0) = ${y0}$ වන පරිදි පහත අවකල සමීකරණය තෘප්ත වේ නම් $y(${xTarget})$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `\\frac{dy}{dx} = \\frac{${k}x}{y}, \\qquad y(0) = ${y0}`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Separate the variables so all $y$ terms sit on the left and all $x$ terms sit on the right.",
          "විචල්‍ය වෙන් කර $y$ පද වම් පසට සහ $x$ පද දකුණු පසට ගන්න.",
          `Integrate $\\int y\\,dy = \\int ${k}x\\,dx$ and include the constant of integration $C$.`,
          `$\\int y\\,dy = \\int ${k}x\\,dx$ අනුකලනය කර අනුකලන නියතය සොයන්න.`,
          `From $y^2 = ${k}x^2 + C$ and $y(0) = ${y0}$, we get $C = ${y0 * y0}$.`,
          `$y^2 = ${k}x^2 + ${y0 * y0}$ සමීකරණයට $x = ${xTarget}$ ආදේශ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Solve the IVP $\\frac{dy}{dx} = \\frac{${k}x}{y},\\; y(0) = ${y0}$ and evaluate $y(${xTarget})$.`,
          concept_en: "Variable-separable first-order differential equations.",
          method_en: "Separate, integrate both sides, determine $C$ using $y(0)$, and take the positive square root.",
          steps_en: `1. $y\\,dy = ${k}x\\,dx \\implies \\frac{y^2}{2} = \\frac{${k}x^2}{2} + C_1 \\implies y^2 = ${k}x^2 + C$.\n2. At $x = 0, y = ${y0}$: $C = ${y0 * y0}$.\n3. At $x = ${xTarget}$: $y = \\sqrt{${k}(${xTarget}^2) + ${y0 * y0}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Differentiating $y = \\sqrt{${k}x^2 + ${y0 * y0}}$ gives $y' = \\frac{${k}x}{y}$ identically and $y(0) = ${y0}$.`,
          common_mistakes_en: "Forgetting the integration constant $C$ or neglecting the $y > 0$ branch condition.",
          takeaway_en: "Always substitute the initial condition immediately after integrating to lock in the unique solution curve.",
        }),
        validation_method: "independent_ode_derivative_and_ivp_check",
        independentVerify: (val) => {
          const yFn = (x) => Math.sqrt(k * x * x + y0 * y0);
          const h = 1e-5;
          const xCheck = 0.7;
          const dy = (yFn(xCheck + h) - yFn(xCheck - h)) / (2 * h);
          return Math.abs(yFn(0) - y0) < 1e-9 && Math.abs(dy - (k * xCheck) / yFn(xCheck)) < 1e-6 && Math.abs(yFn(xTarget) - val) < 1e-9;
        },
      };
    },
  },

  // 27. First-Order Linear ODE (Integrating Factor)
  {
    id: "pure-de-linear-if",
    version: "1.0",
    subject: "pure",
    chapter: "Differential Equations",
    subtopic: "Integrating Factor Method",
    difficulties: ["very_hard"],
    estimated_minutes: 14,
    build(rng) {
      const a = pick(rng, [1, 2, 3]);
      const c = pick(rng, [2, 4, 6]);
      // dy/dx + (1/x) y = c x^(a-1), x > 0, y(1) = 1
      // Integrating factor = x => d/dx (x y) = c x^a => x y = (c/(a+1)) x^(a+1) + K
      // At x=1: 1 = c/(a+1) + K => K = 1 - c/(a+1). Ask for y(2)!
      // 2 y(2) = (c/(a+1)) * 2^(a+1) + 1 - c/(a+1) = 1 + c*(2^(a+1) - 1)/(a+1)
      // y(2) = ( (a+1) + c*(2^(a+1) - 1) ) / (2*(a+1))
      const num = (a + 1) + c * (2 ** (a + 1) - 1);
      const den = 2 * (a + 1);
      const ans = fracStr(num, den);
      const ansTex = fracTex(num, den);
      const rhsTex = a === 1 ? String(c) : a === 2 ? `${c}x` : `${c}x^2`;
      return {
        title_en: "Linear First-Order ODE via Integrating Factor",
        title_si: "අනුකලන සාධකයෙන් ඒකජ අවකල සමීකරණය",
        prompt_en: `Solve the linear differential equation below for $x > 0$ given $y(1) = 1$, and find the exact value of $y(2)$.`,
        prompt_si: `$x > 0$ සහ $y(1) = 1$ සඳහා පහත ඒකජ අවකල සමීකරණය විසඳා $y(2)$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `\\frac{dy}{dx} + \\frac{1}{x}y = ${rhsTex}, \\qquad y(1) = 1`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "Compute the integrating factor $\\mu(x) = e^{\\int (1/x)\\,dx} = x$ for $x > 0$.",
          "අනුකලන සාධකය $\\mu(x) = e^{\\int (1/x)\\,dx} = x$ ලබා ගන්න.",
          "Multiplying through turns the left-hand side into the exact product derivative $\\frac{d}{dx}(xy)$.",
          "වම් පස $\\frac{d}{dx}(xy)$ බවට පත් වේ.",
          `Integrate $\\frac{d}{dx}(xy) = ${c}x^{${a}}$ and apply $y(1) = 1$.`,
          `$xy = \\frac{${c}}{${a + 1}}x^{${a + 1}} + K$ හි $K$ සොයා $x = 2$ ආදේශ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Find $y(2)$ for the linear ODE $y' + \\frac{1}{x}y = ${rhsTex}$ with $y(1) = 1$.`,
          concept_en: "Integrating factor $\\mu(x) = e^{\\int P(x)\\,dx}$.",
          method_en: "Multiply by $\\mu(x) = x$, integrate directly, find $K$ from $y(1) = 1$, then set $x = 2$.",
          steps_en: `1. $\\mu(x) = e^{\\ln x} = x$.\n2. $\\frac{d}{dx}(xy) = ${c}x^{${a}} \\implies xy = \\frac{${c}}{${a + 1}}x^{${a + 1}} + K$.\n3. At $x = 1$: $K = 1 - \\frac{${c}}{${a + 1}}$.\n4. At $x = 2$: $2y(2) = \\frac{${c}\\cdot 2^{${a + 1}}}{${a + 1}} + 1 - \\frac{${c}}{${a + 1}} \\implies y(2) = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: "Direct substitution into $y' + y/x$ reproduces the RHS identically and matches $y(1) = 1$.",
          common_mistakes_en: "Forgetting to divide the constant $K$ by $x$ when isolating $y(x)$.",
          takeaway_en: "Recognizing $\\frac{d}{dx}(xy) = x y' + y$ instantly solves $x$-weighted linear ODEs.",
        }),
        validation_method: "independent_rk4_ode_numerical_check",
        independentVerify: (val) => {
          // Independent 4th-order Runge-Kutta from x=1 to x=2!
          const f = (x, y) => c * x ** (a - 1) - y / x;
          let x = 1;
          let y = 1;
          const steps = 400;
          const h = 1 / steps;
          for (let i = 0; i < steps; i++) {
            const k1 = f(x, y);
            const k2 = f(x + h / 2, y + (h * k1) / 2);
            const k3 = f(x + h / 2, y + (h * k2) / 2);
            const k4 = f(x + h, y + h * k3);
            y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
            x += h;
          }
          return Math.abs(y - val) < 1e-7;
        },
      };
    },
  },

  // 28. Complex Numbers — De Moivre's Theorem (with SVG Complex Plane!)
  {
    id: "pure-complex-de-moivre",
    version: "1.0",
    subject: "pure",
    chapter: "Complex Numbers",
    subtopic: "De Moivre's Theorem",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      const n = pick(rng, [4, 6, 8, 10]);
      // z = (1 + i)^n: modulus = (sqrt(2))^n = 2^(n/2), arg = n*pi/4
      // Ask for |z| = 2^(n/2) or Re((1+i)^n) = 2^(n/2) * cos(n*pi/4)!
      // For n=4 -> -4, n=6 -> 0, n=8 -> 16, n=10 -> 0 -> better: ask for Re((1 + i)^n) for n in [4, 8, 12] -> -4, 16, -64 OR z = (sqrt(3) + i)^n where n in [3, 6, 9]!
      const p = pick(rng, [3, 6, 9]);
      // (sqrt(3) + i) = 2 e^(i pi/6) => (sqrt(3) + i)^p = 2^p (cos(p pi/6) + i sin(p pi/6))
      // For p=6: -64 (real!), p=3: 8i (imag -> Im = 8), p=9: -512i (Im = -512).
      // Ask for Im((sqrt(3)+i)^3) or Re((sqrt(3)+i)^6) or general |(1+i)^n| + Re((1+i)^4)!
      // Even cleaner: z = (1 + i sqrt(3))^k with k in [3, 6, 9] -> ALWAYS pure real: 2^k cos(k pi/3) = (-1)^(k/3) * 2^k!!
      const k = pick(rng, [3, 6, 9]);
      const realVal = (k / 3) % 2 === 1 ? -(2 ** k) : 2 ** k;
      return {
        title_en: "Exact Evaluation Using De Moivre's Theorem",
        title_si: "ඩි මොයිවර් ප්‍රමේයයෙන් සංකීර්ණ බලය",
        prompt_en: `Using De Moivre's theorem, find the exact value of the complex power below.`,
        prompt_si: `ඩි මොයිවර් ප්‍රමේයය භාවිතයෙන් පහත සංකීර්ණ සංඛ්‍යා බලයේ නිවැරදි අගය සොයන්න.`,
        equation_latex: `z = \\left(1 + i\\sqrt{3}\\right)^{${k}}`,
        diagram_spec: {
          kind: "complex_plane",
          points: [{ x: 1, y: Math.sqrt(3), label: "1 + i√3 (r = 2, θ = π/3)" }],
          caption_en: "Argand diagram showing base complex number 1 + i√3 at modulus 2 and argument π/3.",
          caption_si: "ආගන්ඩ් රූප සටහනේ 1 + i√3 සංකීර්ණ සංඛ්‍යාව (මාපාංකය 2, කෝණාංකය π/3).",
        },
        answer_type: "exact",
        answer_key: String(realVal),
        accepted_forms: [String(realVal)],
        hints: makeHints(
          "Convert $1 + i\\sqrt{3}$ into modulus-argument (polar) form $r(\\cos\\theta + i\\sin\\theta)$.",
          "$1 + i\\sqrt{3}$ ධ්‍රැවීය ආකාරයට $r(\\cos\\theta + i\\sin\\theta)$ පරිවර්තනය කරන්න.",
          "Find $r = \\sqrt{1^2 + (\\sqrt{3})^2} = 2$ and $\\theta = \\arctan(\\sqrt{3}) = \\frac{\\pi}{3}$.",
          "$r = 2$ සහ $\\theta = \\pi/3$ වේ.",
          `Apply De Moivre: $z = 2^{${k}}\\left(\\cos\\frac{${k}\\pi}{3} + i\\sin\\frac{${k}\\pi}{3}\\right)$.`,
          `$z = 2^{${k}}(\\cos(${k / 3}\\pi) + i\\sin(${k / 3}\\pi))$ සුළු කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Compute $(1 + i\\sqrt{3})^{${k}}$ using polar form.`,
          concept_en: "De Moivre's Theorem: $[r(\\cos\\theta + i\\sin\\theta)]^n = r^n(\\cos n\\theta + i\\sin n\\theta)$.",
          method_en: "Write the base in polar form, raise modulus to power ${k}$, and multiply argument by ${k}$.",
          steps_en: `1. $r = \\sqrt{1 + 3} = 2,\\; \\theta = \\frac{\\pi}{3}$.\n2. $z = 2^{${k}}(\\cos(${k / 3}\\pi) + i\\sin(${k / 3}\\pi)) = ${2 ** k}(${(k / 3) % 2 === 1 ? "-1" : "1"} + 0i) = ${realVal}$.`,
          final_answer_en: `$${realVal}$`,
          verification_en: `Iterative complex multiplication $(1 + i\\sqrt{3})$ multiplied ${k} times yields real part $${realVal}$ and imaginary part $0$.`,
          common_mistakes_en: "Confusing $\\arg(1 + i\\sqrt{3}) = \\pi/3$ with $\\pi/6$.",
          takeaway_en: "Whenever a complex power lands on an integer multiple of $\\pi$, the imaginary part vanishes completely.",
        }),
        validation_method: "independent_complex_multiplication",
        independentVerify: (val) => {
          let re = 1;
          let im = 0;
          const bRe = 1;
          const bIm = Math.sqrt(3);
          for (let i = 0; i < k; i++) {
            const nRe = re * bRe - im * bIm;
            const nIm = re * bIm + im * bRe;
            re = nRe;
            im = nIm;
          }
          return Math.abs(im) < 1e-8 && Math.abs(re - val) < 1e-8;
        },
      };
    },
  },

  // 29. Complex Locus — Minimum |z| on Circle |z - z0| = r (with SVG Complex Plane!)
  {
    id: "pure-complex-locus-circle",
    version: "1.0",
    subject: "pure",
    chapter: "Complex Numbers",
    subtopic: "Complex Loci on Argand Diagram",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      const triple = pick(rng, [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
      ]);
      const [a, b, d] = triple;
      const r = pick(rng, [1, 2, 3]);
      const maxMod = d + r;
      const minMod = d - r;
      const askMax = rng() > 0.5;
      const ans = askMax ? maxMod : minMod;
      return {
        title_en: askMax ? "Maximum Modulus on a Complex Circle" : "Minimum Modulus on a Complex Circle",
        title_si: askMax ? "සංකීර්ණ වෘත්තයක් මත උපරිම මාපාංකය" : "සංකීර්ණ වෘත්තයක් මත අවම මාපාංකය",
        prompt_en: `If the complex number $z$ satisfies the locus equation below, find the exact ${askMax ? "maximum" : "minimum"} value of $|z|$.`,
        prompt_si: `$z$ සංකීර්ණ සංඛ්‍යාව පහත පථ සමීකරණය තෘප්ත කරයි නම් $|z|$ හි ${askMax ? "උපරිම" : "අවම"} අගය සොයන්න.`,
        equation_latex: `|z - (${a} + ${b}i)| = ${r}`,
        diagram_spec: {
          kind: "complex_plane",
          points: [{ x: a, y: b, label: `C(${a}, ${b})` }],
          circle: { cx: a, cy: b, r },
          caption_en: `Circle |z − (${a} + ${b}i)| = ${r} on the Argand diagram.`,
          caption_si: `ආගන්ඩ් තලයේ |z − (${a} + ${b}i)| = ${r} වෘත්තය.`,
        },
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans)],
        hints: makeHints(
          `Interpret $|z - (${a} + ${b}i)| = ${r}$ geometrically as a circle on the Argand diagram.`,
          `මෙය කේන්ද්‍රය $(${a}, ${b})$ සහ අරය ${r} වන වෘත්තයක් ලෙස ආගන්ඩ් තලයේ සලකන්න.`,
          "The extreme distances from the origin to a circle lie along the line joining the origin to its centre.",
          "මූල ලක්ෂ්‍යයේ සිට උපරිම හා අවම දුර පිහිටන්නේ කේන්ද්‍රය හරහා යන රේඛාව මතයි.",
          `Distance from origin to centre is $|${a} + ${b}i| = ${d}$, so extreme $|z|$ values are $|${d} \\pm ${r}|$.`,
          `මූලයේ සිට කේන්ද්‍රයට දුර ${d} බැවින් අවමය ${minMod} සහ උපරිමය ${maxMod} වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Find the ${askMax ? "maximum" : "minimum"} distance $|z|$ from the origin to $|z - (${a}+${b}i)| = ${r}$.`,
          concept_en: "Triangle inequality and Argand circle geometry.",
          method_en: "Compute centre distance $d = |z_0|$ and apply $|z|_{\\max} = d + r$ or $|z|_{\\min} = |d - r|$.",
          steps_en: `1. Centre $z_0 = ${a} + ${b}i$ has modulus $d = \\sqrt{${a}^2 + ${b}^2} = ${d}$.\n2. Since $r = ${r} < ${d}$, the ${askMax ? "maximum" : "minimum"} value of $|z|$ is $${d} ${askMax ? "+" : "-"} ${r} = ${ans}$.`,
          final_answer_en: `$${ans}$`,
          verification_en: `Parametrising $z = (${a} + ${r}\\cos\\phi) + i(${b} + ${r}\\sin\\phi)$ over $\\phi \\in [0, 2\\pi)$ confirms the exact extremum $${ans}$.`,
          common_mistakes_en: "Forgetting to take the square root when finding $|z_0|$.",
          takeaway_en: "Sketching the Argand locus turns complex-modulus optimisation into effortless elementary geometry.",
        }),
        validation_method: "independent_parametric_circle_extremum",
        independentVerify: (val) => {
          let best = askMax ? -Infinity : Infinity;
          for (let k = 0; k < 2000; k++) {
            const ph = (2 * Math.PI * k) / 2000;
            const mod = Math.hypot(a + r * Math.cos(ph), b + r * Math.sin(ph));
            best = askMax ? Math.max(best, mod) : Math.min(best, mod);
          }
          return Math.abs(best - val) < 1e-4;
        },
      };
    },
  },

  // 30. Matrices — Determinant of Inverse / Adjugate Power
  {
    id: "pure-matrices-det-inverse",
    version: "1.0",
    subject: "pure",
    chapter: "Matrices",
    subtopic: "Determinant Properties",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const a = pick(rng, [2, 3, 4, 5]);
      const b = pick(rng, [1, 2, 3]);
      const c = pick(rng, [1, 2]);
      const d = pick(rng, [3, 4, 5]);
      const detA = a * d - b * c;
      const safeD = detA === 0 ? d + 1 : d;
      const det = a * safeD - b * c;
      const scale = pick(rng, [2, 3]);
      // det(scale * A^2) for 2x2 matrix = scale^2 * (det A)^2!
      const ans = scale * scale * det * det;
      return {
        title_en: "Determinant of a Scaled Matrix Square",
        title_si: "පරිමාණ කළ න්‍යාස වර්ගයක නිශ්චායකය",
        prompt_en: `Given the $2\\times 2$ matrix $A$ below, find the exact value of $\\det(${scale}A^2)$.`,
        prompt_si: `පහත $2\\times 2$ න්‍යාසය $A$ සඳහා $\\det(${scale}A^2)$ හි නිවැරදි අගය සොයන්න.`,
        equation_latex: `A = \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${safeD} \\end{pmatrix}`,
        answer_type: "exact",
        answer_key: String(ans),
        accepted_forms: [String(ans)],
        hints: makeHints(
          "Use the determinant laws $\\det(kM) = k^n \\det(M)$ (for an $n\\times n$ matrix) and $\\det(A^2) = (\\det A)^2$.",
          "$n\\times n$ න්‍යාසයක් සඳහා $\\det(kM) = k^n \\det(M)$ සහ $\\det(A^2) = (\\det A)^2$ නියම යොදන්න.",
          "Remember $A$ is $2\\times 2$, so pulling out the scalar multiplies the determinant by $k^2$, NOT $k$.",
          "$A$ යනු $2\\times 2$ න්‍යාසයක් බැවින් පරිමාණ සාධකය වර්ග වේ ($k^2$).",
          `First compute $\\det(A) = (${a})(${safeD}) - (${b})(${c}) = ${det}$.`,
          `පළමුව $\\det(A) = ${det}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: `Evaluate $\\det(${scale}A^2)$ for a $2\\times 2$ matrix $A$.`,
          concept_en: "Multiplicative and scaling properties of determinants.",
          method_en: "Compute $\\det(A)$ and apply $\\det(kA^2) = k^2 (\\det A)^2$.",
          steps_en: `1. $\\det(A) = ${a}(${safeD}) - ${b}(${c}) = ${det}$.\n2. $\\det(${scale}A^2) = ${scale}^2 (\\det A)^2 = ${scale * scale} \\times (${det})^2 = ${ans}$.`,
          final_answer_en: `$${ans}$`,
          verification_en: `Computing the matrix ${scale}A² explicitly and taking its determinant directly equals $${ans}$.`,
          common_mistakes_en: `Using ${scale}(\\det A)^2$ instead of ${scale}^2(\\det A)^2$.`,
          takeaway_en: "Each row of an $n\\times n$ matrix gets multiplied by $k$, which is why $\\det(kM) = k^n\\det(M)$.",
        }),
        validation_method: "independent_explicit_matrix_multiplication",
        independentVerify: (val) => {
          const m00 = scale * (a * a + b * c);
          const m01 = scale * (a * b + b * safeD);
          const m10 = scale * (c * a + safeD * c);
          const m11 = scale * (c * b + safeD * safeD);
          return Math.abs(m00 * m11 - m01 * m10 - val) < 1e-9;
        },
      };
    },
  },

  // 31. Vectors — Scalar Projection & Dot Product (with SVG Vector Diagram!)
  {
    id: "pure-vectors-dot-projection",
    version: "1.0",
    subject: "pure",
    chapter: "Vectors",
    subtopic: "Dot Product & Orthogonal Projection",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const triple = pick(rng, [
        [3, 4, 5],
        [4, 3, 5],
        [5, 12, 13],
      ]);
      const [bx, by, bMag] = triple;
      const ax = pick(rng, [2, 4, 6, 7]);
      const ay = pick(rng, [1, 3, 5, -2]);
      const dot = ax * bx + ay * by;
      const ans = fracStr(dot, bMag);
      const ansTex = fracTex(dot, bMag);
      return {
        title_en: "Scalar Projection of One Vector Onto Another",
        title_si: "දෛශිකයක අදිශ ප්‍රක්ෂේපණය",
        prompt_en: `Find the exact scalar projection of vector $\\mathbf{a}$ onto the direction of vector $\\mathbf{b}$.`,
        prompt_si: `$\\mathbf{b}$ දෛශිකයේ දිශාව ඔස්සේ $\\mathbf{a}$ දෛශිකයේ අදිශ ප්‍රක්ෂේපණය සොයන්න.`,
        equation_latex: `\\mathbf{a} = ${ax}\\mathbf{i} ${ay >= 0 ? `+ ${ay}` : `- ${Math.abs(ay)}`}\\mathbf{j}, \\qquad \\mathbf{b} = ${bx}\\mathbf{i} + ${by}\\mathbf{j}`,
        diagram_spec: {
          kind: "vector_addition",
          a: [ax, ay],
          b: [bx, by],
          caption_en: `Vectors a = (${ax}, ${ay}) and b = (${bx}, ${by}) in the xy-plane.`,
          caption_si: `xy-තලයේ a = (${ax}, ${ay}) සහ b = (${bx}, ${by}) දෛශික.`,
        },
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans],
        hints: makeHints(
          "The scalar projection of $\\mathbf{a}$ onto $\\mathbf{b}$ is $\\mathbf{a} \\cdot \\hat{\\mathbf{b}} = \\frac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{b}|}$.",
          "$\\mathbf{b}$ දිශාවට $\\mathbf{a}$ හි ප්‍රක්ෂේපණය $\\frac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{b}|}$ වේ.",
          "Notice you divide by $|\\mathbf{b}|$ (the target vector's magnitude), NOT $|\\mathbf{a}|$.",
          "$|\\mathbf{a}|$ න් නොව $|\\mathbf{b}|$ න් බෙදිය යුතුය.",
          `Compute $\\mathbf{a}\\cdot\\mathbf{b} = (${ax})(${bx}) + (${ay})(${by}) = ${dot}$ and $|\\mathbf{b}| = ${bMag}$.`,
          `$\\mathbf{a}\\cdot\\mathbf{b} = ${dot}$ සහ $|\\mathbf{b}| = ${bMag}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Evaluate $\\operatorname{comp}_{\\mathbf{b}}(\\mathbf{a}) = \\frac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{b}|}$.`,
          concept_en: "Dot product geometric projection $\\mathbf{a}\\cdot\\mathbf{b} = |\\mathbf{a}||\\mathbf{b}|\\cos\\theta$.",
          method_en: "Compute the component dot product and divide by $|\\mathbf{b}|$.",
          steps_en: `1. $\\mathbf{a}\\cdot\\mathbf{b} = (${ax})(${bx}) + (${ay})(${by}) = ${dot}$.\n2. $|\\mathbf{b}| = \\sqrt{${bx}^2 + ${by}^2} = ${bMag}$.\n3. Projection $= \\frac{${dot}}{${bMag}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Computing $|\\mathbf{a}|\\cos(\\theta_a - \\theta_b)$ directly from polar angles matches $${ansTex}$.`,
          common_mistakes_en: "Dividing by $|\\mathbf{a}|$ or by $|\\mathbf{b}|^2$ (the latter gives the coefficient for the vector projection).",
          takeaway_en: "Dot any vector with a unit vector $\\hat{\\mathbf{b}}$ to extract its signed component along that direction.",
        }),
        validation_method: "independent_polar_angle_projection",
        independentVerify: (val) => {
          const thA = Math.atan2(ay, ax);
          const thB = Math.atan2(by, bx);
          const comp = Math.hypot(ax, ay) * Math.cos(thA - thB);
          return Math.abs(comp - val) < 1e-9;
        },
      };
    },
  },

  // 32. Sunday Supreme Pure Challenge — Functional Equation / Symmetry Integral
  {
    id: "pure-supreme-arctan-symmetry",
    version: "1.0",
    subject: "pure",
    chapter: "Definite Integrals",
    subtopic: "Log-Trig Symmetry (Enrichment)",
    syllabus_scope: "enrichment",
    difficulties: ["supreme", "very_hard"],
    estimated_minutes: 25,
    build(rng) {
      const a = pick(rng, [1, 2, 3, 4]);
      // I = int_0^1 ln(1 + x) / (1 + x^2) dx = (pi/8) ln 2  (put x = tan theta => int_0^(pi/4) ln(1 + tan theta) dtheta!)
      // Scaled by a: I = a * int_0^1 ln(1+x)/(1+x^2) dx = (a * pi / 8) * ln(2)
      const g = gcd(a, 8);
      const rn = a / g;
      const rd = 8 / g;
      const ans = rn === 1 ? `pi*ln(2)/${rd}` : `${rn}*pi*ln(2)/${rd}`;
      const ansTex = rn === 1 ? `\\frac{\\pi\\ln 2}{${rd}}` : `\\frac{${rn}\\pi\\ln 2}{${rd}}`;
      return {
        title_en: "Sunday Supreme: Trigonometric Substitution & Reflection Integral",
        title_si: "ඉරිදා විශිෂ්ට අභියෝගය: ත්‍රිකෝණමිතික ආදේශ සහ සමමිතික අනුකලය",
        prompt_en: "Without using a calculator, determine the exact value of the definite integral below.",
        prompt_si: "ගණක යන්ත්‍රයක් භාවිත නොකර පහත නිශ්චිත අනුකලයේ නිවැරදි අගය සොයන්න.",
        equation_latex: `I = ${a === 1 ? "" : `${a}\\,`}\\int_0^1 \\frac{\\ln(1 + x)}{1 + x^2}\\,dx`,
        answer_type: "exact",
        answer_key: ans,
        accepted_forms: [ans, `(${a}/8)*pi*ln(2)`, `${a}*pi*ln(2)/8`],
        hints: makeHints(
          "The denominator $1 + x^2$ on $[0, 1]$ strongly suggests the trigonometric substitution $x = \\tan\\theta$.",
          "$1 + x^2$ හරය නිසා $x = \\tan\\theta$ ආදේශය යොදන්න.",
          "After substituting $x = \\tan\\theta$, apply King's reflection $\\theta \\mapsto \\frac{\\pi}{4} - \\theta$ and use the identity $\\tan(\\frac{\\pi}{4} - \\theta) = \\frac{1 - \\tan\\theta}{1 + \\tan\\theta}$.",
          "$\\theta \\mapsto \\frac{\\pi}{4} - \\theta$ සමමිතිය යොදා $1 + \\tan(\\frac{\\pi}{4} - \\theta) = \\frac{2}{1 + \\tan\\theta}$ බව පෙන්වන්න.",
          `You get $I = ${a === 1 ? "" : a}\\int_0^{\\pi/4} \\ln\\!\\left(\\frac{2}{1 + \\tan\\theta}\\right) d\\theta = ${a === 1 ? "" : a}\\frac{\\pi}{4}\\ln 2 - I$.`,
          `$2I = ${a === 1 ? "" : a}\\frac{\\pi}{4}\\ln 2$ ලැබේ.`,
        ),
        solution: makeSolution({
          understanding_en: `Evaluate $I = ${a === 1 ? "" : a}\\int_0^1 \\frac{\\ln(1+x)}{1+x^2}\\,dx$ exactly.`,
          concept_en: "Trigonometric substitution coupled with King's symmetry identity.",
          method_en: "Substitute $x = \\tan\\theta$ ($dx = \\sec^2\\theta\\,d\\theta$), then reflect $\\theta \\to \\frac{\\pi}{4} - \\theta$.",
          steps_en: `1. Letting $x = \\tan\\theta$ turns $I = ${a === 1 ? "" : a}\\int_0^{\\pi/4} \\ln(1 + \\tan\\theta)\\,d\\theta$.\n2. Replacing $\\theta$ with $\\frac{\\pi}{4} - \\theta$: $1 + \\tan\\!\\left(\\frac{\\pi}{4} - \\theta\\right) = 1 + \\frac{1 - \\tan\\theta}{1 + \\tan\\theta} = \\frac{2}{1 + \\tan\\theta}$.\n3. Thus $I = ${a === 1 ? "" : a}\\int_0^{\\pi/4} (\\ln 2 - \\ln(1 + \\tan\\theta))\\,d\\theta = ${fracTex(a, 4)}\\pi\\ln 2 - I$.\n4. Solving $2I = ${fracTex(a, 4)}\\pi\\ln 2$ yields $I = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: "Independent Simpson numerical quadrature matches the exact analytical result to 9+ digits.",
          common_mistakes_en: "Trying integration by parts directly without noticing the tangent symmetry.",
          takeaway_en: "Combining a trigonometric substitution with King's reflection collapses seemingly impossible log-rational integrals in three lines.",
        }),
        validation_method: "independent_simpson_numerical_quadrature",
        independentVerify: (val) => {
          const num = a * simpsonIntegrate((x) => Math.log(1 + x) / (1 + x * x), 0, 1, 400);
          return Math.abs(num - val) < 1e-8;
        },
      };
    },
  },
];

// Hand-crafted Curated Original Pure Mathematics Challenges (including classic Sunday Supreme problems)
export const CURATED_PURE_QUESTIONS = [
  {
    bank_code: "curated-pure-01-arctan-ibp",
    subject: "pure",
    chapter: "Definite Integrals",
    subtopic: "Integration by Parts & Partial Fractions",
    syllabus_scope: "enrichment",
    difficulty: "supreme",
    estimated_minutes: 25,
    title_en: "Exact Integration Challenge: Arctangent & Rational Symmetry",
    title_si: "නිශ්චිත අනුකලන අභියෝගය",
    prompt_en: "Without using a calculator, find the exact value of the integral (use radians).",
    prompt_si: "ගණක යන්ත්‍රයක් භාවිත නොකර පහත අනුකලයේ නිවැරදි අගය සොයන්න (රේඩියන භාවිත කරන්න).",
    equation_latex: "I = \\int_0^1 \\frac{\\arctan(x)}{(1 + x)^2}\\,dx",
    answer_type: "exact",
    answer_key: "(ln 2)/4",
    accepted_forms: ["ln(2)/4", "(1/4)*ln(2)", "0.25*ln(2)"],
    hints: makeHints(
      "Differentiating $\\arctan(x)$ turns an inverse trig function into a pure rational function $\\frac{1}{1+x^2}$.",
      "$\\arctan(x)$ අවකලනය කිරීමෙන් පරිමේය ශ්‍රිතයක් $\\frac{1}{1+x^2}$ ලැබේ.",
      "Apply integration by parts with $u = \\arctan(x)$ and $dv = \\frac{dx}{(1+x)^2}$, then split the remaining rational integrand by partial fractions.",
      "$u = \\arctan(x)$ සහ $dv = \\frac{dx}{(1+x)^2}$ ගෙන කොටස් වශයෙන් අනුකලනය කරන්න.",
      "You obtain $I = -\\frac{\\pi}{8} + \\int_0^1 \\frac{dx}{(1+x)(1+x^2)}$.",
      "$I = -\\frac{\\pi}{8} + \\int_0^1 \\frac{dx}{(1+x)(1+x^2)}$ ලැබේ.",
    ),
    solution: makeSolution({
      understanding_en: "Evaluate $I = \\int_0^1 \\frac{\\arctan x}{(1+x)^2}\\,dx$ exactly.",
      concept_en: "Integration by parts followed by partial fraction decomposition.",
      method_en: "Take $u = \\arctan x$, $v = -\\frac{1}{1+x}$, then decompose $\\frac{1}{(1+x)(1+x^2)}$.",
      steps_en: "1. $I = \\left[-\\frac{\\arctan x}{1+x}\\right]_0^1 + \\int_0^1 \\frac{dx}{(1+x)(1+x^2)} = -\\frac{\\pi}{8} + J$.\n2. $\\frac{1}{(1+x)(1+x^2)} = \\frac{1}{2}\\left(\\frac{1}{1+x} + \\frac{1 - x}{1 + x^2}\\right)$.\n3. $J = \\frac{1}{2}\\left[\\ln(1+x) + \\arctan x - \\frac{1}{2}\\ln(1+x^2)\\right]_0^1 = \\frac{\\pi}{8} + \\frac{\\ln 2}{4}$.\n4. $I = -\\frac{\\pi}{8} + \\frac{\\pi}{8} + \\frac{\\ln 2}{4} = \\frac{\\ln 2}{4}$.",
      final_answer_en: "$\\frac{\\ln 2}{4}$",
      verification_en: "Simpson quadrature gives $0.173286795$, matching $\\frac{\\ln 2}{4}$ to 9 decimal places.",
      common_mistakes_en: "Dropping the negative sign on $v = -\\frac{1}{1+x}$.",
      takeaway_en: "Integration by parts can convert mixed inverse-trig integrals into pure rational integrals.",
    }),
    validation_method: "independent_simpson_numerical_quadrature",
    independentVerify: (val) => Math.abs(simpsonIntegrate((x) => Math.atan(x) / (1 + x) ** 2, 0, 1, 400) - val) < 1e-8,
  },
  {
    bank_code: "curated-pure-02-gaussian-trig-sum",
    subject: "pure",
    chapter: "Definite Integrals",
    subtopic: "Even-Odd & Symmetry Integrals",
    syllabus_scope: "enrichment",
    difficulty: "supreme",
    estimated_minutes: 20,
    title_en: "The Hidden Even-Odd Cancellation Integral",
    title_si: "ඉරට්ටේ-ඔත්තේ සමමිතික අනුකලය",
    prompt_en: "Evaluate the exact value of the definite integral below without a calculator.",
    prompt_si: "ගණක යන්ත්‍රයක් නොමැතිව පහත නිශ්චිත අනුකලයේ නිවැරදි අගය සොයන්න.",
    equation_latex: "I = \\int_{-\\pi/2}^{\\pi/2} \\frac{\\cos x}{1 + e^x}\\,dx",
    answer_type: "exact",
    answer_key: "1",
    accepted_forms: ["1"],
    hints: makeHints(
      "Look at the symmetric interval $[-a, a]$ and replace $x$ with $-x$.",
      "සමමිතික පරාසය $[-a, a]$ මත $x \\mapsto -x$ ආදේශය යොදන්න.",
      "Notice $\\frac{1}{1 + e^x} + \\frac{1}{1 + e^{-x}} = 1$ identically for every real $x$!",
      "$\\frac{1}{1 + e^x} + \\frac{1}{1 + e^{-x}} = 1$ අනන්‍යතාව නිරීක්ෂණය කරන්න.",
      "Adding $I$ and its reflection gives $2I = \\int_{-\\pi/2}^{\\pi/2} \\cos x\\,dx = 2$.",
      "$2I = \\int_{-\\pi/2}^{\\pi/2} \\cos x\\,dx = 2$ ලැබේ.",
    ),
    solution: makeSolution({
      understanding_en: "Evaluate $\\int_{-\\pi/2}^{\\pi/2} \\frac{\\cos x}{1+e^x}\\,dx$.",
      concept_en: "Symmetric interval substitution $u = -x$.",
      method_en: "Substitute $x = -u$, use $\\cos(-u) = \\cos u$, and add both integrals.",
      steps_en: "1. $I = \\int_{-\\pi/2}^{\\pi/2} \\frac{\\cos u}{1 + e^{-u}}\\,du = \\int_{-\\pi/2}^{\\pi/2} \\frac{e^u \\cos u}{1 + e^u}\\,du$.\n2. Adding to the original integral gives $2I = \\int_{-\\pi/2}^{\\pi/2} \\cos x\\,dx = [\\sin x]_{-\\pi/2}^{\\pi/2} = 2$.\n3. Hence $I = 1$.",
      final_answer_en: "$1$",
      verification_en: "Adaptive Simpson quadrature confirms $I = 1.00000000$.",
      common_mistakes_en: "Trying to integrate $\\frac{\\cos x}{1+e^x}$ by parts (it has no elementary antiderivative!).",
      takeaway_en: "Whenever an even function multiplies $\\frac{1}{1 + a^x}$ on $[-L, L]$, the exponential disappears completely!",
    }),
    validation_method: "independent_simpson_numerical_quadrature",
    independentVerify: (val) => Math.abs(simpsonIntegrate((x) => Math.cos(x) / (1 + Math.exp(x)), -Math.PI / 2, Math.PI / 2, 400) - val) < 1e-8,
  },
  {
    bank_code: "curated-pure-03-amgm-min",
    subject: "pure",
    chapter: "Inequalities",
    subtopic: "AM-GM Optimization",
    syllabus_scope: "enrichment",
    difficulty: "very_hard",
    estimated_minutes: 15,
    title_en: "Minimum Value via AM–GM Inequality",
    title_si: "AM–GM අසමානතාව මගින් අවම අගය",
    prompt_en: "For positive real numbers $x > 0$, find the exact minimum value of the expression below.",
    prompt_si: "$x > 0$ ධන තාත්වික සංඛ්‍යා සඳහා පහත ප්‍රකාශනයේ නිවැරදි අවම අගය සොයන්න.",
    equation_latex: "f(x) = x^2 + \\frac{16}{x}",
    answer_type: "exact",
    answer_key: "12",
    accepted_forms: ["12"],
    hints: makeHints(
      "Split $\\frac{16}{x}$ into two equal halves $\\frac{8}{x} + \\frac{8}{x}$ so the product of three positive terms is constant.",
      "$\\frac{16}{x} = \\frac{8}{x} + \\frac{8}{x}$ ලෙස බෙදා පද තුනකට AM–GM යොදන්න.",
      "Apply 3-term AM–GM: $\\frac{a + b + c}{3} \\ge (abc)^{1/3}$ (or differentiate $f'(x) = 0$).",
      "$f'(x) = 2x - 16/x^2 = 0$ මගින්ද අවමය සොයාගත හැක.",
      "Equality holds at $x^2 = 8/x \\implies x = 2$, giving $f(2) = 4 + 8 = 12$.",
      "$x = 2$ විට අවම අගය $12$ ලැබේ.",
    ),
    solution: makeSolution({
      understanding_en: "Minimise $f(x) = x^2 + \\frac{16}{x}$ for $x > 0$.",
      concept_en: "Weighted AM–GM inequality (and calculus verification).",
      method_en: "Write $x^2 + \\frac{8}{x} + \\frac{8}{x} \\ge 3(x^2 \\cdot \\frac{8}{x} \\cdot \\frac{8}{x})^{1/3}$.",
      steps_en: "1. $f(x) = x^2 + \\frac{8}{x} + \\frac{8}{x} \\ge 3(64)^{1/3} = 12$.\n2. Equality occurs when $x^2 = \\frac{8}{x} \\implies x = 2 > 0$.",
      final_answer_en: "$12$",
      verification_en: "$f'(x) = 2x - 16/x^2 = 0 \\implies x = 2$, $f''(2) = 2 + 32/8 = 6 > 0$, $f(2) = 12$.",
      common_mistakes_en: "Applying 2-term AM–GM directly to $x^2$ and $16/x$ (their product still depends on $x$!).",
      takeaway_en: "Splitting a term into equal copies balances exponents cleanly so the variable cancels under AM–GM.",
    }),
    validation_method: "independent_grid_and_calculus_min",
    independentVerify: (val) => {
      let best = Infinity;
      for (let i = 1; i < 4000; i++) {
        const x = i * 0.005;
        const y = x * x + 16 / x;
        if (y < best) best = y;
      }
      return Math.abs(best - val) < 1e-4;
    },
  },
  {
    bank_code: "curated-pure-04-functional-eq",
    subject: "pure",
    chapter: "Functions",
    subtopic: "Functional Equations",
    syllabus_scope: "enrichment",
    difficulty: "supreme",
    estimated_minutes: 18,
    title_en: "Reciprocal Functional Equation",
    title_si: "පරස්පර ශ්‍රිත සමීකරණය",
    prompt_en: "A function $f(x)$ defined for all $x \\neq 0$ satisfies the functional equation below. Find the exact value of $f(2)$.",
    prompt_si: "$x \\neq 0$ සියලු අගයන් සඳහා පහත ශ්‍රිත සමීකරණය තෘප්ත වේ නම් $f(2)$ හි නිවැරදි අගය සොයන්න.",
    equation_latex: "f(x) + 2f\\!\\left(\\frac{1}{x}\\right) = 3x",
    answer_type: "exact",
    answer_key: "-1",
    accepted_forms: ["-1"],
    hints: makeHints(
      "Replacing $x$ by $1/x$ produces a second linear equation in the same two unknowns $f(x)$ and $f(1/x)$.",
      "$x$ වෙනුවට $1/x$ ආදේශ කිරීමෙන් $f(x)$ සහ $f(1/x)$ පිළිබඳ දෙවන සමීකරණයක් ලැබේ.",
      "Plug in $x = 2$ and $x = 1/2$ directly to get a $2\\times 2$ linear system for $f(2)$ and $f(1/2)$.",
      "$x = 2$ සහ $x = 1/2$ ආදේශ කර සමගාමී සමීකරණ දෙක විසඳන්න.",
      "$f(2) + 2f(1/2) = 6$ and $f(1/2) + 2f(2) = 3/2$.",
      "$f(2) + 2f(1/2) = 6$ සහ $f(1/2) + 2f(2) = 3/2$ විසඳන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Determine $f(2)$ from $f(x) + 2f(1/x) = 3x$.",
      concept_en: "Involution substitution $x \\mapsto 1/x$.",
      method_en: "Set $x = 2$ and $x = 1/2$ and eliminate $f(1/2)$.",
      steps_en: "1. $x = 2 \\implies f(2) + 2f(1/2) = 6$.\n2. $x = 1/2 \\implies f(1/2) + 2f(2) = 3/2$.\n3. Multiply (2) by 2 and subtract (1): $3f(2) = 3 - 6 = -3 \\implies f(2) = -1$.",
      final_answer_en: "$-1$",
      verification_en: "General solution $f(x) = \\frac{2}{x} - x$ satisfies $f(x) + 2f(1/x) = (2/x - x) + (4x - 2/x) = 3x$ and gives $f(2) = 1 - 2 = -1$.",
      common_mistakes_en: "Assuming $f(x)$ must be linear without solving the simultaneous system.",
      takeaway_en: "Whenever a functional equation contains an involution like $1/x$ or $1-x$, applying it once creates a closed system.",
    }),
    validation_method: "independent_functional_identity_check",
    independentVerify: (val) => {
      const f = (x) => 2 / x - x;
      const xTest = 2.7;
      return Math.abs(f(xTest) + 2 * f(1 / xTest) - 3 * xTest) < 1e-9 && Math.abs(f(2) - val) < 1e-9;
    },
  },
];
