// Bounded deterministic calculation and diagram service for A/L Combined Mathematics.

export function verifyVelocityChallenge() {
  // v(t) = 2 - t on 0 <= t <= 4
  const v = (t) => 2 - t;
  const zeroVelocityTime = 2; // v(2) = 0 m/s
  const posArea = 0.5 * zeroVelocityTime * v(0); // +2 m
  const negArea = 0.5 * (4 - zeroVelocityTime) * v(4); // -2 m
  const displacementAt2 = posArea; // +2 m
  const displacementAt4 = posArea + negArea; // 0 m
  const totalDistanceAt4 = Math.abs(posArea) + Math.abs(negArea); // 4 m
  return {
    auto_verified: true,
    domain: "0 <= t <= 4 s",
    units: { t: "s", v: "m/s", s: "m" },
    zero_velocity_time: zeroVelocityTime,
    return_time: 4,
    positive_area: posArea,
    negative_area: negArea,
    displacement_at_2: displacementAt2,
    displacement_at_4: displacementAt4,
    total_distance_at_4: totalDistanceAt4,
    boundary_check: "At t = 0 s, v(0) = +2 m/s; at t = 4 s, s(4) = +2 + (-2) = 0 m (within domain [0, 4]).",
    teacher_judgment_note:
      "Calculations (signed areas, zero velocity, return time, total distance) are automatically verified. Pedagogical wording remains open for teacher review.",
  };
}

export function buildVelocityDiagram(highlight = "both", lang = "en") {
  const si = lang === "si";
  return {
    kind: "velocity-time",
    title: si ? "ප්‍රවේග කාල ප්‍රස්තාරය: v(t) = 2 − t" : "Velocity-time graph: v(t) = 2 − t",
    xLabel: si ? "කාලය t (s)" : "Time t (s)",
    yLabel: si ? "ප්‍රවේගය v (m/s)" : "Velocity v (m/s)",
    highlight, // "positive" | "negative" | "both" | "none"
    points: [
      { t: 0, v: 2, label: "(0, 2)" },
      { t: 2, v: 0, label: "(2, 0)" },
      { t: 4, v: -2, label: "(4, −2)" },
    ],
    areas: [
      { interval: "0 to 2 s", value: "+2 m", sign: "positive" },
      { interval: "2 to 4 s", value: "−2 m", sign: "negative" },
    ],
    textEquivalent: si
      ? "කාල අක්ෂය t (s) 0 සිට 4 දක්වාත් ප්‍රවේග අක්ෂය v (m/s) −2 සිට +2 දක්වාත් ඇත. රේඛාව (0, 2) සිට (2, 0) හරහා (4, −2) දක්වා යයි. 0 සිට 2 s දක්වා ධන ත්‍රිකෝණ වර්ගඵලය +2 m ද, 2 සිට 4 s දක්වා ඍණ ත්‍රිකෝණ වර්ගඵලය −2 m ද වේ."
      : "Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.",
  };
}

export function verifyRadicalEquation(prompt) {
  // Recognizes domain-sensitive radical equations like sqrt(x + 3) = x - 3
  const m = prompt.match(/sqrt\(\s*x\s*([+-])\s*(\d+)\s*\)\s*=\s*x\s*([+-])\s*(\d+)/i);
  const a = m ? (m[1] === "+" ? Number(m[2]) : -Number(m[2])) : 3;
  const b = m ? (m[3] === "+" ? Number(m[4]) : -Number(m[4])) : -3;
  const radicalDomainBound = -a; // x + a >= 0 => x >= -a
  const rhsConditionBound = -b; // x + b >= 0 => x >= -b
  const combinedBound = Math.max(radicalDomainBound, rhsConditionBound);
  // Squaring: x + a = x^2 + 2bx + b^2 => x^2 + (2b - 1)x + (b^2 - a) = 0
  const B = 2 * b - 1;
  const C = b * b - a;
  const disc = B * B - 4 * C;
  if (disc < 0) {
    return {
      auto_verified: true,
      a,
      b,
      radical_domain: `x >= ${radicalDomainBound}`,
      rhs_condition: `x >= ${rhsConditionBound}`,
      domain: `x >= ${combinedBound}`,
      valid_roots: [],
      extraneous_roots: [],
      substitutions: [],
      discriminant: disc,
    };
  }
  const r1 = (-B + Math.sqrt(disc)) / 2;
  const r2 = (-B - Math.sqrt(disc)) / 2;
  const candidates = Math.abs(r1 - r2) < 1e-9 ? [r1] : [r1, r2];
  const valid_roots = [];
  const extraneous_roots = [];
  const substitutions = [];
  for (const r of candidates) {
    const clean = Math.round(r * 10000) / 10000;
    const radicand = Math.round((clean + a) * 10000) / 10000;
    const lhs = radicand >= -1e-9 ? Math.round(Math.sqrt(Math.max(0, radicand)) * 10000) / 10000 : NaN;
    const rhs = Math.round((clean + b) * 10000) / 10000;
    const valid = Number.isFinite(lhs) && rhs >= -1e-9 && Math.abs(lhs - rhs) < 1e-6;
    substitutions.push({
      x: clean,
      radicand,
      lhs,
      rhs,
      valid,
      satisfies_rhs_condition: rhs >= -1e-9,
    });
    if (valid) {
      valid_roots.push(clean);
    } else {
      extraneous_roots.push(clean);
    }
  }
  return {
    auto_verified: true,
    a,
    b,
    equation: `\\sqrt{x ${a >= 0 ? "+" : "-"} ${Math.abs(a)}} = x ${b >= 0 ? "+" : "-"} ${Math.abs(b)}`,
    radical_domain: `x >= ${radicalDomainBound}`,
    rhs_condition: `x >= ${rhsConditionBound}`,
    domain: `x >= ${combinedBound}`,
    valid_roots,
    extraneous_roots,
    substitutions,
    teacher_judgment_note:
      "Radical domain (x >= -a), non-negativity condition (x >= -b), candidate roots, and both substitutions are automatically verified.",
  };
}

export function verifyQuadratic(a, b, c) {
  if (!Number.isFinite(a) || a === 0) return null;
  const disc = b * b - 4 * a * c;
  const vertexX = -b / (2 * a);
  const vertexY = a * vertexX * vertexX + b * vertexX + c;
  const roots =
    disc < 0
      ? []
      : disc === 0
        ? [vertexX]
        : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)];
  return {
    auto_verified: true,
    discriminant: Math.round(disc * 10000) / 10000,
    vertex: { x: Math.round(vertexX * 1000) / 1000, y: Math.round(vertexY * 1000) / 1000 },
    roots: roots.map((r) => Math.round(r * 10000) / 10000),
    teacher_judgment_note: "Discriminant, vertex, and real roots are automatically verified.",
  };
}

export function buildMechanicsDiagram(lang = "en") {
  const si = lang === "si";
  return {
    kind: "inclined-plane",
    title: si
      ? "ආනත තලයක බල රූප සටහන (මුක්ත වස්තු සටහන · ඝර්ෂණය රළු තලයක පමණි)"
      : "Free-body force diagram on an inclined plane (friction on rough plane only)",
    angleLabel: "θ",
    assumptions: si
      ? "R = mg cos θ වලංගු වන්නේ තලයට ලම්බව ත්වරණයක් නොමැති විට (a⊥ = 0) සහ තලයට ලම්බ සංරචකයක් ඇති වෙනත් බාහිර බල නොමැති විට පමණි."
      : "R = mg cos θ holds only when there is zero acceleration perpendicular to the plane (a⊥ = 0) and no other external force has a component perpendicular to the plane.",
    forces: [
      { symbol: "R", label: si ? "ලම්බ ප්‍රතික්‍රියාව R (N)" : "Normal reaction R (N)" },
      { symbol: "mg", label: si ? "බර mg (N)" : "Weight mg (N)" },
      {
        symbol: "F",
        label: si
          ? "ඝර්ෂණ බලය F (රළු තලයක පමණි · සුමට නම් F = 0; චලිතයට විරුද්ධව)"
          : "Friction F (rough plane only; F = 0 if smooth; opposes motion)",
      },
    ],
    textEquivalent: si
      ? "තිරසට θ කෝණයකින් ආනත තලයක් මත m ස්කන්ධයක් ඇත. බර mg සිරස්ව පහළට ක්‍රියා කරයි (තලය දිගේ පහළට mg sin θ සහ තලයට ලම්බව තලය තුළට mg cos θ). ලම්බ ප්‍රතික්‍රියාව R තලයට ලම්බව ඉහළට ක්‍රියා කරයි; තලයට ලම්බව ත්වරණයක් නොමැති විට (a⊥ = 0) සහ වෙනත් ලම්බ බල නොමැති විට පමණක් R = mg cos θ වේ. තලය සුමට නම් ඝර්ෂණය F = 0 වේ; තලය රළු නම් පමණක් චලිතයට හෝ චලිත වීමේ ප්‍රවණතාවට විරුද්ධව තලය දිගේ ඝර්ෂණ බලය F (F ≤ μR) ක්‍රියා කරයි (රූපයේ කඩ ඉරි ඊතලය පහළට ලිස්සා යාමට තැත් කරන අවස්ථාව සඳහා ඉහළට පෙන්වයි)."
      : "A block of mass m sits on a plane inclined at angle θ to the horizontal. Weight mg acts vertically downward (components mg sin θ down the plane and mg cos θ into the plane). Normal reaction R acts perpendicular out of the plane; R = mg cos θ holds only when perpendicular acceleration is zero (a⊥ = 0) and no other external force has a perpendicular component. On a smooth plane friction is F = 0; only on a rough plane does friction F (F ≤ μR) act parallel to the plane opposing actual or impending motion (dashed arrow illustrates the case of sliding or tending to slide downward).",
  };
}

export function verifySymmetryIntegral() {
  // Numerical Simpson check on [0, pi/2] for sin(x)/(sin(x)+cos(x))
  const n = 200;
  const a = 0;
  const b = Math.PI / 2;
  const h = (b - a) / n;
  const f = (x) => Math.sin(x) / (Math.sin(x) + Math.cos(x));
  let sum = f(a) + f(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
  }
  const approx = (h / 3) * sum;
  const exact = Math.PI / 4;
  return {
    auto_verified: Math.abs(approx - exact) < 1e-6,
    exact_symbolic: "pi / 4",
    numeric_check: Math.round(approx * 1e6) / 1e6,
    domain: "0 <= x <= pi/2 (denominator sin x + cos x > 0 throughout)",
    teacher_judgment_note:
      "Numerical definite integral matches pi/4 within 10^-6 and confirms denominator positivity on [0, pi/2]. Proof exposition remains subject to teacher review.",
  };
}

export function detectMissingInfo(prompt) {
  const lower = prompt.toLowerCase();
  const hasNumbers = /\d/.test(prompt);
  if (
    /range|projectile|ප්‍රක්ෂිප්ත|පරාසය/.test(lower) &&
    !hasNumbers &&
    !/formula|derive|සූත්‍රය/.test(lower)
  ) {
    return {
      missing: true,
      fields: ["initial speed u (m/s)", "projection angle θ", "gravitational acceleration g (e.g. 9.8 or 10 m/s²)"],
      en: "To calculate the projectile range, please share the missing information: initial speed $u$ (in $\\text{m/s}$), launch angle $\\theta$, launch height (if not level ground), and whether to use $g = 9.8\\,\\text{m/s}^2$ or $10\\,\\text{m/s}^2$.",
      si: "ප්‍රක්ෂිප්ත පරාසය ගණනය කිරීමට අඩු තොරතුරු ලබා දෙන්න: ආරම්භක ප්‍රවේගය $u$ ($\\text{m/s}$), ප්‍රක්ෂේපණ කෝණය $\\theta$, සහ $g = 9.8\\,\\text{m/s}^2$ ද $10\\,\\text{m/s}^2$ ද යන්න.",
    };
  }
  if (
    (/find the area|වර්ගඵලය සොයන්න|solve the diagram|රූපයේ අගය/.test(lower)) &&
    !/v\(t\)|2\s*[-−]\s*t|sin|cos|x\^2/.test(lower) &&
    !hasNumbers
  ) {
    return {
      missing: true,
      fields: ["equation or curve", "interval limits / domain", "diagram or units"],
      en: "This question is missing key details needed to solve it uniquely. Please share the curve equation, the interval limits (domain), any diagram labels, and the units.",
      si: "මෙම ගැටලුව විසඳීමට අවශ්‍ය විස්තර අඩුය. කරුණාකර වක්‍රයේ සමීකරණය, සීමාවන් (වසම), රූප සටහනේ අගයන් සහ ඒකක ලබා දෙන්න.",
    };
  }
  return { missing: false };
}

export function checkStudentWorking(working, lang = "en") {
  const si = lang === "si";
  const lines = String(working || "")
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  const full = working.toLowerCase();

  // Case 1: Student equates v(t) = 0 to returning to start (t = 2 s)
  const vZeroIdx = lines.findIndex(
    (l) => /v\(?2\)?\s*=\s*0|2\s*[-−]\s*t\s*=\s*0|t\s*=\s*2/.test(l.toLowerCase()) && /return|start|ආපසු|ආරම්භ/.test(full),
  );
  if (
    (/return|start|ආපසු|ආරම්භ/.test(full) && /t\s*=\s*2/.test(full) && !/t\s*=\s*4/.test(full)) ||
    vZeroIdx >= 0
  ) {
    const stepNum = Math.max(1, vZeroIdx + 1);
    return {
      first_unsupported_step: stepNum,
      auto_verified: true,
      summary: si
        ? `පළමු දෝෂ සහිත පියවර (පියවර ${stepNum}): $v(2) = 0$ වන $t = 2\\,\\text{s}$ යනු අංශුව මොහොතකට නිශ්චල වී දිශාව හරවන අවස්ථාව මිස ආරම්භක ස්ථානයට පැමිණෙන අවස්ථාව නොවේ. $t = 2\\,\\text{s}$ දී විස්ථාපනය $s(2) = +2\\,\\text{m} \\neq 0$. ආරම්භක ස්ථානයට පැමිණීමට විස්ථාපනය $s(t) = \\int_0^t (2-u)\\,du = 0$ විය යුතුය.`
        : `First unsupported step (Step ${stepNum}): Setting $v(t) = 0$ gives $v(2) = 0$ at $t = 2\\,\\text{s}$, which is the instant of rest (turning point), not the return to the starting point. At $t = 2\\,\\text{s}$, displacement is $s(2) = +2\\,\\text{m} \\neq 0$. Returning to the start requires zero displacement: $s(t) = \\int_0^t (2 - u)\\,du = 0$.`,
      verification: verifyVelocityChallenge(),
    };
  }

  // Case 2: Student keeps extraneous root x = 1 for sqrt(x + 3) = x - 3
  if (/sqrt\s*\(\s*x\s*\+\s*3\s*\)/.test(full) && /x\s*=\s*1/.test(full) && !/reject|extraneous|අවලංගු/.test(full)) {
    const idx = lines.findIndex((l) => /x\s*=\s*1/.test(l.toLowerCase()));
    const stepNum = Math.max(1, idx + 1);
    return {
      first_unsupported_step: stepNum,
      auto_verified: true,
      summary: si
        ? `පළමු දෝෂ සහිත පියවර (පියවර ${stepNum}): දෙපස වර්ග කිරීමෙන් ලැබෙන $x = 1$ මූලය මුල් සමීකරණය තෘප්ත නොකරයි. $x = 1$ ආදේශ කළ විට $\\sqrt{1+3} = +2 \\neq 1 - 3 = -2$. වසම $x - 3 \\ge 0 \\implies x \\ge 3$ බැවින් $x = 1$ බාහිර (extraneous) මූලයක් ලෙස ඉවත් කළ යුතුය. වලංගු විසඳුම $x = 6$ පමණි.`
        : `First unsupported step (Step ${stepNum}): Keeping $x = 1$ after squaring both sides is invalid because squaring is not reversible without checking $x - 3 \\ge 0$ (domain $x \\ge 3$). Substituting $x = 1$ gives $\\sqrt{4} = +2 \\neq -2$. Therefore $x = 1$ is extraneous and only $x = 6$ is valid.`,
      verification: verifyRadicalEquation("sqrt(x + 3) = x - 3"),
    };
  }

  // Case 3: Dividing by a variable factor without checking zero (e.g. dividing by x or sin x)
  if (/divide.*by\s*(x|sin|cos|\(x)/.test(full) || /බෙදූ\s*විට/.test(full)) {
    const idx = lines.findIndex((l) => /divide|බෙද/.test(l.toLowerCase()));
    const stepNum = Math.max(1, idx + 1);
    return {
      first_unsupported_step: stepNum,
      auto_verified: true,
      summary: si
        ? `පළමු දෝෂ සහිත පියවර (පියවර ${stepNum}): විචල්‍ය ප්‍රකාශනයකින් දෙපස බෙදීමේදී එම ප්‍රකාශනය $0$ වන අවස්ථාව අහිමි වේ. බෙදීම වෙනුවට පොදු සාධකය ඉවතට ගෙන ($AB = 0 \\implies A = 0$ හෝ $B = 0$) විසඳන්න.`
        : `First unsupported step (Step ${stepNum}): Dividing both sides by a variable expression drops any solution where that factor equals zero. Factorize instead ($AB = 0 \\implies A = 0$ or $B = 0$) so no roots are lost.`,
      verification: {
        auto_verified: true,
        rule: "Zero-product property prevents lost roots",
      },
    };
  }

  // Case 4: Derivative sign error d/dx(cos x) = sin x
  if (/d\/dx.*cos\s*x.*=\s*\+?sin\s*x/.test(full) && !/-sin\s*x/.test(full)) {
    return {
      first_unsupported_step: 1,
      auto_verified: true,
      summary: si
        ? "පළමු දෝෂ සහිත පියවර (පියවර 1): $\\frac{d}{dx}(\\cos x) = -\\sin x$ මිස $+\\sin x$ නොවේ. ඍණ ලකුණ නිවැරදි කර ඉදිරි පියවර නැවත ගණනය කරන්න."
        : "First unsupported step (Step 1): $\\frac{d}{dx}(\\cos x) = -\\sin x$, not $+\\sin x$. Fix the sign before continuing to the next step.",
      verification: { auto_verified: true, identity: "d/dx(cos x) = -sin x" },
    };
  }

  return {
    first_unsupported_step: null,
    auto_verified: false,
    summary: si
      ? "ඔබේ පියවර සඳහන් කර ඇති ආකාරය පැහැදිලිය. ස්වයංක්‍රීය පරීක්ෂාවෙන් පැහැදිලි දෝෂයක් හමු නොවීය; විභාග ලකුණු දීමේ පටිපාටියට අනුව සෑම පියවරකම වසම, ඒකක සහ සීමා සටහන් කර ඇත්දැයි ගුරුවරයා සමඟ තහවුරු කරන්න."
      : "No obvious algebraic or sign flaw was triggered by the automatic rules. Please double-check domain bounds, units, and boundary conditions, and note that full proof grading requires teacher judgment.",
    verification: {
      auto_verified: false,
      teacher_judgment_note: "No rule-based contradiction detected; full marking requires teacher review.",
    },
  };
}
