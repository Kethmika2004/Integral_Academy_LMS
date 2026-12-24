// Integral Academy — 32 Genuinely Distinct Applied Mathematics Parameterised Templates
// + 8 Hand-Crafted Curated / Sunday Supreme Applied Challenges
// + 12 Reserved Emergency Fallback Questions (6 Pure, 6 Applied)
// Every question includes bilingual EN/SI prompts, 3 progressive hints, 9-section worked solution,
// non-leaking SVG diagram specification where applicable, and an independent physics/numerical verifier.

import { fracStr, fracTex, gcd, simpsonIntegrate } from "./math-templates-pure.mjs";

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

export const APPLIED_TEMPLATES = [
  // 1. Rectilinear Motion (SUVAT — Two-Stage Braking & Reaction Time)
  {
    id: "app-rectilinear-suvat-distance",
    version: "1.0",
    subject: "applied",
    chapter: "Rectilinear Motion",
    subtopic: "Uniform Deceleration & Stopping Distance",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const u = pick(rng, [12, 16, 20, 24, 28]);
      const a = pick(rng, [2, 4]);
      const tReact = pick(rng, [0.5, 1]);
      // Total stopping distance = u*tReact + u^2 / (2a)
      const sBrake = (u * u) / (2 * a);
      const sTotal = u * tReact + sBrake;
      return {
        title_en: "Two-Stage Stopping Distance",
        title_si: "අදියර දෙකේ නැවැත්වීමේ දුර",
        prompt_en: `A car travels along a straight horizontal road at a constant speed of $${u}\\text{ m s}^{-1}$. The driver sees an obstacle and reacts after $${tReact}\\text{ s}$, then applies the brakes to produce a uniform deceleration of $${a}\\text{ m s}^{-2}$ until rest. Find the total distance travelled from the moment the obstacle is seen until the car stops (in $\\text{m}$).`,
        prompt_si: `සරල තිරස් මාර්ගයක $${u}\\text{ m s}^{-1}$ නියත ප්‍රවේගයකින් ධාවනය වන මෝටර් රථයක රියැදුරු බාධකයක් දැක $${tReact}\\text{ s}$ ක ප්‍රතික්‍රියා කාලයකට පසු තිරිංග යොදයි. තිරිංග යෙදීමෙන් $${a}\\text{ m s}^{-2}$ ඒකාකාර මන්දනයකින් රථය නිශ්චලතාවට පත්වේ නම්, බාධකය දුටු මොහොතේ සිට රථය නැවතෙන තෙක් ගමන් කළ මුළු දුර ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `u = ${u}\\text{ m s}^{-1}, \\quad t_r = ${tReact}\\text{ s}, \\quad a = -${a}\\text{ m s}^{-2}, \\quad v = 0`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(sTotal),
        accepted_forms: [String(sTotal), `${sTotal} m`],
        tolerance: 1e-6,
        assumptions_en: "Motion is along a straight horizontal road; speed is constant during the reaction interval.",
        assumptions_si: "චලිතය සරල තිරස් මාර්ගයක් ඔස්සේ සිදුවේ; ප්‍රතික්‍රියා කාලය තුළ ප්‍රවේගය නියත වේ.",
        hints: makeHints(
          "Separate the motion into two phases: constant velocity during reaction time, followed by uniform deceleration.",
          "චලිතය අදියර දෙකකට වෙන් කරන්න: ප්‍රතික්‍රියා කාලය තුළ නියත ප්‍රවේග චලිතය සහ ඉන්පසු ඒකාකාර මන්දනය.",
          "Use $s_1 = u t_r$ for the first stage and $v^2 = u^2 + 2as_2$ for the braking stage.",
          "පළමු අදියරට $s_1 = u t_r$ සහ තිරිංග අදියරට $v^2 = u^2 + 2as_2$ භාවිත කරන්න.",
          `Compute $s_1 = ${u} \\times ${tReact}$ and solve $0 = ${u}^2 - 2(${a})s_2$.`,
          `$s_1 = ${u} \\times ${tReact}$ ගණනය කර $0 = ${u}^2 - 2(${a})s_2$ විසඳන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "We must sum the reaction distance and the braking distance.",
          concept_en: "Uniform velocity $s_1 = ut_r$ and uniformly accelerated motion $v^2 = u^2 + 2as_2$.",
          method_en: "Compute each phase separately and add.",
          steps_en: `1. Reaction phase: $s_1 = ${u}(${tReact}) = ${u * tReact}\\text{ m}$.\n2. Braking phase: $0 = ${u}^2 - 2(${a})s_2 \\Rightarrow s_2 = \\frac{${u * u}}{${2 * a}} = ${sBrake}\\text{ m}$.\n3. Total distance: $s = s_1 + s_2 = ${sTotal}\\text{ m}$.`,
          final_answer_en: `$${sTotal}\\text{ m}$`,
          verification_en: `Braking time is $t_b = u/a = ${u / a}\\text{ s}$; trapezoid area on $v$-$t$ graph gives $\\frac{1}{2}(${tReact} + ${tReact + u / a})(${u}) = ${sTotal}\\text{ m}$.`,
          common_mistakes_en: "Forgetting to include the distance travelled during the reaction time.",
          takeaway_en: "Always break piecewise-acceleration problems into distinct kinematic intervals.",
        }),
        independentVerify: (val) => {
          const tBrake = u / a;
          const numDist = u * tReact + simpsonIntegrate((t) => u - a * t, 0, tBrake, 200);
          return Math.abs(numDist - val) < 1e-6;
        },
      };
    },
  },

  // 2. Velocity-Time Graph (Trapezoid + Triangle Signed Displacement)
  {
    id: "app-vt-graph-displacement",
    version: "1.0",
    subject: "applied",
    chapter: "Velocity-Time Graphs",
    subtopic: "Area Under Piecewise v-t Graph",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 7,
    build(rng) {
      const vMax = pick(rng, [10, 12, 15, 18, 20]);
      const t1 = pick(rng, [4, 6, 8]);
      const tConst = pick(rng, [6, 8, 10]);
      const tDecel = pick(rng, [4, 6]);
      const t2 = t1 + tConst;
      const t3 = t2 + tDecel;
      const dist = 0.5 * vMax * (tConst + t3);
      return {
        title_en: "Total Distance from a Velocity-Time Graph",
        title_si: "ප්‍රවේග-කාල ප්‍රස්තාරයෙන් මුළු දුර සෙවීම",
        prompt_en: `A train starts from rest and accelerates uniformly for $${t1}\\text{ s}$ to reach $${vMax}\\text{ m s}^{-1}$, maintains this speed until $t = ${t2}\\text{ s}$, and then decelerates uniformly to rest at $t = ${t3}\\text{ s}$. Using the velocity-time graph, find the total distance travelled in metres.`,
        prompt_si: `නිශ්චලතාවෙන් ඇරඹෙන දුම්රියක් $${t1}\\text{ s}$ ක් ඒකාකාරව ත්වරණය වී $${vMax}\\text{ m s}^{-1}$ ප්‍රවේගයට පත්ව, $t = ${t2}\\text{ s}$ දක්වා නියත ප්‍රවේගයෙන් ගමන් කර, $t = ${t3}\\text{ s}$ දී ඒකාකාර මන්දනයකින් නවතී. ප්‍රවේග-කාල ප්‍රස්තාරය ඇසුරෙන් ගමන් කළ මුළු දුර මීටර් වලින් සොයන්න.`,
        equation_latex: `v(0) = 0, \\quad v(${t1}) = v(${t2}) = ${vMax}\\text{ m s}^{-1}, \\quad v(${t3}) = 0`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(dist),
        accepted_forms: [String(dist), `${dist} m`],
        diagram_spec: {
          kind: "vt_graph",
          title_en: "Velocity-Time Graph of the Train",
          title_si: "දුම්රියේ ප්‍රවේග-කාල ප්‍රස්තාරය",
          points: [[0, 0], [t1, vMax], [t2, vMax], [t3, 0]],
          xLabel: "t (s)",
          yLabel: "v (m/s)",
          alt_en: `Trapezoidal velocity-time graph rising from (0,0) to (${t1},${vMax}), horizontal to (${t2},${vMax}), and falling to (${t3},0).`,
          alt_si: `(0,0) සිට (${t1},${vMax}) දක්වා ඉහළ ගොස් (${t2},${vMax}) දක්වා තිරස්ව ගමන් කර (${t3},0) දක්වා පහළ බසින ත්‍රපීසියම් ප්‍රවේග-කාල ප්‍රස්තාරය.`,
        },
        assumptions_en: "Motion is rectilinear and unidirectional ($v \\ge 0$).",
        assumptions_si: "චලිතය ඒකදිශානති සරල රේඛීය චලිතයකි ($v \\ge 0$).",
        hints: makeHints(
          "The area bounded between a velocity-time graph and the time axis represents displacement.",
          "ප්‍රවේග-කාල ප්‍රස්තාරය සහ කාල අක්ෂය අතර වර්ගඵලය විස්ථාපනය නිරූපණය කරයි.",
          "The shape is a trapezium with parallel sides equal to the constant-speed duration and the total journey time.",
          "මෙම හැඩය ත්‍රපීසියමකි; සමාන්තර පාද දෙක නියත ප්‍රවේග කාලය සහ මුළු කාලය වේ.",
          `Apply $\\text{Area} = \\frac{1}{2}(a + b)h$ with $a = ${tConst}$, $b = ${t3}$, $h = ${vMax}$.`,
          `$a = ${tConst}$, $b = ${t3}$, $h = ${vMax}$ සඳහා $\\text{වර්ගඵලය} = \\frac{1}{2}(a + b)h$ යොදන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find the total area under the trapezoidal $v$-$t$ graph.",
          concept_en: "Displacement equals $\\int_0^T v(t)\\,dt$, the area of the trapezium.",
          method_en: "Use the trapezium area formula $\\frac{1}{2}(\\text{sum of parallel sides}) \\times \\text{height}$.",
          steps_en: `1. Top parallel side: $t_2 - t_1 = ${t2} - ${t1} = ${tConst}\\text{ s}$.\n2. Bottom parallel side: $t_3 = ${t3}\\text{ s}$.\n3. Area: $s = \\frac{1}{2}(${tConst} + ${t3})(${vMax}) = ${dist}\\text{ m}$.`,
          final_answer_en: `$${dist}\\text{ m}$`,
          verification_en: `Summing 3 pieces: $\\frac{1}{2}(${t1})(${vMax}) + (${tConst})(${vMax}) + \\frac{1}{2}(${tDecel})(${vMax}) = ${0.5 * t1 * vMax} + ${tConst * vMax} + ${0.5 * tDecel * vMax} = ${dist}\\text{ m}$.`,
          common_mistakes_en: "Using $t_2$ instead of $t_2 - t_1$ as the length of the top parallel side.",
          takeaway_en: "A velocity-time graph turns three SUVAT equations into a single geometry calculation.",
        }),
        independentVerify: (val) => {
          const pieceSum = 0.5 * t1 * vMax + tConst * vMax + 0.5 * tDecel * vMax;
          return Math.abs(pieceSum - val) < 1e-6;
        },
      };
    },
  },

  // 3. Displacement-Time Graph (Quadratic s(t) Instantaneous Velocity & Rest)
  {
    id: "app-st-graph-turnaround",
    version: "1.0",
    subject: "applied",
    chapter: "Displacement-Time Graphs",
    subtopic: "Instantaneous Velocity & Total Distance with Reversal",
    difficulties: ["medium", "hard"],
    estimated_minutes: 9,
    build(rng) {
      const a = pick(rng, [1, 2, 3]);
      const tPeak = pick(rng, [2, 3, 4]);
      const tEnd = tPeak + pick(rng, [2, 3]);
      // s(t) = 2*a*tPeak*t - a*t^2 -> v(t) = 2*a*(tPeak - t), stops at t = tPeak
      // Max displacement = a * tPeak^2
      // s(tEnd) = a*tEnd*(2*tPeak - tEnd)
      // Total distance = s(tPeak) + (s(tPeak) - s(tEnd)) = 2*s(tPeak) - s(tEnd)
      const b = 2 * a * tPeak;
      const sPeak = a * tPeak * tPeak;
      const sEnd = b * tEnd - a * tEnd * tEnd;
      const totalDist = 2 * sPeak - sEnd;
      return {
        title_en: "Total Distance When Motion Reverses",
        title_si: "චලිත දිශාව මාරු වන විට මුළු දුර",
        prompt_en: `A particle moves along a straight line such that its displacement $s$ (in metres) at time $t$ seconds is given by $s(t) = ${b}t - ${a === 1 ? "" : a}t^2$ for $0 \\le t \\le ${tEnd}$. Find the total distance travelled by the particle during this interval (in $\\text{m}$).`,
        prompt_si: `සරල රේඛාවක් ඔස්සේ චලනය වන අංශුවක $t$ තත්පරයකදී විස්ථාපනය $s(t) = ${b}t - ${a === 1 ? "" : a}t^2$ ($0 \\le t \\le ${tEnd}$) මගින් දෙනු ලැබේ. මෙම කාලාන්තරය තුළ අංශුව ගමන් කළ මුළු දුර ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `s(t) = ${b}t - ${a === 1 ? "" : a}t^2, \\quad 0 \\le t \\le ${tEnd}`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(totalDist),
        accepted_forms: [String(totalDist), `${totalDist} m`],
        diagram_spec: {
          kind: "st_graph",
          title_en: "Displacement-Time Curve",
          title_si: "විස්ථාපන-කාල වක්‍රය",
          a: -a,
          b,
          c: 0,
          tMax: tEnd,
          tPeak,
          alt_en: `Parabolic displacement-time graph rising from t=0 to a maximum at t=${tPeak} and decreasing until t=${tEnd}.`,
          alt_si: `t=0 සිට t=${tPeak} දී උපරිමයකට ගොස් t=${tEnd} දක්වා අඩුවන පරාවලයික විස්ථාපන-කාල ප්‍රස්තාරය.`,
        },
        assumptions_en: "Distance is the total path length, accounting for any reversal of direction.",
        assumptions_si: "දුර යනු චලිත දිශාව වෙනස් වීමද සැලකිල්ලට ගත් මුළු පථ දිගයි.",
        hints: makeHints(
          "Distance differs from displacement whenever the velocity $v(t) = ds/dt$ changes sign inside the time interval.",
          "$v(t) = ds/dt$ හි ලකුණ වෙනස් වන විට මුළු දුර සහ විස්ථාපනය වෙනස් වේ.",
          "Find the instant of instantaneous rest by solving $ds/dt = 0$, then sum $|s(t_{\\text{rest}}) - s(0)| + |s(t_{\\text{end}}) - s(t_{\\text{rest}})|$.",
          "$ds/dt = 0$ විසඳා ක්ෂණික නිශ්චලතා මොහොත සොයා, ගමන් කළ කොටස් දෙකේ දුර එකතු කරන්න.",
          `Differentiate: $v(t) = ${b} - ${2 * a}t = 0$.`,
          `අවකලනය කරන්න: $v(t) = ${b} - ${2 * a}t = 0$.`,
        ),
        solution: makeSolution({
          understanding_en: "Calculate total path length from $t = 0$ to $t = " + tEnd + "$, including the return journey.",
          concept_en: "Total distance $= \\int_0^{T} |v(t)|\\,dt$.",
          method_en: "Locate where $v(t) = 0$ and add forward and backward path segments.",
          steps_en: `1. $v(t) = \\frac{ds}{dt} = ${b} - ${2 * a}t = 0 \\Rightarrow t = ${tPeak}\\text{ s}$.\n2. Forward distance: $s(${tPeak}) - s(0) = ${sPeak}\\text{ m}$.\n3. Position at $t = ${tEnd}$: $s(${tEnd}) = ${sEnd}\\text{ m}$.\n4. Return distance: $|${sEnd} - ${sPeak}| = ${sPeak - sEnd}\\text{ m}$.\n5. Total distance $= ${sPeak} + ${sPeak - sEnd} = ${totalDist}\\text{ m}$.`,
          final_answer_en: `$${totalDist}\\text{ m}$`,
          verification_en: `Direct numerical integration $\\int_0^{${tEnd}} |${b} - ${2 * a}t|\\,dt = ${totalDist}$.`,
          common_mistakes_en: "Computing only $s(" + tEnd + ") - s(0) = " + sEnd + "\\text{ m}$, which is net displacement rather than distance.",
          takeaway_en: "Always check for $v(t) = 0$ inside $(t_1, t_2)$ before answering a distance question.",
        }),
        independentVerify: (val) => {
          const numDist = simpsonIntegrate((t) => Math.abs(b - 2 * a * t), 0, tEnd, 400);
          return Math.abs(numDist - val) < 1e-4;
        },
      };
    },
  },

  // 4. Acceleration-Time Graph (Velocity Change from Piecewise a-t)
  {
    id: "app-at-graph-velocity",
    version: "1.0",
    subject: "applied",
    chapter: "Acceleration-Time Graphs",
    subtopic: "Change in Velocity via Signed Area",
    difficulties: ["medium"],
    estimated_minutes: 7,
    build(rng) {
      const u0 = pick(rng, [2, 4, 5, 6]);
      const a1 = pick(rng, [4, 6, 8]);
      const t1 = pick(rng, [4, 6]);
      const a2 = pick(rng, [-2, -4]);
      const dt2 = pick(rng, [4, 6]);
      const t2 = t1 + dt2;
      // Triangular ramp up 0->t1 to a1 (area = 0.5*t1*a1), then constant a2 from t1->t2 (area = a2*dt2)
      const vFinal = u0 + 0.5 * t1 * a1 + a2 * dt2;
      return {
        title_en: "Final Velocity from an Acceleration-Time Graph",
        title_si: "ත්වරණ-කාල ප්‍රස්තාරයෙන් අවසාන ප්‍රවේගය",
        prompt_en: `A particle starts with initial velocity $u = ${u0}\\text{ m s}^{-1}$ at $t = 0$. Its acceleration increases linearly from $0$ to $${a1}\\text{ m s}^{-2}$ over $0 \\le t \\le ${t1}\\text{ s}$, and then stays constant at $${a2}\\text{ m s}^{-2}$ over $${t1} < t \\le ${t2}\\text{ s}$. Find the velocity of the particle at $t = ${t2}\\text{ s}$ (in $\\text{m s}^{-1}$).`,
        prompt_si: `$t = 0$ දී $u = ${u0}\\text{ m s}^{-1}$ ආරම්භක ප්‍රවේගයකින් චලනය අරඹන අංශුවක ත්වරණය $0 \\le t \\le ${t1}\\text{ s}$ තුළ $0$ සිට $${a1}\\text{ m s}^{-2}$ දක්වා රේඛීයව වැඩි වී, $${t1} < t \\le ${t2}\\text{ s}$ තුළ $${a2}\\text{ m s}^{-2}$ හි නියතව පවතී. $t = ${t2}\\text{ s}$ දී අංශුවේ ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.`,
        equation_latex: `v(${t2}) = u + \\int_0^{${t2}} a(t)\\,dt`,
        answer_type: "unit_numeric",
        required_unit: "m/s",
        answer_key: String(vFinal),
        accepted_forms: [String(vFinal), `${vFinal} m/s`, `${vFinal} m s^-1`],
        diagram_spec: {
          kind: "at_graph",
          title_en: "Piecewise Acceleration-Time Graph",
          title_si: "ඛණ්ඩශ ත්වරණ-කාල ප්‍රස්තාරය",
          t1,
          a1,
          t2,
          a2,
          alt_en: `Acceleration-time graph rising linearly from (0,0) to (${t1},${a1}) then stepping to constant ${a2} from t=${t1} to t=${t2}.`,
          alt_si: `(0,0) සිට (${t1},${a1}) දක්වා රේඛීයව වැඩි වී, t=${t1} සිට t=${t2} දක්වා ${a2} නියත අගයක පවතින ත්වරණ-කාල ප්‍රස්තාරය.`,
        },
        assumptions_en: "Velocity changes continuously across the step in acceleration.",
        assumptions_si: "ත්වරණයේ හදිසි වෙනස හරහා ප්‍රවේගය සන්තතිකව වෙනස් වේ.",
        hints: makeHints(
          "The signed area under an acceleration-time graph gives the change in velocity $\\Delta v = v - u$.",
          "ත්වරණ-කාල ප්‍රස්තාරය යට ලකුණු සහිත වර්ගඵලය ප්‍රවේග වෙනස $\\Delta v = v - u$ ලබා දෙයි.",
          "Add the positive triangle area and the negative rectangle area, then add the initial velocity $u$.",
          "ධන ත්‍රිකෝණ වර්ගඵලය සහ සෘණ සෘජුකෝණාස්‍ර වර්ගඵලය එකතු කර ආරම්භක ප්‍රවේගය $u$ එකතු කරන්න.",
          `Evaluate $\\Delta v = \\frac{1}{2}(${t1})(${a1}) + (${dt2})(${a2})$.`,
          `$\\Delta v = \\frac{1}{2}(${t1})(${a1}) + (${dt2})(${a2})$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute the signed area under $a(t)$ and add it to $u$.",
          concept_en: "$v(T) = u + \\int_0^T a(t)\\,dt$.",
          method_en: "Triangle area for $[0, t_1]$ plus signed rectangle area for $[t_1, t_2]$.",
          steps_en: `1. Area 1 (triangle): $\\frac{1}{2}(${t1})(${a1}) = ${0.5 * t1 * a1}\\text{ m s}^{-1}$.\n2. Area 2 (rectangle): $(${dt2})(${a2}) = ${dt2 * a2}\\text{ m s}^{-1}$.\n3. Final velocity: $v(${t2}) = ${u0} + ${0.5 * t1 * a1} + (${dt2 * a2}) = ${vFinal}\\text{ m s}^{-1}$.`,
          final_answer_en: `$${vFinal}\\text{ m s}^{-1}$`,
          verification_en: "Exact integration of the piecewise linear function confirms the result.",
          common_mistakes_en: "Forgetting to add the initial velocity $u$ or taking absolute value of negative acceleration.",
          takeaway_en: "The area under $a$-$t$ gives $\\Delta v$, never $v$ itself unless $u = 0$.",
        }),
        independentVerify: (val) => {
          const dv1 = simpsonIntegrate((t) => (a1 / t1) * t, 0, t1, 100);
          const dv2 = simpsonIntegrate(() => a2, t1, t2, 100);
          return Math.abs(u0 + dv1 + dv2 - val) < 1e-6;
        },
      };
    },
  },

  // 5. Relative Velocity (River Crossing Shortest-Path Time)
  {
    id: "app-relative-velocity-river",
    version: "1.0",
    subject: "applied",
    chapter: "Relative Velocity",
    subtopic: "Crossing a Flowing River Directly Opposite",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      // Pythagorean triples (vRiver, vPerp, vBoat): (3,4,5), (6,8,10), (5,12,13)
      const [vRiver, vPerp, vBoat] = pick(rng, [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
      ]);
      const mult = pick(rng, [10, 15, 20, 25]);
      const width = vPerp * mult;
      const timeSec = width / vPerp;
      return {
        title_en: "Direct River Crossing Time",
        title_si: "ගංගාවක් කෙළින්ම තරණය කිරීමේ කාලය",
        prompt_en: `A river of uniform width $${width}\\text{ m}$ flows at $${vRiver}\\text{ m s}^{-1}$. A motorboat capable of moving at $${vBoat}\\text{ m s}^{-1}$ in still water steers upstream at an angle so that it reaches the point directly opposite its starting point on the other bank. Find the crossing time (in seconds).`,
        prompt_si: `පළල $${width}\\text{ m}$ වූ ගංගාවක් $${vRiver}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ගලා බසී. නිශ්චල ජලයේ $${vBoat}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ගමන් කළ හැකි බෝට්ටුවක් ආරම්භක ලක්ෂ්‍යයට හරියටම ඉදිරියෙන් ඇති අනෙක් ඉවුරේ ලක්ෂ්‍යයට ළඟා වන සේ උඩුගං බලා පදවයි. ගංගාව තරණය කිරීමට ගතවන කාලය (තත්පර වලින්) සොයන්න.`,
        equation_latex: `v_{\\text{boat/water}} = ${vBoat}\\text{ m s}^{-1}, \\quad v_{\\text{water}} = ${vRiver}\\text{ m s}^{-1}, \\quad d = ${width}\\text{ m}`,
        answer_type: "unit_numeric",
        required_unit: "s",
        answer_key: String(timeSec),
        accepted_forms: [String(timeSec), `${timeSec} s`],
        diagram_spec: {
          kind: "vector_addition",
          title_en: "Velocity Triangle for Direct River Crossing",
          title_si: "ගංගා තරණ ප්‍රවේග ත්‍රිකෝණය",
          ax: -vRiver,
          ay: vPerp,
          bx: vRiver,
          by: 0,
          labelA: `v_b = ${vBoat}`,
          labelB: `v_w = ${vRiver}`,
          labelR: "v_net",
          alt_en: `Right-angled velocity triangle showing boat velocity ${vBoat} directed upstream, river velocity ${vRiver} downstream, and net velocity perpendicular to banks.`,
          alt_si: `බෝට්ටු ප්‍රවේගය ${vBoat}, ගංගා ප්‍රවේගය ${vRiver} සහ ඉවුරට ලම්බක සම්ප්‍රයුක්ත ප්‍රවේගය දක්වන සෘජුකෝණී ප්‍රවේග ත්‍රිකෝණය.`,
        },
        assumptions_en: "River banks are parallel and current speed is uniform across the river.",
        assumptions_si: "ගං ඉවුරු සමාන්තර වන අතර ගංගාවේ ජල ප්‍රවේගය ඒකාකාර වේ.",
        hints: makeHints(
          "To cross directly opposite, the upstream component of the boat's velocity must exactly cancel the river current.",
          "කෙළින්ම ඉදිරියට යාමට බෝට්ටු ප්‍රවේගයේ උඩුගං සංරචකය ගංගා ප්‍රවේගය හරියටම නිෂ්ප්‍රභ කළ යුතුය.",
          "The boat velocity, river velocity, and resultant velocity perpendicular to the bank form a right-angled triangle.",
          "බෝට්ටු ප්‍රවේගය, ගංගා ප්‍රවේගය සහ සම්ප්‍රයුක්ත ප්‍රවේගය සෘජුකෝණී ත්‍රිකෝණයක් සාදයි.",
          `Find $v_{\\perp} = \\sqrt{${vBoat}^2 - ${vRiver}^2}$, then divide the width $${width}$ by $v_{\\perp}$.`,
          `$v_{\\perp} = \\sqrt{${vBoat}^2 - ${vRiver}^2}$ සොයා, ගංගාවේ පළල $${width}$ එයින් බෙදන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Determine the resultant speed perpendicular to the bank and divide the river width by it.",
          concept_en: "$\\mathbf{v}_{\\text{boat}} = \\mathbf{v}_{\\text{boat/water}} + \\mathbf{v}_{\\text{water}}$.",
          method_en: "Apply Pythagoras to the right-angled velocity triangle.",
          steps_en: `1. Cancel drift: $v_b \\sin\\theta = ${vRiver}$.\n2. Perpendicular speed: $v_{\\perp} = \\sqrt{${vBoat}^2 - ${vRiver}^2} = ${vPerp}\\text{ m s}^{-1}$.\n3. Crossing time: $t = \\frac{${width}}{${vPerp}} = ${timeSec}\\text{ s}$.`,
          final_answer_en: `$${timeSec}\\text{ s}$`,
          verification_en: `Checking components: $(${vRiver})^2 + (${vPerp})^2 = ${vRiver * vRiver + vPerp * vPerp} = ${vBoat * vBoat}$.`,
          common_mistakes_en: "Dividing the width by the still-water speed instead of the perpendicular resultant speed.",
          takeaway_en: "Shortest-path crossing is slower than shortest-time crossing because part of the speed fights the current.",
        }),
        independentVerify: (val) => {
          const theta = Math.asin(vRiver / vBoat);
          const vAcross = vBoat * Math.cos(theta);
          return Math.abs(width / vAcross - val) < 1e-6;
        },
      };
    },
  },

  // 6. Relative Velocity (Closest Approach of Two Ships)
  {
    id: "app-relative-closest-approach",
    version: "1.0",
    subject: "applied",
    chapter: "Relative Velocity",
    subtopic: "Shortest Distance Between Two Moving Particles",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 11,
    build(rng) {
      // Ship A at (0,0) moving East at vA; Ship B at (0, d) moving South at vB?
      // Better: A starts at (d, 0) moving West at vA; B starts at (0, 0) moving North at vB.
      // Relative position r_B - r_A = (-d + vA*t, vB*t).
      // Closest distance = d * vB / sqrt(vA^2 + vB^2)! Use Pythagorean triple!
      const [vA, vB, vRel] = pick(rng, [
        [3, 4, 5],
        [4, 3, 5],
        [5, 12, 13],
        [8, 6, 10],
      ]);
      const k = pick(rng, [2, 3, 4, 5]);
      const d = vRel * k; // km
      const dMin = (d * vB) / vRel;
      return {
        title_en: "Shortest Distance Between Two Ships",
        title_si: "නැව් දෙකක් අතර කෙටිම දුර",
        prompt_en: `At noon, ship $A$ is $${d}\\text{ km}$ due East of ship $B$. Ship $A$ sails due West at $${vA}\\text{ km h}^{-1}$ while ship $B$ sails due North at $${vB}\\text{ km h}^{-1}$. Find the shortest distance between the two ships during their subsequent motion (in $\\text{km}$).`,
        prompt_si: `මධ්‍යාහ්නයේදී $A$ නැව $B$ නැවට කෙළින්ම නැගෙනහිරින් $${d}\\text{ km}$ දුරින් පිහිටයි. $A$ නැව $${vA}\\text{ km h}^{-1}$ ප්‍රවේගයෙන් බටහිරටත්, $B$ නැව $${vB}\\text{ km h}^{-1}$ ප්‍රවේගයෙන් උතුරටත් යාත්‍රා කරයි. පසුකාලීන චලිතයේදී නැව් දෙක අතර පවතින කෙටිම දුර ($\\text{km}$ වලින්) සොයන්න.`,
        equation_latex: `\\mathbf{r}_A(0) = (${d}, 0)\\text{ km}, \\; \\mathbf{v}_A = (-${vA}, 0), \\; \\mathbf{v}_B = (0, ${vB})`,
        answer_type: "unit_numeric",
        required_unit: "km",
        answer_key: String(dMin),
        accepted_forms: [String(dMin), `${dMin} km`],
        assumptions_en: "Both ships maintain constant velocities on a flat sea surface.",
        assumptions_si: "නැව් දෙකම සමතලා මුහුදු පෘෂ්ඨයක නියත ප්‍රවේග පවත්වා ගනී.",
        hints: makeHints(
          "Work in the rest frame of ship $A$ by subtracting $\\mathbf{v}_A$ from $\\mathbf{v}_B$.",
          "$A$ නැවට සාපේක්ෂව $B$ නැවේ ප්‍රවේගය $\\mathbf{v}_{B/A} = \\mathbf{v}_B - \\mathbf{v}_A$ භාවිත කරන්න.",
          "The shortest distance is the perpendicular distance from $A$ to the line of relative motion of $B$.",
          "කෙටිම දුර යනු $A$ සිට $B$ හි සාපේක්ෂ චලිත රේඛාවට ඇති ලම්බ දුරයි.",
          `$\\mathbf{v}_{B/A} = (${vA}, ${vB})$ has speed $${vRel}\\text{ km h}^{-1}$ and angle $\\alpha$ with $\\sin\\alpha = ${vB}/${vRel}$.`,
          `$\\mathbf{v}_{B/A} = (${vA}, ${vB})$ හි විශාලත්වය $${vRel}\\text{ km h}^{-1}$ වන අතර $\\sin\\alpha = ${vB}/${vRel}$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: "Minimize the separation $|\\mathbf{r}_B(t) - \\mathbf{r}_A(t)|$ over $t \\ge 0$.",
          concept_en: "Relative velocity $\\mathbf{v}_{B/A} = \\mathbf{v}_B - \\mathbf{v}_A$ reduces a two-body problem to a point-to-line distance.",
          method_en: "Compute $\\mathbf{v}_{B/A}$ and project the initial separation perpendicular to it.",
          steps_en: `1. $\\mathbf{v}_{B/A} = (${vA}, ${vB})$, so $|\\mathbf{v}_{B/A}| = \\sqrt{${vA}^2 + ${vB}^2} = ${vRel}\\text{ km h}^{-1}$.\n2. Angle $\\alpha$ made by $\\mathbf{v}_{B/A}$ North of East satisfies $\\sin\\alpha = \\frac{${vB}}{${vRel}}$.\n3. Closest distance: $d_{\\min} = ${d}\\sin\\alpha = ${d} \\times \\frac{${vB}}{${vRel}} = ${dMin}\\text{ km}$.`,
          final_answer_en: `$${dMin}\\text{ km}$`,
          verification_en: `Minimizing $D^2(t) = (${d} - ${vA}t)^2 + (${vB}t)^2$ directly by calculus gives $t^* = \\frac{${d * vA}}{${vRel * vRel}}$ and $D(t^*) = ${dMin}\\text{ km}$.`,
          common_mistakes_en: "Using $\\cos\\alpha$ instead of $\\sin\\alpha$ or adding velocities with the wrong sign.",
          takeaway_en: "Both relative-velocity geometry and minimizing $D^2(t)$ give a great double-check.",
        }),
        independentVerify: (val) => {
          const tStar = (d * vA) / (vA * vA + vB * vB);
          const distCalc = Math.hypot(d - vA * tStar, vB * tStar);
          return tStar > 0 && Math.abs(distCalc - val) < 1e-6;
        },
      };
    },
  },

  // 7. Projectiles (Horizontal Range & Maximum Height Relation)
  {
    id: "app-projectile-range-height",
    version: "1.0",
    subject: "applied",
    chapter: "Projectiles",
    subtopic: "Range, Maximum Height & Launch Speed",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      // Choose sin(alpha)=3/5, cos(alpha)=4/5 or sin=4/5, cos=3/5, g=10
      const [sinN, cosN] = pick(rng, [[3, 4], [4, 3]]);
      const u = pick(rng, [25, 50, 75]);
      const g = 10;
      const uy = (u * sinN) / 5;
      const ux = (u * cosN) / 5;
      const tFlight = (2 * uy) / g;
      const range = ux * tFlight;
      return {
        title_en: "Horizontal Range of a Projectile",
        title_si: "ප්‍රක්ෂිප්තයක තිරස් පරාසය",
        prompt_en: `A particle is projected from level horizontal ground with speed $${u}\\text{ m s}^{-1}$ at an angle $\\alpha$ above the horizontal, where $\\sin\\alpha = \\frac{${sinN}}{5}$ and $\\cos\\alpha = \\frac{${cosN}}{5}$. Taking $g = 10\\text{ m s}^{-2}$, find the horizontal range of the projectile (in $\\text{m}$).`,
        prompt_si: `තිරස් සමතලා බිමකින් අංශුවක් තිරසට ඉහළින් $\\sin\\alpha = \\frac{${sinN}}{5}$ සහ $\\cos\\alpha = \\frac{${cosN}}{5}$ වන $\\alpha$ කෝණයකින් $${u}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ප්‍රක්ෂේපණය කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන ප්‍රක්ෂිප්තයේ තිරස් පරාසය ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `u = ${u}\\text{ m s}^{-1}, \\quad \\sin\\alpha = \\frac{${sinN}}{5}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(range),
        accepted_forms: [String(range), `${range} m`],
        diagram_spec: {
          kind: "projectile",
          title_en: "Projectile Trajectory on Horizontal Ground",
          title_si: "තිරස් පොළොව මත ප්‍රක්ෂිප්ත පථය",
          u,
          angleDeg: Math.round((Math.asin(sinN / 5) * 180) / Math.PI),
          alt_en: `Parabolic trajectory launched from origin at speed ${u} m/s with angle alpha above horizontal.`,
          alt_si: `ආරම්භක ලක්ෂ්‍යයෙන් ${u} m/s ප්‍රවේගයෙන් තිරසට ඉහළින් ප්‍රක්ෂේපණය කළ පරාවලයික පථය.`,
        },
        assumptions_en: "Air resistance is neglected and $g = 10\\text{ m s}^{-2}$ vertically downwards.",
        assumptions_si: "වායු ප්‍රතිරෝධය නොසලකා හරින අතර $g = 10\\text{ m s}^{-2}$ සිරස්ව පහළට ක්‍රියා කරයි.",
        hints: makeHints(
          "Horizontal motion has zero acceleration while vertical motion has constant downward acceleration $g$.",
          "තිරස් චලිතයේ ත්වරණය ශුන්‍ය වන අතර සිරස් චලිතයේ පහළට ඒකාකාර $g$ ත්වරණයක් පවතී.",
          "Find the total time of flight $T = \\frac{2u\\sin\\alpha}{g}$, then multiply by $u\\cos\\alpha$.",
          "පියාසර කාලය $T = \\frac{2u\\sin\\alpha}{g}$ සොයා එය $u\\cos\\alpha$ මගින් ගුණ කරන්න.",
          `Compute $u_x = ${ux}\\text{ m s}^{-1}$ and $u_y = ${uy}\\text{ m s}^{-1}$.`,
          `$u_x = ${ux}\\text{ m s}^{-1}$ සහ $u_y = ${uy}\\text{ m s}^{-1}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute the horizontal distance travelled when vertical displacement returns to zero.",
          concept_en: "Range $R = \\frac{2u^2 \\sin\\alpha \\cos\\alpha}{g}$.",
          method_en: "Resolve initial velocity into components and find time of flight.",
          steps_en: `1. $u_x = ${u} \\times \\frac{${cosN}}{5} = ${ux}\\text{ m s}^{-1}$, $u_y = ${u} \\times \\frac{${sinN}}{5} = ${uy}\\text{ m s}^{-1}$.\n2. Time of flight: $T = \\frac{2(${uy})}{10} = ${tFlight}\\text{ s}$.\n3. Horizontal range: $R = ${ux} \\times ${tFlight} = ${range}\\text{ m}$.`,
          final_answer_en: `$${range}\\text{ m}$`,
          verification_en: `Trajectory equation $y = x\\tan\\alpha - \\frac{gx^2}{2u^2\\cos^2\\alpha}$ gives $y(${range}) = 0$.`,
          common_mistakes_en: "Omitting the factor of 2 in the time of flight.",
          takeaway_en: "Complementary launch angles ($\\sin\\alpha = 3/5$ and $4/5$) produce the exact same horizontal range.",
        }),
        independentVerify: (val) => {
          // Verify trajectory height returns to 0 at x = val
          const tanA = sinN / cosN;
          const cosA = cosN / 5;
          const yAtR = val * tanA - (g * val * val) / (2 * u * u * cosA * cosA);
          return Math.abs(yAtR) < 1e-6;
        },
      };
    },
  },

  // 8. Projectiles (Elevated Cliff / Clearance Problem)
  {
    id: "app-projectile-cliff-speed",
    version: "1.0",
    subject: "applied",
    chapter: "Projectiles",
    subtopic: "Projection from an Elevated Point",
    difficulties: ["hard"],
    estimated_minutes: 10,
    build(rng) {
      const h = pick(rng, [20, 45, 80]);
      const ux = pick(rng, [18, 24, 32, 36]);
      const g = 10;
      // Projected horizontally from height h: t = sqrt(2h/g) -> exact integer: h=20->t=2, h=45->t=3, h=80->t=4
      const t = Math.sqrt((2 * h) / g);
      const vy = g * t;
      const speedSq = ux * ux + vy * vy;
      // Check if perfect square, else ask for exact horizontal distance!
      const horizDist = ux * t;
      return {
        title_en: "Horizontal Projection from a Cliff",
        title_si: "ප්‍රපාතයකින් තිරස්ව ප්‍රක්ෂේපණය කිරීම",
        prompt_en: `A stone is projected horizontally with speed $${ux}\\text{ m s}^{-1}$ from the top of a vertical cliff of height $${h}\\text{ m}$ above a horizontal sea. Taking $g = 10\\text{ m s}^{-2}$, find the horizontal distance from the foot of the cliff where the stone strikes the sea (in $\\text{m}$).`,
        prompt_si: `තිරස් මුහුදු මට්ටමේ සිට $${h}\\text{ m}$ උස සිරස් ප්‍රපාතයක මුදුනෙන් ගලක් $${ux}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් තිරස්ව ප්‍රක්ෂේපණය කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන ගල මුහුදේ වදින ස්ථානයට ප්‍රපාත පාමුල සිට ඇති තිරස් දුර ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `u_x = ${ux}\\text{ m s}^{-1}, \\quad u_y = 0, \\quad h = ${h}\\text{ m}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(horizDist),
        accepted_forms: [String(horizDist), `${horizDist} m`],
        diagram_spec: {
          kind: "projectile",
          title_en: "Horizontal Launch from a Vertical Cliff",
          title_si: "සිරස් ප්‍රපාතයකින් තිරස් ප්‍රක්ෂේපණය",
          u: ux,
          angleDeg: 0,
          cliffHeight: h,
          alt_en: `Horizontal launch from cliff of height ${h} m with speed ${ux} m/s curving down to sea level.`,
          alt_si: `${h} m උස ප්‍රපාතයකින් ${ux} m/s තිරස් ප්‍රවේගයෙන් මුහුදට වැටෙන පථය.`,
        },
        assumptions_en: "Air resistance is negligible and $g = 10\\text{ m s}^{-2}$.",
        assumptions_si: "වායු ප්‍රතිරෝධය නොසලකා හරින අතර $g = 10\\text{ m s}^{-2}$ වේ.",
        hints: makeHints(
          "For horizontal projection, the initial vertical velocity is zero.",
          "තිරස් ප්‍රක්ෂේපණයේදී ආරම්භක සිරස් ප්‍රවේගය ශුන්‍ය වේ.",
          "Use $h = \\frac{1}{2}gt^2$ to find the time of fall, then compute $x = u_x t$.",
          "$h = \\frac{1}{2}gt^2$ මගින් වැටීමේ කාලය සොයා, $x = u_x t$ ගණනය කරන්න.",
          `Solve $${h} = 5t^2$ for $t > 0$.`,
          `$t > 0$ සඳහා $${h} = 5t^2$ විසඳන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find the time to fall vertical distance $h$ and multiply by horizontal speed $u_x$.",
          concept_en: "Independence of horizontal and vertical motion under uniform gravity.",
          method_en: "Solve $h = \\frac{1}{2}gt^2$ then $x = u_x t$.",
          steps_en: `1. Vertical motion: $${h} = \\frac{1}{2}(10)t^2 = 5t^2 \\Rightarrow t^2 = ${h / 5} \\Rightarrow t = ${t}\\text{ s}$.\n2. Horizontal distance: $x = ${ux} \\times ${t} = ${horizDist}\\text{ m}$.`,
          final_answer_en: `$${horizDist}\\text{ m}$`,
          verification_en: `Impact speed squared $v^2 = u_x^2 + 2gh = ${speedSq} = ${ux * ux} + ${vy * vy}$, consistent with energy conservation.`,
          common_mistakes_en: "Substituting $u_x$ into the vertical displacement equation.",
          takeaway_en: "The time to hit the ground depends solely on the vertical height and vertical launch component.",
        }),
        independentVerify: (val) => {
          const tCheck = val / ux;
          const fall = 0.5 * g * tCheck * tCheck;
          return Math.abs(fall - h) < 1e-6;
        },
      };
    },
  },

  // 9. Newton's Laws of Motion (Lift Tension / Normal Reaction)
  {
    id: "app-newtons-laws-lift",
    version: "1.0",
    subject: "applied",
    chapter: "Newton's Laws of Motion",
    subtopic: "Vertical Acceleration in a Lift",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const m = pick(rng, [50, 60, 70, 80]);
      const a = pick(rng, [1.5, 2, 2.5, 3]);
      const dir = pick(rng, ["up", "down"]);
      const g = 10;
      const reaction = dir === "up" ? m * (g + a) : m * (g - a);
      return {
        title_en: "Normal Reaction Inside an Accelerating Lift",
        title_si: "ත්වරණය වන සෝපානයක් තුළ අභිලම්බ ප්‍රතික්‍රියාව",
        prompt_en: `A student of mass $${m}\\text{ kg}$ stands on the horizontal floor of a lift that is accelerating vertically ${dir === "up" ? "upwards" : "downwards"} at $${a}\\text{ m s}^{-2}$. Taking $g = 10\\text{ m s}^{-2}$, find the normal reaction exerted by the lift floor on the student (in $\\text{N}$).`,
        prompt_si: `$${m}\\text{ kg}$ ස්කන්ධයක් ඇති ශිෂ්‍යයෙක් සිරස්ව ${dir === "up" ? "ඉහළට" : "පහළට"} $${a}\\text{ m s}^{-2}$ ත්වරණයකින් ගමන් කරන සෝපානයක තිරස් බිම මත සිටගෙන සිටී. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන සෝපාන බිම මගින් ශිෂ්‍යයා මත යොදන අභිලම්බ ප්‍රතික්‍රියාව ($\\text{N}$ වලින්) සොයන්න.`,
        equation_latex: `m = ${m}\\text{ kg}, \\quad a = ${a}\\text{ m s}^{-2}\\text{ (${dir})}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "N",
        answer_key: String(reaction),
        accepted_forms: [String(reaction), `${reaction} N`],
        diagram_spec: {
          kind: "free_body",
          title_en: "Forces Acting on the Student in the Lift",
          title_si: "සෝපානය තුළ ශිෂ්‍යයා මත ක්‍රියා කරන බල",
          upLabel: "R",
          downLabel: `${m}g`,
          accelDir: dir,
          accelLabel: `a = ${a} m/s²`,
          alt_en: `Free-body diagram showing upward normal reaction R, downward weight ${m}g, and acceleration ${a} m/s² ${dir}wards.`,
          alt_si: `ඉහළට R අභිලම්බ ප්‍රතික්‍රියාව, පහළට ${m}g බර සහ ${dir === "up" ? "ඉහළට" : "පහළට"} ${a} m/s² ත්වරණය දක්වන නිදහස් වස්තු සටහන.`,
        },
        assumptions_en: "The student remains in contact with the lift floor and $g = 10\\text{ m s}^{-2}$.",
        assumptions_si: "ශිෂ්‍යයා සෝපාන බිම සමඟ ස්පර්ශව සිටින අතර $g = 10\\text{ m s}^{-2}$ වේ.",
        hints: makeHints(
          "Apply Newton's Second Law $F_{\\text{net}} = ma$ in the direction of acceleration.",
          "ත්වරණයේ දිශාවට නිව්ටන්ගේ දෙවන නියමය $F_{\\text{net}} = ma$ යොදන්න.",
          dir === "up" ? "Since acceleration is upwards, $R - mg = ma$." : "Since acceleration is downwards, $mg - R = ma$.",
          dir === "up" ? "ත්වරණය ඉහළට බැවින් $R - mg = ma$ වේ." : "ත්වරණය පහළට බැවින් $mg - R = ma$ වේ.",
          `Substitute $m = ${m}$, $g = 10$, and $a = ${a}$.`,
          `$m = ${m}$, $g = 10$, සහ $a = ${a}$ ආදේශ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Calculate the apparent weight (normal reaction $R$) inside an accelerating lift.",
          concept_en: "Newton's Second Law $\\sum F = ma$.",
          method_en: "Draw a free-body diagram with $R$ upwards and $mg$ downwards.",
          steps_en: dir === "up"
            ? `1. Upward equation: $R - mg = ma$.\n2. $R = m(g + a) = ${m}(10 + ${a}) = ${reaction}\\text{ N}$.`
            : `1. Downward equation: $mg - R = ma$.\n2. $R = m(g - a) = ${m}(10 - ${a}) = ${reaction}\\text{ N}$.`,
          final_answer_en: `$${reaction}\\text{ N}$`,
          verification_en: `Net force is $|R - mg| = ${Math.abs(reaction - m * g)}\\text{ N} = ${m} \\times ${a} = ma$.`,
          common_mistakes_en: "Reversing the sign of $a$ when the lift accelerates downwards.",
          takeaway_en: "Normal reaction exceeds weight when accelerating upwards and is smaller when accelerating downwards.",
        }),
        independentVerify: (val) => {
          const netUp = val - m * g;
          const expectedNetUp = dir === "up" ? m * a : -m * a;
          return Math.abs(netUp - expectedNetUp) < 1e-6;
        },
      };
    },
  },

  // 10. Friction (Rough Horizontal Surface Stopping Distance)
  {
    id: "app-friction-rough-plane-slide",
    version: "1.0",
    subject: "applied",
    chapter: "Friction",
    subtopic: "Limiting Friction & Deceleration on Horizontal Floor",
    difficulties: ["medium"],
    estimated_minutes: 7,
    build(rng) {
      const mu = pick(rng, [0.2, 0.25, 0.4, 0.5]);
      const u = pick(rng, [4, 6, 8, 10, 12]);
      const g = 10;
      const decel = mu * g;
      const dist = (u * u) / (2 * decel);
      return {
        title_en: "Sliding to Rest on a Rough Floor",
        title_si: "රළු තිරස් තලයක ලිස්සා නැවතීම",
        prompt_en: `A wooden block is projected along a rough horizontal floor with an initial speed of $${u}\\text{ m s}^{-1}$. The coefficient of friction between the block and the floor is $\\mu = ${mu}$. Taking $g = 10\\text{ m s}^{-2}$, find the distance the block slides before coming to rest (in $\\text{m}$).`,
        prompt_si: `රළු තිරස් බිමක් ඔස්සේ ලී කුට්ටියක් $${u}\\text{ m s}^{-1}$ ආරම්භක ප්‍රවේගයකින් තල්ලු කෙරේ. කුට්ටිය සහ බිම අතර ඝර්ෂණ සංගුණකය $\\mu = ${mu}$ වේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන කුට්ටිය නිශ්චලතාවට පත්වීමට පෙර ලිස්සා යන දුර ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `u = ${u}\\text{ m s}^{-1}, \\quad \\mu = ${mu}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(dist),
        accepted_forms: [String(dist), `${dist} m`],
        assumptions_en: "Kinetic friction equals $\\mu R$ and air resistance is ignored.",
        assumptions_si: "ගතික ඝර්ෂණය $\\mu R$ වන අතර වායු ප්‍රතිරෝධය නොසලකා හරී.",
        hints: makeHints(
          "On a horizontal floor with no vertical external forces, $R = mg$, so the friction force is $\\mu mg$.",
          "තිරස් තලයක $R = mg$ බැවින් ඝර්ෂණ බලය $\\mu mg$ වේ.",
          "Notice that mass $m$ cancels when finding deceleration $a = -\\mu g$.",
          "මන්දනය $a = -\\mu g$ සෙවීමේදී $m$ ස්කන්ධය කැපී යයි.",
          `Use $v^2 = u^2 + 2as$ with $a = -${decel}\\text{ m s}^{-2}$.`,
          `$a = -${decel}\\text{ m s}^{-2}$ සඳහා $v^2 = u^2 + 2as$ යොදන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find stopping distance under constant kinetic friction.",
          concept_en: "Friction $F = \\mu R = \\mu mg$ gives deceleration $a = -\\mu g$.",
          method_en: "Apply $v^2 = u^2 + 2as$ with $v = 0$.",
          steps_en: `1. $R = mg$, so $F = \\mu mg$ and $a = -\\mu g = -${decel}\\text{ m s}^{-2}$.\n2. $0 = ${u}^2 - 2(${decel})s \\Rightarrow s = \\frac{${u * u}}{${2 * decel}} = ${dist}\\text{ m}$.`,
          final_answer_en: `$${dist}\\text{ m}$`,
          verification_en: `Work-energy theorem: $\\frac{1}{2}mu^2 = \\mu mgs \\Rightarrow s = \\frac{u^2}{2\\mu g} = ${dist}\\text{ m}$.`,
          common_mistakes_en: "Assuming the problem cannot be solved because the mass $m$ is not given.",
          takeaway_en: "Stopping distance under pure dry friction is independent of mass.",
        }),
        independentVerify: (val) => {
          const kePerMass = 0.5 * u * u;
          const workFrictionPerMass = mu * g * val;
          return Math.abs(kePerMass - workFrictionPerMass) < 1e-6;
        },
      };
    },
  },

  // 11. Inclined Planes (Rough Incline Downward Acceleration)
  {
    id: "app-inclined-plane-rough",
    version: "1.0",
    subject: "applied",
    chapter: "Inclined Planes",
    subtopic: "Motion Down a Rough Inclined Plane",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      // sin(alpha)=3/5, cos(alpha)=4/5 or sin=4/5, cos=3/5; g=10
      const [sinN, cosN, muNum, muDen] = pick(rng, [
        [3, 4, 1, 4], // a = 10*(3/5 - (1/4)*(4/5)) = 10*(2/5) = 4
        [3, 4, 1, 2], // a = 10*(3/5 - 2/5) = 2
        [4, 3, 1, 3], // a = 10*(4/5 - 1/5) = 6
        [4, 3, 2, 3], // a = 10*(4/5 - 2/5) = 4
      ]);
      const g = 10;
      const a = g * (sinN / 5 - (muNum / muDen) * (cosN / 5));
      return {
        title_en: "Acceleration Down a Rough Inclined Plane",
        title_si: "රළු ආනත තලයක් දිගේ පහළට ත්වරණය",
        prompt_en: `A particle is released from rest on a rough plane inclined at an angle $\\alpha$ to the horizontal, where $\\sin\\alpha = \\frac{${sinN}}{5}$ and $\\cos\\alpha = \\frac{${cosN}}{5}$. The coefficient of friction between the particle and the plane is $\\mu = \\frac{${muNum}}{${muDen}}$. Taking $g = 10\\text{ m s}^{-2}$, find the acceleration of the particle down the plane (in $\\text{m s}^{-2}$).`,
        prompt_si: `තිරසට $\\sin\\alpha = \\frac{${sinN}}{5}$ සහ $\\cos\\alpha = \\frac{${cosN}}{5}$ වන $\\alpha$ ආනතියක් ඇති රළු ආනත තලයක් මත අංශුවක් නිශ්චලතාවෙන් මුදා හරිනු ලැබේ. ඝර්ෂණ සංගුණකය $\\mu = \\frac{${muNum}}{${muDen}}$ වේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන තලය දිගේ පහළට අංශුවේ ත්වරණය ($\\text{m s}^{-2}$ වලින්) සොයන්න.`,
        equation_latex: `\\sin\\alpha = \\frac{${sinN}}{5}, \\quad \\cos\\alpha = \\frac{${cosN}}{5}, \\quad \\mu = \\frac{${muNum}}{${muDen}}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m/s^2",
        answer_key: String(a),
        accepted_forms: [String(a), `${a} m/s^2`, `${a} m s^-2`],
        diagram_spec: {
          kind: "inclined_plane",
          title_en: "Block Sliding Down a Rough Inclined Plane",
          title_si: "රළු ආනත තලයක පහළට ලිස්සන කුට්ටිය",
          angleDeg: Math.round((Math.asin(sinN / 5) * 180) / Math.PI),
          muLabel: `μ = ${muNum}/${muDen}`,
          rough: true,
          alt_en: `Block on a rough inclined plane at angle alpha showing weight mg, normal reaction R, and friction F up the plane.`,
          alt_si: `රළු ආනත තලයක් මත කුට්ටියේ බර mg, අභිලම්බ ප්‍රතික්‍රියාව R සහ ඉහළට ක්‍රියා කරන F ඝර්ෂණ බලය දක්වන රූප සටහන.`,
        },
        assumptions_en: "The block slides straight down the line of greatest slope.",
        assumptions_si: "කුට්ටිය උපරිම බෑවුම් රේඛාව ඔස්සේ පහළට ලිස්සා යයි.",
        hints: makeHints(
          "Resolve weight $mg$ parallel ($mg\\sin\\alpha$) and perpendicular ($mg\\cos\\alpha$) to the plane.",
          "බර $mg$, තලයට සමාන්තරව ($mg\\sin\\alpha$) සහ ලම්බකව ($mg\\cos\\alpha$) විභේදනය කරන්න.",
          "Perpendicular equilibrium gives $R = mg\\cos\\alpha$, so limiting friction up the plane is $F = \\mu mg\\cos\\alpha$.",
          "ලම්බක සමතුලිතතාවෙන් $R = mg\\cos\\alpha$ වන බැවින් ඝර්ෂණය $F = \\mu mg\\cos\\alpha$ වේ.",
          `Apply $ma = mg\\sin\\alpha - \\mu mg\\cos\\alpha$ and cancel $m$.`,
          `$ma = mg\\sin\\alpha - \\mu mg\\cos\\alpha$ යොදා $m$ කපා හරින්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Resolve forces along and perpendicular to the incline to find downward acceleration.",
          concept_en: "Parallel Newton's law: $ma = mg\\sin\\alpha - \\mu R$ with $R = mg\\cos\\alpha$.",
          method_en: "Cancel $m$ and substitute exact trigonometric fractions.",
          steps_en: `1. $R = mg\\cos\\alpha = \\frac{${cosN}}{5}mg$.\n2. Friction $F = \\mu R = \\frac{${muNum}}{${muDen}} \\cdot \\frac{${cosN}}{5}mg$.\n3. $a = g\\left(\\frac{${sinN}}{5} - \\frac{${muNum * cosN}}{${muDen * 5}}\\right) = ${a}\\text{ m s}^{-2}$.`,
          final_answer_en: `$${a}\\text{ m s}^{-2}$`,
          verification_en: `Check $\\tan\\alpha = ${sinN}/${cosN} > \\mu = ${muNum}/${muDen}$, confirming downward slip with $a > 0$.`,
          common_mistakes_en: "Swapping $\\sin\\alpha$ and $\\cos\\alpha$ or setting $R = mg$.",
          takeaway_en: "On an inclined plane with no extra external push, $R = mg\\cos\\alpha$, never $mg$.",
        }),
        independentVerify: (val) => {
          const mTest = 3.7;
          const R = mTest * g * (cosN / 5);
          const netForce = mTest * g * (sinN / 5) - (muNum / muDen) * R;
          return Math.abs(netForce / mTest - val) < 1e-6;
        },
      };
    },
  },

  // 12. Connected Particles (Atwood Pulley System — Tension)
  {
    id: "app-atwood-pulley-tension",
    version: "1.0",
    subject: "applied",
    chapter: "Connected Particles",
    subtopic: "Atwood Machine Acceleration & String Tension",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      // Choose m1, m2 so T = 2*m1*m2*g/(m1+m2) is clean integer with g=10
      const [m1, m2] = pick(rng, [
        [3, 2], // sum=5, T = 2*6*10/5 = 24
        [4, 1], // sum=5, T = 2*4*10/5 = 16
        [7, 3], // sum=10, T = 2*21*10/10 = 42
        [6, 4], // sum=10, T = 2*24*10/10 = 48
        [8, 2], // sum=10, T = 2*16*10/10 = 32
      ]);
      const g = 10;
      const a = ((m1 - m2) * g) / (m1 + m2);
      const T = (2 * m1 * m2 * g) / (m1 + m2);
      return {
        title_en: "String Tension in an Atwood Pulley",
        title_si: "ඇට්වුඩ් කප්පි පද්ධතියක තන්තු ආතතිය",
        prompt_en: `Two particles of masses $${m1}\\text{ kg}$ and $${m2}\\text{ kg}$ are connected by a light inextensible string passing over a smooth fixed pulley. The system is released from rest with the string taut. Taking $g = 10\\text{ m s}^{-2}$, find the tension in the string (in $\\text{N}$).`,
        prompt_si: `$${m1}\\text{ kg}$ සහ $${m2}\\text{ kg}$ ස්කන්ධ ඇති අංශු දෙකක් සුමට ස්ථිර කප්පියක් මතින් යන සැහැල්ලු නොඇදෙන තන්තුවකින් සම්බන්ධ කර නිශ්චලතාවෙන් මුදා හරිනු ලැබේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන තන්තුවේ ආතතිය ($\\text{N}$ වලින්) සොයන්න.`,
        equation_latex: `m_1 = ${m1}\\text{ kg}, \\quad m_2 = ${m2}\\text{ kg}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "N",
        answer_key: String(T),
        accepted_forms: [String(T), `${T} N`],
        diagram_spec: {
          kind: "pulley",
          title_en: "Atwood Machine with Two Hanging Masses",
          title_si: "එල්ලෙන ස්කන්ධ දෙකක් සහිත කප්පිය",
          m1Label: `${m1} kg`,
          m2Label: `${m2} kg`,
          alt_en: `Smooth fixed pulley with mass ${m1} kg hanging on one side and mass ${m2} kg on the other.`,
          alt_si: `එක් පසෙක ${m1} kg සහ අනෙක් පසෙක ${m2} kg එල්ලෙන සුමට කප්පිය.`,
        },
        assumptions_en: "String is light and inextensible; pulley is smooth and fixed; neither mass hits the pulley or ground.",
        assumptions_si: "තන්තුව සැහැල්ලු සහ නොඇදෙන අතර කප්පිය සුමට හා ස්ථිර වේ.",
        hints: makeHints(
          "Because the string is light and the pulley is smooth, the tension $T$ is uniform throughout the string and both masses share the same magnitude of acceleration $a$.",
          "තන්තුව සැහැල්ලු සහ කප්පිය සුමට බැවින් ආතතිය $T$ සහ ත්වරණ විශාලත්වය $a$ දෙපසම සමාන වේ.",
          "Write $m_1 g - T = m_1 a$ for the heavier mass and $T - m_2 g = m_2 a$ for the lighter mass.",
          "බර ස්කන්ධයට $m_1 g - T = m_1 a$ සහ සැහැල්ලු ස්කන්ධයට $T - m_2 g = m_2 a$ ලියන්න.",
          `Add the equations to find $a = ${a}\\text{ m s}^{-2}$, then substitute back for $T$.`,
          `සමීකරණ දෙක එකතු කර $a$ සොයා නැවත ආදේශ කර $T$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find the common string tension $T$ while the two masses accelerate.",
          concept_en: "Coupled Newton's Second Law equations for connected particles.",
          method_en: "Solve the simultaneous linear system for $a$ and $T$.",
          steps_en: `1. For $${m1}\\text{ kg}$ (down): $${m1 * g} - T = ${m1}a$.\n2. For $${m2}\\text{ kg}$ (up): $T - ${m2 * g} = ${m2}a$.\n3. Adding: $${(m1 - m2) * g} = ${m1 + m2}a \\Rightarrow a = ${a}\\text{ m s}^{-2}$.\n4. Substituting: $T = ${m2 * g} + ${m2}(${a}) = ${T}\\text{ N}$.`,
          final_answer_en: `$${T}\\text{ N}$`,
          verification_en: `Checking heavier mass: $m_1 g - T = ${m1 * g - T} = ${m1} \\times ${a} = m_1 a$. Also $m_2 g < T < m_1 g$.`,
          common_mistakes_en: "Assuming $T = m_2 g$ as if the lighter mass were in equilibrium.",
          takeaway_en: "In an Atwood machine, $T = \\frac{2m_1 m_2 g}{m_1 + m_2}$ always lies strictly between $m_2 g$ and $m_1 g$.",
        }),
        independentVerify: (val) => {
          const a1 = (m1 * g - val) / m1;
          const a2 = (val - m2 * g) / m2;
          return a1 > 0 && Math.abs(a1 - a2) < 1e-6;
        },
      };
    },
  },

  // 13. Connected Particles (Horizontal Rough Table + Hanging Mass)
  {
    id: "app-connected-table-pulley",
    version: "1.0",
    subject: "applied",
    chapter: "Connected Particles",
    subtopic: "Block on Rough Table Connected to Hanging Mass",
    difficulties: ["hard"],
    estimated_minutes: 9,
    build(rng) {
      // mTable on rough table with mu, mHang hanging vertically.
      // a = (mHang - mu*mTable)*g / (mTable + mHang)
      const [mTable, mHang, mu] = pick(rng, [
        [6, 4, 0.5], // (4 - 3)*10 / 10 = 1
        [4, 6, 0.5], // (6 - 2)*10 / 10 = 4
        [5, 5, 0.2], // (5 - 1)*10 / 10 = 4
        [4, 4, 0.5], // (4 - 2)*10 / 8 = 2.5
      ]);
      const g = 10;
      const a = ((mHang - mu * mTable) * g) / (mTable + mHang);
      return {
        title_en: "Table-and-Pulley Connected Acceleration",
        title_si: "රළු මේසයක් සහ කප්පියක් මත සම්බන්ධිත අංශු",
        prompt_en: `A block of mass $${mTable}\\text{ kg}$ rests on a rough horizontal table ($\\mu = ${mu}$) and is connected by a light inextensible string passing over a smooth pulley at the edge of the table to a hanging particle of mass $${mHang}\\text{ kg}$. Taking $g = 10\\text{ m s}^{-2}$, find the acceleration of the system when released from rest (in $\\text{m s}^{-2}$).`,
        prompt_si: `රළු තිරස් මේසයක් ($\\mu = ${mu}$) මත තැබූ $${mTable}\\text{ kg}$ කුට්ටියක්, මේස දාරයේ සුමට කප්පියක් මතින් යන සැහැල්ලු නොඇදෙන තන්තුවකින් සිරස්ව එල්ලෙන $${mHang}\\text{ kg}$ අංශුවකට සම්බන්ධ කර ඇත. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන පද්ධතිය නිශ්චලතාවෙන් මුදා හළ විට ත්වරණය ($\\text{m s}^{-2}$ වලින්) සොයන්න.`,
        equation_latex: `m_{\\text{table}} = ${mTable}\\text{ kg}, \\quad m_{\\text{hang}} = ${mHang}\\text{ kg}, \\quad \\mu = ${mu}`,
        answer_type: "unit_numeric",
        required_unit: "m/s^2",
        answer_key: String(a),
        accepted_forms: [String(a), `${a} m/s^2`, `${a} m s^-2`],
        diagram_spec: {
          kind: "connected_particles",
          title_en: "Table Block Connected to Hanging Mass",
          title_si: "මේසය මත කුට්ටිය සහ එල්ලෙන ස්කන්ධය",
          mTableLabel: `${mTable} kg`,
          mHangLabel: `${mHang} kg`,
          muLabel: `μ = ${mu}`,
          alt_en: `Mass ${mTable} kg on a rough horizontal table (mu=${mu}) joined by a string over an edge pulley to hanging mass ${mHang} kg.`,
          alt_si: `රළු මේසය මත ${mTable} kg කුට්ටිය දාරයේ කප්පිය හරහා එල්ලෙන ${mHang} kg ස්කන්ධයට සම්බන්ධ කර ඇති සටහන.`,
        },
        assumptions_en: "String remains horizontal on the table and vertical after the pulley.",
        assumptions_si: "තන්තුව මේසය මත තිරස්වද කප්පියෙන් පසු සිරස්වද පවතී.",
        hints: makeHints(
          "Write separate equations of motion for the horizontal block and the hanging mass.",
          "තිරස් කුට්ටියට සහ එල්ලෙන අංශුවට වෙන වෙනම චලිත සමීකරණ ලියන්න.",
          "Friction on the table block opposes motion with magnitude $\\mu m_{\\text{table}} g$.",
          "මේසය මත කුට්ටියේ ඝර්ෂණ බලය $\\mu m_{\\text{table}} g$ වේ.",
          `Add $T - \\mu m_1 g = m_1 a$ and $m_2 g - T = m_2 a$ to eliminate $T$.`,
          `$T$ ඉවත් කිරීමට $T - \\mu m_1 g = m_1 a$ සහ $m_2 g - T = m_2 a$ එකතු කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find the common acceleration of the two connected masses.",
          concept_en: "Eliminating internal tension $T$ gives $(m_1 + m_2)a = m_2 g - \\mu m_1 g$.",
          method_en: "Compute driving weight minus friction, divided by total mass.",
          steps_en: `1. Friction: $F = ${mu} \\times ${mTable} \\times 10 = ${mu * mTable * g}\\text{ N}$.\n2. Driving weight: $W = ${mHang} \\times 10 = ${mHang * g}\\text{ N}$.\n3. $a = \\frac{${mHang * g} - ${mu * mTable * g}}{${mTable} + ${mHang}} = ${a}\\text{ m s}^{-2}$.`,
          final_answer_en: `$${a}\\text{ m s}^{-2}$`,
          verification_en: `Tension from table block $T = ${mu * mTable * g + mTable * a}\\text{ N}$ matches tension from hanging mass $T = ${mHang * (g - a)}\\text{ N}$.`,
          common_mistakes_en: "Dividing the net force only by the hanging mass instead of the total mass $m_1 + m_2$.",
          takeaway_en: "Both masses accelerate together, so total inertia is always $m_1 + m_2$.",
        }),
        independentVerify: (val) => {
          const T1 = mu * mTable * g + mTable * val;
          const T2 = mHang * (g - val);
          return val > 0 && Math.abs(T1 - T2) < 1e-6;
        },
      };
    },
  },

  // 14. Work, Energy & Power (Work-Energy on Rough Ramp)
  {
    id: "app-work-energy-ramp",
    version: "1.0",
    subject: "applied",
    chapter: "Work, Energy and Power",
    subtopic: "Work-Energy Principle with Resistance",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const m = pick(rng, [2, 4, 5]);
      const vTop = pick(rng, [4, 6, 8]);
      const h = pick(rng, [5, 10, 15]);
      const d = pick(rng, [20, 25, 40]);
      const fRes = pick(rng, [2, 4, 5]);
      const g = 10;
      // Start at top with speed vTop, height h; slides distance d against constant resistance fRes to bottom (h=0).
      // KE_bottom = KE_top + mgh - fRes*d
      const keBottom = 0.5 * m * vTop * vTop + m * g * h - fRes * d;
      return {
        title_en: "Kinetic Energy at the Foot of a Rough Slope",
        title_si: "රළු බෑවුමක පාමුල චාලක ශක්තිය",
        prompt_en: `A parcel of mass $${m}\\text{ kg}$ is pushed down a straight rough chute of length $${d}\\text{ m}$ and vertical drop $${h}\\text{ m}$ with an initial speed of $${vTop}\\text{ m s}^{-1}$ at the top. A constant resistive force of $${fRes}\\text{ N}$ acts along the chute. Taking $g = 10\\text{ m s}^{-2}$, find the kinetic energy of the parcel at the bottom of the chute (in $\\text{J}$).`,
        prompt_si: `දිග $${d}\\text{ m}$ සහ සිරස් උස $${h}\\text{ m}$ වූ රළු ලිස්සන මාර්ගයක මුදුනේ සිට $${m}\\text{ kg}$ පාර්සලයක් $${vTop}\\text{ m s}^{-1}$ ආරම්භක ප්‍රවේගයකින් පහළට තල්ලු කෙරේ. මාර්ගය දිගේ $${fRes}\\text{ N}$ නියත ප්‍රතිරෝධී බලයක් ක්‍රියා කරයි. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන පාර්සලය පාමුලට ළඟා වන විට එහි චාලක ශක්තිය ($\\text{J}$ වලින්) සොයන්න.`,
        equation_latex: `m = ${m}\\text{ kg}, \\; v_0 = ${vTop}\\text{ m s}^{-1}, \\; h = ${h}\\text{ m}, \\; d = ${d}\\text{ m}, \\; R_f = ${fRes}\\text{ N}`,
        answer_type: "unit_numeric",
        required_unit: "J",
        answer_key: String(keBottom),
        accepted_forms: [String(keBottom), `${keBottom} J`],
        assumptions_en: "Resistance is constant along the entire length $d$.",
        assumptions_si: "මුළු $d$ දිග පුරාම ප්‍රතිරෝධී බලය නියතව පවතී.",
        hints: makeHints(
          "By the work-energy principle, initial mechanical energy minus work done against resistance equals final kinetic energy.",
          "කාර්ය-ශක්ති ප්‍රමේයය අනුව ආරම්භක යාන්ත්‍රික ශක්තියෙන් ප්‍රතිරෝධයට එරෙහිව කළ කාර්යය අඩු කළ විට අවසාන චාලක ශක්තිය ලැබේ.",
          "Notice you do not need the angle of the chute when vertical drop $h$ and slope length $d$ are given.",
          "සිරස් උස $h$ සහ බෑවුම් දිග $d$ දී ඇති බැවින් ආනති කෝණය සෙවීම අවශ්‍ය නොවේ.",
          `Compute $E_k = \\frac{1}{2}(${m})(${vTop}^2) + (${m})(10)(${h}) - (${fRes})(${d})$.`,
          `$E_k = \\frac{1}{2}(${m})(${vTop}^2) + (${m})(10)(${h}) - (${fRes})(${d})$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Apply conservation of energy modified by non-conservative resistive work.",
          concept_en: "$K_f = K_i + mgh - R_f d$.",
          method_en: "Evaluate each energy term in joules.",
          steps_en: `1. Initial KE: $\\frac{1}{2}(${m})(${vTop}^2) = ${0.5 * m * vTop * vTop}\\text{ J}$.\n2. Lost PE: $mgh = ${m}(10)(${h}) = ${m * g * h}\\text{ J}$.\n3. Work against resistance: $R_f d = ${fRes}(${d}) = ${fRes * d}\\text{ J}$.\n4. Final KE: $${0.5 * m * vTop * vTop} + ${m * g * h} - ${fRes * d} = ${keBottom}\\text{ J}$.`,
          final_answer_en: `$${keBottom}\\text{ J}$`,
          verification_en: `Using Newton's law along the slope with $\\sin\\theta = h/d$, net force is $mg(h/d) - R_f$, so net work is $mgh - R_f d$, matching exactly.`,
          common_mistakes_en: "Using $h$ instead of $d$ when computing the work done against resistance.",
          takeaway_en: "Gravity depends only on vertical drop $h$, whereas friction work depends on actual path length $d$.",
        }),
        independentVerify: (val) => {
          const sinTheta = h / d;
          const a = g * sinTheta - fRes / m;
          const vFinalSq = vTop * vTop + 2 * a * d;
          return vFinalSq > 0 && Math.abs(0.5 * m * vFinalSq - val) < 1e-6;
        },
      };
    },
  },

  // 15. Work, Energy & Power (Car Power P = Fv on an Incline)
  {
    id: "app-power-car-incline",
    version: "1.0",
    subject: "applied",
    chapter: "Work, Energy and Power",
    subtopic: "Tractive Force & Power on an Inclined Road",
    difficulties: ["hard"],
    estimated_minutes: 9,
    build(rng) {
      const m = pick(rng, [1000, 1200, 1500]);
      const v = pick(rng, [15, 20, 25]);
      const res = pick(rng, [400, 500, 600]);
      const invSin = pick(rng, [10, 20, 25]); // sin(theta) = 1/invSin
      const g = 10;
      // Moving UP incline at constant speed v => Tractive force F = res + m*g/invSin; Power in kW = F*v/1000
      const F = res + (m * g) / invSin;
      const powerKw = (F * v) / 1000;
      return {
        title_en: "Engine Power Climbing an Inclined Road",
        title_si: "ආනත මාර්ගයක ඉහළට යාමේ එන්ජින් ක්ෂමතාව",
        prompt_en: `A car of mass $${m}\\text{ kg}$ travels at a steady speed of $${v}\\text{ m s}^{-1}$ up a straight road inclined at an angle $\\theta$ to the horizontal where $\\sin\\theta = \\frac{1}{${invSin}}$. The total non-gravitational resistance to motion is $${res}\\text{ N}$. Taking $g = 10\\text{ m s}^{-2}$, find the power developed by the car's engine in kilowatts ($\\text{kW}$).`,
        prompt_si: `$${m}\\text{ kg}$ ස්කන්ධයක් ඇති මෝටර් රථයක් $\\sin\\theta = \\frac{1}{${invSin}}$ ආනතියක් ඇති සරල මාර්ගයක් ඔස්සේ $${v}\\text{ m s}^{-1}$ නියත ප්‍රවේගයකින් ඉහළට ධාවනය වේ. චලිතයට ඇති මුළු ප්‍රතිරෝධය $${res}\\text{ N}$ වේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන එන්ජිමේ ක්ෂමතාව කිලෝවොට් ($\\text{kW}$) වලින් සොයන්න.`,
        equation_latex: `P = Fv, \\quad m = ${m}\\text{ kg}, \\; v = ${v}\\text{ m s}^{-1}, \\; \\sin\\theta = \\frac{1}{${invSin}}`,
        answer_type: "unit_numeric",
        required_unit: "kW",
        answer_key: String(powerKw),
        accepted_forms: [String(powerKw), `${powerKw} kW`],
        assumptions_en: "Speed is constant so acceleration is zero; $1\\text{ kW} = 1000\\text{ W}$.",
        assumptions_si: "ප්‍රවේගය නියත බැවින් ත්වරණය ශුන්‍ය වේ; $1\\text{ kW} = 1000\\text{ W}$.",
        hints: makeHints(
          "At steady speed, the driving force balances both the resistance and the downhill component of weight.",
          "නියත ප්‍රවේගයේදී ධාවන බලය ප්‍රතිරෝධයටත් බරේ බෑවුම් සංරචකයටත් සමතුලිත වේ.",
          "Compute $F = R + mg\\sin\\theta$, then apply $P = Fv$ and divide by $1000$ for $\\text{kW}$.",
          "$F = R + mg\\sin\\theta$ සොයා, $P = Fv$ ගණනය කර $\\text{kW}$ සඳහා $1000$ න් බෙදන්න.",
          `Find $mg\\sin\\theta = ${m}(10)/${invSin} = ${(m * g) / invSin}\\text{ N}$.`,
          `$mg\\sin\\theta = ${m}(10)/${invSin} = ${(m * g) / invSin}\\text{ N}$ සොයන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Determine required engine power in $\\text{kW}$ to climb at constant velocity.",
          concept_en: "Tractive force $F = R + mg\\sin\\theta$ and instantaneous power $P = Fv$.",
          method_en: "Force equilibrium along slope followed by $P = Fv / 1000$.",
          steps_en: `1. Weight component down slope: $mg\\sin\\theta = \\frac{${m * g}}{${invSin}} = ${(m * g) / invSin}\\text{ N}$.\n2. Driving force: $F = ${res} + ${(m * g) / invSin} = ${F}\\text{ N}$.\n3. Power: $P = ${F} \\times ${v} = ${F * v}\\text{ W} = ${powerKw}\\text{ kW}$.`,
          final_answer_en: `$${powerKw}\\text{ kW}$`,
          verification_en: `Rate of PE gain $(mg v \\sin\\theta = ${((m * g) / invSin) * v}\\text{ W})$ plus rate of resistive heat $(${res * v}\\text{ W})$ equals $${F * v}\\text{ W}$.`,
          common_mistakes_en: "Forgetting to convert watts to kilowatts or omitting the $mg\\sin\\theta$ term.",
          takeaway_en: "Power is the rate of doing work against resistance plus the rate of gaining gravitational potential energy.",
        }),
        independentVerify: (val) => {
          const peRate = m * g * (v / invSin);
          const heatRate = res * v;
          return Math.abs((peRate + heatRate) / 1000 - val) < 1e-6;
        },
      };
    },
  },

  // 16. Impulse and Momentum (Rebound from a Vertical Wall)
  {
    id: "app-impulse-wall-rebound",
    version: "1.0",
    subject: "applied",
    chapter: "Impulse and Momentum",
    subtopic: "Vector Change of Momentum on Rebound",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const m = pick(rng, [0.2, 0.25, 0.4, 0.5]);
      const u = pick(rng, [10, 12, 16, 20]);
      const v = pick(rng, [6, 8, 10]);
      // Impulse = m(u + v)
      const J = Number((m * (u + v)).toFixed(6));
      return {
        title_en: "Magnitude of Impulse During Wall Rebound",
        title_si: "බිත්තියක ගැටී පොළා පැනීමේදී ආවේගය",
        prompt_en: `A ball of mass $${m}\\text{ kg}$ moving horizontally at $${u}\\text{ m s}^{-1}$ strikes a smooth vertical wall perpendicularly and rebounds horizontally at $${v}\\text{ m s}^{-1}$. Find the magnitude of the impulse exerted by the wall on the ball (in $\\text{N s}$).`,
        prompt_si: `$${m}\\text{ kg}$ ස්කන්ධයක් ඇති බෝලයක් $${u}\\text{ m s}^{-1}$ තිරස් ප්‍රවේගයෙන් සුමට සිරස් බිත්තියක ලම්බකව ගැටී $${v}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ආපසු පොළා පනී. බිත්තිය මගින් බෝලය මත යෙදූ ආවේගයේ විශාලත්වය ($\\text{N s}$ වලින්) සොයන්න.`,
        equation_latex: `m = ${m}\\text{ kg}, \\quad u = ${u}\\text{ m s}^{-1}, \\quad v = -${v}\\text{ m s}^{-1}`,
        answer_type: "unit_numeric",
        required_unit: "Ns",
        answer_key: String(J),
        accepted_forms: [String(J), `${J} Ns`, `${J} N s`, `${J} kg m/s`],
        assumptions_en: "Impact is perpendicular to the wall and gravity impulse during the brief impact is negligible.",
        assumptions_si: "ගැටුම බිත්තියට ලම්බක වන අතර ගැටුම් කාලය තුළ ගුරුත්ව ආවේගය නොසලකා හරී.",
        hints: makeHints(
          "Momentum is a vector quantity: opposite directions must have opposite signs.",
          "ගම්‍යතාව දෛශික රාශියකි: ප්‍රතිවිරුද්ධ දිශාවන්ට ප්‍රතිවිරුද්ධ ලකුණු යෙදිය යුතුය.",
          "Impulse equals final momentum minus initial momentum: $J = m(v - u)$.",
          "ආවේගය යනු ගම්‍යතා වෙනසයි: $J = m(v - u)$.",
          `Taking rebound direction as positive, $J = ${m}(${v} - (-${u}))$.`,
          `පොළා පනින දිශාව ධන ලෙස ගත් විට $J = ${m}(${v} - (-${u}))$ වේ.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute the vector change in linear momentum during perpendicular rebound.",
          concept_en: "$\\mathbf{J} = m(\\mathbf{v} - \\mathbf{u})$.",
          method_en: "Assign positive sign away from the wall so $u_{\\text{signed}} = -" + u + "$ and $v_{\\text{signed}} = +" + v + "$.",
          steps_en: `1. Initial momentum: $-${m * u}\\text{ N s}$.\n2. Final momentum: $+${m * v}\\text{ N s}$.\n3. Magnitude of impulse: $J = ${m}(${v} + ${u}) = ${J}\\text{ N s}$.`,
          final_answer_en: `$${J}\\text{ N s}$`,
          verification_en: `Coefficient of restitution $e = ${v}/${u} < 1$, physically valid inelastic rebound; $J = m u (1 + e) = ${J}\\text{ N s}$.`,
          common_mistakes_en: "Computing $m(u - v)$ instead of $m(u + v)$ by ignoring the reversal of direction.",
          takeaway_en: "Reversing velocity adds the speeds in the impulse formula.",
        }),
        independentVerify: (val) => Math.abs(m * (v - -u) - val) < 1e-6,
      };
    },
  },

  // 17. Collisions (Direct Elastic/Inelastic Impact with Restitution e)
  {
    id: "app-collision-direct-restitution",
    version: "1.0",
    subject: "applied",
    chapter: "Collisions",
    subtopic: "Newton's Experimental Law & Momentum Conservation",
    difficulties: ["hard"],
    estimated_minutes: 9,
    build(rng) {
      // Sphere A (mass m1, speed u1) hits stationary sphere B (mass m2, speed 0), restitution e.
      // v2 = m1*(1+e)*u1 / (m1 + m2)
      const [m1, m2, u1, eNum, eDen] = pick(rng, [
        [2, 3, 10, 1, 2], // v2 = 2*(3/2)*10 / 5 = 6
        [3, 2, 10, 1, 3], // v2 = 3*(4/3)*10 / 5 = 8
        [2, 2, 12, 1, 2], // v2 = 2*(3/2)*12 / 4 = 9
        [4, 2, 9, 1, 3], // v2 = 4*(4/3)*9 / 6 = 8
      ]);
      const e = eNum / eDen;
      const v2 = (m1 * (1 + e) * u1) / (m1 + m2);
      const v1 = v2 - e * u1;
      return {
        title_en: "Direct Collision with Coefficient of Restitution",
        title_si: "ප්‍රත්‍යාගමන සංගුණකය සහිත ඍජු ගැටුම",
        prompt_en: `A smooth sphere $A$ of mass $${m1}\\text{ kg}$ moving at $${u1}\\text{ m s}^{-1}$ collides directly with a stationary smooth sphere $B$ of mass $${m2}\\text{ kg}$ on a smooth horizontal table. The coefficient of restitution between the spheres is $e = \\frac{${eNum}}{${eDen}}$. Find the speed of sphere $B$ immediately after the collision (in $\\text{m s}^{-1}$).`,
        prompt_si: `සුමට තිරස් මේසයක් මත $${u1}\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ගමන් කරන $${m1}\\text{ kg}$ ස්කන්ධැති $A$ ගෝලයක්, නිශ්චලව පවතින $${m2}\\text{ kg}$ ස්කන්ධැති $B$ ගෝලය සමඟ ඍජුව ගැටේ. ගෝල අතර ප්‍රත්‍යාගමන සංගුණකය $e = \\frac{${eNum}}{${eDen}}$ වේ. ගැටුමෙන් පසු $B$ ගෝලයේ ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.`,
        equation_latex: `m_1 = ${m1}\\text{ kg}, \\; u_1 = ${u1}\\text{ m s}^{-1}, \\; m_2 = ${m2}\\text{ kg}, \\; u_2 = 0, \\; e = \\frac{${eNum}}{${eDen}}`,
        answer_type: "unit_numeric",
        required_unit: "m/s",
        answer_key: String(v2),
        accepted_forms: [String(v2), `${v2} m/s`, `${v2} m s^-1`],
        assumptions_en: "Direct central impact along the line of centres on a frictionless surface.",
        assumptions_si: "ඝර්ෂණ රහිත තලයක කේන්ද්‍ර රේඛාව ඔස්සේ ඍජු ගැටුමකි.",
        hints: makeHints(
          "Combine conservation of linear momentum with Newton's experimental law of restitution.",
          "රේඛීය ගම්‍යතා සංස්ථිතිය සහ නිව්ටන්ගේ ප්‍රත්‍යාගමන නියමය ඒකාබද්ධ කරන්න.",
          "Momentum: $m_1 v_1 + m_2 v_2 = m_1 u_1$. Restitution: $v_2 - v_1 = e u_1$.",
          "ගම්‍යතාව: $m_1 v_1 + m_2 v_2 = m_1 u_1$. ප්‍රත්‍යාගමන නියමය: $v_2 - v_1 = e u_1$.",
          `Substitute $v_1 = v_2 - ${e * u1}$ into the momentum equation.`,
          `ගම්‍යතා සමීකරණයට $v_1 = v_2 - ${e * u1}$ ආදේශ කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Solve simultaneously for post-impact speed $v_2$ of sphere $B$.",
          concept_en: "Conservation of momentum and $v_2 - v_1 = e(u_1 - u_2)$.",
          method_en: "Eliminate $v_1$ using Newton's experimental law.",
          steps_en: `1. Momentum: $${m1}v_1 + ${m2}v_2 = ${m1 * u1}$.\n2. Restitution: $v_2 - v_1 = \\frac{${eNum}}{${eDen}}(${u1}) = ${e * u1} \\Rightarrow v_1 = v_2 - ${e * u1}$.\n3. Substituting: $${m1}(v_2 - ${e * u1}) + ${m2}v_2 = ${m1 * u1} \\Rightarrow ${m1 + m2}v_2 = ${m1 * u1 + m1 * e * u1} \\Rightarrow v_2 = ${v2}\\text{ m s}^{-1}$.`,
          final_answer_en: `$${v2}\\text{ m s}^{-1}$`,
          verification_en: `With $v_1 = ${v1}$ and $v_2 = ${v2}$: momentum $= ${m1 * v1 + m2 * v2} = ${m1 * u1}$, separation/approach $= ${(v2 - v1) / u1} = e$, and final KE $\\le$ initial KE.`,
          common_mistakes_en: "Writing $v_1 - v_2 = e u_1$ with the wrong sign for the separation velocity.",
          takeaway_en: "Always verify that post-impact kinetic energy never exceeds pre-impact kinetic energy.",
        }),
        independentVerify: (val) => {
          const v1Check = val - e * u1;
          const momOk = Math.abs(m1 * v1Check + m2 * val - m1 * u1) < 1e-6;
          const keBefore = 0.5 * m1 * u1 * u1;
          const keAfter = 0.5 * m1 * v1Check * v1Check + 0.5 * m2 * val * val;
          return momOk && keAfter <= keBefore + 1e-6;
        },
      };
    },
  },

  // 18. Collisions (Kinetic Energy Lost in Impact)
  {
    id: "app-collision-ke-loss",
    version: "1.0",
    subject: "applied",
    chapter: "Collisions",
    subtopic: "Kinetic Energy Loss in Direct Inelastic Collision",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      // Reduced mass formula: Delta KE = 0.5 * (m1*m2/(m1+m2)) * (1 - e^2) * (u1 - u2)^2
      const [m1, m2, u1, u2, eNum, eDen] = pick(rng, [
        [2, 2, 10, 2, 1, 2], // mu=1, (1-1/4)=3/4, du^2=64 => 0.5*1*3/4*64 = 24
        [3, 6, 8, -4, 1, 2], // mu=2, 3/4, du^2=144 => 0.5*2*3/4*144 = 108
        [4, 4, 6, -4, 3, 5], // mu=2, 16/25, du^2=100 => 0.5*2*16/25*100 = 64
      ]);
      const e = eNum / eDen;
      const keLoss = 0.5 * ((m1 * m2) / (m1 + m2)) * (1 - e * e) * (u1 - u2) * (u1 - u2);
      return {
        title_en: "Kinetic Energy Lost in a Direct Collision",
        title_si: "ඍජු ගැටුමකදී හානි වන චාලක ශක්තිය",
        prompt_en: `Two smooth spheres of masses $${m1}\\text{ kg}$ and $${m2}\\text{ kg}$ move along the same straight line with velocities $${u1}\\text{ m s}^{-1}$ and $${u2}\\text{ m s}^{-1}$ respectively, and collide directly with coefficient of restitution $e = \\frac{${eNum}}{${eDen}}$. Find the total kinetic energy lost during the impact (in $\\text{J}$).`,
        prompt_si: `$${m1}\\text{ kg}$ සහ $${m2}\\text{ kg}$ ස්කන්ධ ඇති සුමට ගෝල දෙකක් එකම සරල රේඛාවක් ඔස්සේ පිළිවෙළින් $${u1}\\text{ m s}^{-1}$ සහ $${u2}\\text{ m s}^{-1}$ ප්‍රවේගවලින් ගමන් කර $e = \\frac{${eNum}}{${eDen}}$ ප්‍රත්‍යාගමන සංගුණකයකින් ඍජුව ගැටේ. ගැටුමේදී හානි වන මුළු චාලක ශක්තිය ($\\text{J}$ වලින්) සොයන්න.`,
        equation_latex: `m_1 = ${m1}\\text{ kg}, \\; m_2 = ${m2}\\text{ kg}, \\; u_1 = ${u1}, \\; u_2 = ${u2}, \\; e = \\frac{${eNum}}{${eDen}}`,
        answer_type: "unit_numeric",
        required_unit: "J",
        answer_key: String(keLoss),
        accepted_forms: [String(keLoss), `${keLoss} J`],
        assumptions_en: "Velocities are signed along the same straight line.",
        assumptions_si: "ප්‍රවේග එකම සරල රේඛාව ඔස්සේ ලකුණු සහිතව දී ඇත.",
        hints: makeHints(
          "You can either find both post-collision velocities $v_1, v_2$ first or use the reduced-mass energy loss formula.",
          "ගැටුමෙන් පසු ප්‍රවේග $v_1, v_2$ සොයා හෝ ඌනිත ස්කන්ධ සූත්‍රය මගින් ශක්ති හානිය ගණනය කළ හැක.",
          "$\\Delta K = \\frac{1}{2}\\frac{m_1 m_2}{m_1 + m_2}(1 - e^2)(u_1 - u_2)^2$.",
          "$\\Delta K = \\frac{1}{2}\\frac{m_1 m_2}{m_1 + m_2}(1 - e^2)(u_1 - u_2)^2$ සම්බන්ධතාව යොදන්න.",
          `Compute the relative approach speed $u_1 - u_2 = ${u1 - u2}\\text{ m s}^{-1}$.`,
          `සාපේක්ෂ ප්‍රවේශ ප්‍රවේගය $u_1 - u_2 = ${u1 - u2}\\text{ m s}^{-1}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Determine mechanical energy dissipated into heat and sound during the collision.",
          concept_en: "Energy loss depends only on the reduced mass, $1 - e^2$, and the relative approach speed squared.",
          method_en: "Apply $\\Delta K = \\frac{1}{2}\\frac{m_1 m_2}{m_1+m_2}(1-e^2)(u_1-u_2)^2$.",
          steps_en: `1. Reduced mass: $\\frac{${m1} \\times ${m2}}{${m1 + m2}} = ${(m1 * m2) / (m1 + m2)}\\text{ kg}$.\n2. $1 - e^2 = 1 - \\frac{${eNum * eNum}}{${eDen * eDen}} = ${fracTex(eDen * eDen - eNum * eNum, eDen * eDen)}$.\n3. $\\Delta K = \\frac{1}{2}(${(m1 * m2) / (m1 + m2)})\\left(${fracTex(eDen * eDen - eNum * eNum, eDen * eDen)}\\right)(${u1 - u2})^2 = ${keLoss}\\text{ J}$.`,
          final_answer_en: `$${keLoss}\\text{ J}$`,
          verification_en: "Directly computing $v_1, v_2$ from momentum + restitution and subtracting $\\frac{1}{2}m_1 v_1^2 + \\frac{1}{2}m_2 v_2^2$ gives the exact same loss.",
          common_mistakes_en: "Forgetting the negative sign on $u_2$ when spheres move towards each other.",
          takeaway_en: "Kinetic energy loss vanishes precisely when $e = 1$ (perfectly elastic).",
        }),
        independentVerify: (val) => {
          const P = m1 * u1 + m2 * u2;
          const relSep = e * (u1 - u2);
          const v2 = (P + m1 * relSep) / (m1 + m2);
          const v1 = v2 - relSep;
          const kBefore = 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2;
          const kAfter = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
          return Math.abs(kBefore - kAfter - val) < 1e-6;
        },
      };
    },
  },

  // 19. Circular Motion (Conical Pendulum Angular Speed)
  {
    id: "app-circular-conical-pendulum",
    version: "1.0",
    subject: "applied",
    chapter: "Circular Motion",
    subtopic: "Conical Pendulum Angular Velocity",
    difficulties: ["hard"],
    estimated_minutes: 8,
    build(rng) {
      // omega^2 = g / (L cos(theta)) = g / h. Choose h so omega is clean integer with g=10!
      const [h, omega] = pick(rng, [
        [2.5, 2], // 10 / 2.5 = 4 -> omega = 2
        [0.4, 5], // 10 / 0.4 = 25 -> omega = 5
        [0.625, 4], // 10 / 0.625 = 16 -> omega = 4
        [10, 1], // 10 / 10 = 1 -> omega = 1
      ]);
      const g = 10;
      return {
        title_en: "Angular Speed of a Conical Pendulum",
        title_si: "කේතුක අවලම්බයක කෝණික ප්‍රවේගය",
        prompt_en: `A small bob is attached to a fixed point by a light inextensible string and moves in a horizontal circle as a conical pendulum. The vertical depth of the circular path below the point of suspension is $h = ${h}\\text{ m}$. Taking $g = 10\\text{ m s}^{-2}$, find the constant angular speed $\\omega$ of the bob (in $\\text{rad s}^{-1}$).`,
        prompt_si: `ස්ථිර ලක්ෂ්‍යයකින් සැහැල්ලු නොඇදෙන තන්තුවකින් එල්ලූ කුඩා ගෝලයක් කේතුක අවලම්බයක් ලෙස තිරස් වෘත්තයක චලනය වේ. එල්ලුම් ලක්ෂ්‍යයේ සිට වෘත්තාකාර තලයට ඇති සිරස් ගැඹුර $h = ${h}\\text{ m}$ වේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන ගෝලයේ නියත කෝණික ප්‍රවේගය $\\omega$ ($\\text{rad s}^{-1}$ වලින්) සොයන්න.`,
        equation_latex: `h = L\\cos\\theta = ${h}\\text{ m}, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "rad/s",
        answer_key: String(omega),
        accepted_forms: [String(omega), `${omega} rad/s`, `${omega} rad s^-1`],
        diagram_spec: {
          kind: "circular_motion",
          title_en: "Conical Pendulum Geometry",
          title_si: "කේතුක අවලම්බ ජ්‍යාමිතිය",
          hLabel: `h = ${h} m`,
          alt_en: `Conical pendulum suspended from a fixed apex with vertical height h=${h} m to the horizontal circular orbit.`,
          alt_si: `ස්ථිර ශීර්ෂයකින් h=${h} m සිරස් ගැඹුරින් පිහිටි තිරස් වෘත්තාකාර පථයක භ්‍රමණය වන කේතුක අවලම්බය.`,
        },
        assumptions_en: "Air resistance is neglected and the bob moves in a steady horizontal circle.",
        assumptions_si: "වායු ප්‍රතිරෝධය නොසලකා හරින අතර ගෝලය නියත තිරස් වෘත්තයක චලනය වේ.",
        hints: makeHints(
          "Resolve the string tension $T$ vertically (balancing $mg$) and horizontally (providing centripetal force $m r \\omega^2$).",
          "තන්තු ආතතිය $T$ සිරස්ව ($mg$ සමතුලිත කිරීමට) සහ තිරස්ව (කේන්ද්‍රාභිසාරී බලය $mr\\omega^2$ සැපයීමට) විභේදනය කරන්න.",
          "With string length $L$ and semi-vertical angle $\\theta$, $r = L\\sin\\theta$ and $h = L\\cos\\theta$.",
          "තන්තු දිග $L$ සහ අර්ධ ශීර්ෂ කෝණය $\\theta$ නම්, $r = L\\sin\\theta$ සහ $h = L\\cos\\theta$ වේ.",
          "Divide $T\\sin\\theta = m(L\\sin\\theta)\\omega^2$ by $T\\cos\\theta = mg$ to eliminate both $T$ and $\\sin\\theta$.",
          "$T\\sin\\theta = m(L\\sin\\theta)\\omega^2$ සමීකරණය $T\\cos\\theta = mg$ මගින් බෙදන්න.",
        ),
        solution: makeSolution({
          understanding_en: "Find the angular speed $\\omega$ purely from the vertical depth $h$.",
          concept_en: "Vertical equilibrium $T\\cos\\theta = mg$ and radial equation $T\\sin\\theta = mL\\sin\\theta\\,\\omega^2$.",
          method_en: "Cancel $\\sin\\theta$ and $T$ to obtain $\\omega^2 = g/h$.",
          steps_en: `1. $T = mL\\omega^2$ from the radial equation.\n2. Substitute into vertical equilibrium: $mL\\omega^2\\cos\\theta = mg$.\n3. Since $L\\cos\\theta = h$, $\\omega = \\sqrt{\\frac{g}{h}} = \\sqrt{\\frac{10}{${h}}} = ${omega}\\text{ rad s}^{-1}$.`,
          final_answer_en: `$${omega}\\text{ rad s}^{-1}$`,
          verification_en: `Testing with $L = ${h * 2}\\text{ m}$, $\\cos\\theta = 0.5$: $T = mL\\omega^2$ satisfies both $T\\cos\\theta = mg$ and $T\\sin\\theta = mr\\omega^2$.`,
          common_mistakes_en: "Assuming the string length $L$ or bob mass $m$ must be given.",
          takeaway_en: "The period of a conical pendulum depends only on the vertical height $h$, not on mass or radius.",
        }),
        independentVerify: (val) => {
          const L = h * 1.5;
          const cosT = h / L;
          const sinT = Math.sqrt(1 - cosT * cosT);
          const T = (1 * g) / cosT;
          const r = L * sinT;
          return Math.abs(T * sinT - 1 * r * val * val) < 1e-6;
        },
      };
    },
  },

  // 20. Circular Motion (Vertical Circle — Minimum Speed at Lowest Point for Complete Loop)
  {
    id: "app-circular-vertical-loop",
    version: "1.0",
    subject: "applied",
    chapter: "Circular Motion",
    subtopic: "Complete Vertical Circle on a Light String",
    difficulties: ["very_hard"],
    estimated_minutes: 10,
    build(rng) {
      // u_min = sqrt(5gR). With g=10, pick R so 50R is perfect square: R=0.5 (u=5), R=2 (u=10), R=4.5 (u=15), R=8 (u=20)
      const [R, uMin] = pick(rng, [
        [0.5, 5],
        [2, 10],
        [4.5, 15],
        [8, 20],
      ]);
      const g = 10;
      return {
        title_en: "Minimum Launch Speed for a Vertical Circle",
        title_si: "සිරස් වෘත්තයක් සම්පූර්ණ කිරීමට අවම ප්‍රවේගය",
        prompt_en: `A small particle is attached to one end of a light inextensible string of length $R = ${R}\\text{ m}$, whose other end is fixed. The particle hangs at its lowest point and is given a horizontal projection speed $u$. Taking $g = 10\\text{ m s}^{-2}$, find the minimum value of $u$ required for the particle to describe complete vertical circles (in $\\text{m s}^{-1}$).`,
        prompt_si: `$R = ${R}\\text{ m}$ දිගැති සැහැල්ලු නොඇදෙන තන්තුවක එක් කෙළවරක ස්ථිර ලක්ෂ්‍යයකට සවි කර අනෙක් කෙළවරේ කුඩා අංශුවක් එල්ලා ඇත. අංශුව එහි පහළම ලක්ෂ්‍යයේදී $u$ තිරස් ප්‍රවේගයකින් ප්‍රක්ෂේපණය කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන අංශුව සම්පූර්ණ සිරස් වෘත්ත චලිතයක් සිදු කිරීමට අවශ්‍ය අවම $u$ අගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.`,
        equation_latex: `R = ${R}\\text{ m}, \\quad T_{\\text{top}} \\ge 0, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m/s",
        answer_key: String(uMin),
        accepted_forms: [String(uMin), `${uMin} m/s`, `${uMin} m s^-1`],
        assumptions_en: "The string can pull (tension $T \\ge 0$) but cannot push; air resistance is negligible.",
        assumptions_si: "තන්තුවට ආතතිය ($T \\ge 0$) පමණක් දැරිය හැකි අතර වායු ප්‍රතිරෝධය නොසලකා හරී.",
        hints: makeHints(
          "For a string (unlike a rigid rod), the string must remain taut at the highest point: $T_{\\text{top}} \\ge 0$.",
          "තන්තුවක් සඳහා (දෘඪ දණ්ඩකට වඩා වෙනස්ව) ඉහළම ලක්ෂ්‍යයේදී තන්තුව ඇදී පැවතිය යුතුය: $T_{\\text{top}} \\ge 0$.",
          "At the highest point, $T_{\\text{top}} + mg = \\frac{mv_{\\text{top}}^2}{R}$, so $v_{\\text{top}}^2 \\ge gR$.",
          "ඉහළම ලක්ෂ්‍යයේදී $T_{\\text{top}} + mg = \\frac{mv_{\\text{top}}^2}{R}$ බැවින් $v_{\\text{top}}^2 \\ge gR$ විය යුතුය.",
          "Apply conservation of energy between lowest and highest points (vertical rise $2R$): $\\frac{1}{2}mu^2 = \\frac{1}{2}mv_{\\text{top}}^2 + mg(2R)$.",
          "පහළම සහ ඉහළම ලක්ෂ්‍ය අතර ශක්ති සංස්ථිතිය යොදන්න: $\\frac{1}{2}mu^2 = \\frac{1}{2}mv_{\\text{top}}^2 + mg(2R)$.",
        ),
        solution: makeSolution({
          understanding_en: "Find the critical launch speed $u$ so tension just reaches zero at the apex.",
          concept_en: "Circular dynamics at apex ($v_{\\text{top}}^2 \\ge gR$) coupled with energy conservation.",
          method_en: "Combine $v_{\\text{top}}^2 = gR$ with $u^2 = v_{\\text{top}}^2 + 4gR$.",
          steps_en: `1. Critical condition at top: $T_{\\text{top}} = 0 \\Rightarrow v_{\\text{top}}^2 = gR$.\n2. Conservation of energy over vertical rise $2R$: $u^2 = v_{\\text{top}}^2 + 2g(2R) = 5gR$.\n3. $u = \\sqrt{5(10)(${R})} = \\sqrt{${5 * g * R}} = ${uMin}\\text{ m s}^{-1}$.`,
          final_answer_en: `$${uMin}\\text{ m s}^{-1}$`,
          verification_en: `At the top, $v^2 = u^2 - 4gR = ${uMin * uMin - 4 * g * R} = ${g * R} = gR$, giving $T_{\\text{top}} = 0$ precisely.`,
          common_mistakes_en: "Using $v_{\\text{top}} = 0$ (which applies to a light rigid rod, giving $\\sqrt{4gR}$) instead of $T_{\\text{top}} = 0$.",
          takeaway_en: "Memorise the physical difference: light string needs $\\sqrt{5gR}$, whereas a light rigid rod needs $\\sqrt{4gR}$.",
        }),
        independentVerify: (val) => {
          const vTopSq = val * val - 4 * g * R;
          const tTopOverM = vTopSq / R - g;
          return Math.abs(tTopOverM) < 1e-6;
        },
      };
    },
  },

  // 21. Simple Harmonic Motion (Maximum Speed & Amplitude from Two Positions)
  {
    id: "app-shm-amplitude-from-two-points",
    version: "1.0",
    subject: "applied",
    chapter: "Simple Harmonic Motion",
    subtopic: "Speed-Displacement Relation $v^2 = \\omega^2(a^2 - x^2)$",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      // Pick clean omega and amplitude a = 5 or 10 or 13
      const [a, x1, y1, x2, y2, omega] = pick(rng, [
        [5, 3, 4, 4, 3, 2], // v1 = 8, v2 = 6
        [5, 3, 4, 4, 3, 3], // v1 = 12, v2 = 9
        [10, 6, 8, 8, 6, 2], // v1 = 16, v2 = 12
        [13, 5, 12, 12, 5, 2], // v1 = 24, v2 = 10
      ]);
      const v1 = omega * y1;
      const v2 = omega * y2;
      const vMax = omega * a;
      return {
        title_en: "Maximum Speed in Simple Harmonic Motion",
        title_si: "සරල අනුවර්තී චලිතයක උපරිම ප්‍රවේගය",
        prompt_en: `A particle performs simple harmonic motion about a centre $O$. When its displacement from $O$ is $${x1}\\text{ m}$, its speed is $${v1}\\text{ m s}^{-1}$; when its displacement is $${x2}\\text{ m}$, its speed is $${v2}\\text{ m s}^{-1}$. Find the maximum speed of the particle during the motion (in $\\text{m s}^{-1}$).`,
        prompt_si: `$O$ කේන්ද්‍රය වටා සරල අනුවර්තී චලිතයක යෙදෙන අංශුවක $O$ සිට විස්ථාපනය $${x1}\\text{ m}$ වන විට ප්‍රවේගය $${v1}\\text{ m s}^{-1}$ ද, විස්ථාපනය $${x2}\\text{ m}$ වන විට ප්‍රවේගය $${v2}\\text{ m s}^{-1}$ ද වේ. චලිතය තුළ අංශුවේ උපරිම ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.`,
        equation_latex: `v^2 = \\omega^2(a^2 - x^2), \\quad (x_1, v_1) = (${x1}, ${v1}), \\; (x_2, v_2) = (${x2}, ${v2})`,
        answer_type: "unit_numeric",
        required_unit: "m/s",
        answer_key: String(vMax),
        accepted_forms: [String(vMax), `${vMax} m/s`, `${vMax} m s^-1`],
        assumptions_en: "Simple harmonic motion has constant angular frequency $\\omega$ and amplitude $a$.",
        assumptions_si: "සරල අනුවර්තී චලිතයේ කෝණික සංඛ්‍යාතය $\\omega$ සහ විස්තාරය $a$ නියත වේ.",
        hints: makeHints(
          "Use the energy/speed-displacement equation $v^2 = \\omega^2(a^2 - x^2)$ at both given positions.",
          "දී ඇති ස්ථාන දෙකටම $v^2 = \\omega^2(a^2 - x^2)$ සමීකරණය යොදන්න.",
          "Subtract the two equations to eliminate $\\omega^2 a^2$ and solve for $\\omega^2$ first.",
          "$\\omega^2 a^2$ ඉවත් කර $\\omega^2$ සෙවීමට සමීකරණ දෙක අඩු කරන්න.",
          `Compute $\\omega^2 = \\frac{${v1}^2 - ${v2}^2}{${x2}^2 - ${x1}^2}$, then find $a$ and $v_{\\max} = \\omega a$.`,
          `$\\omega^2 = \\frac{${v1}^2 - ${v2}^2}{${x2}^2 - ${x1}^2}$ සොයා, ඉන්පසු $a$ සහ $v_{\\max} = \\omega a$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Extract $\\omega$ and $a$ from two $(x, v)$ pairs, then compute $v_{\\max} = \\omega a$.",
          concept_en: "$v^2 = \\omega^2(a^2 - x^2)$ and maximum speed occurs at $x = 0$: $v_{\\max} = \\omega a$.",
          method_en: "Subtract the squared equations to solve for $\\omega^2$, then $a^2$.",
          steps_en: `1. $v_1^2 - v_2^2 = \\omega^2(x_2^2 - x_1^2) \\Rightarrow ${v1 * v1 - v2 * v2} = \\omega^2(${x2 * x2 - x1 * x1}) \\Rightarrow \\omega = ${omega}\\text{ rad s}^{-1}$.\n2. $a^2 = x_1^2 + \\frac{v_1^2}{\\omega^2} = ${x1 * x1} + ${y1 * y1} = ${a * a} \\Rightarrow a = ${a}\\text{ m}$.\n3. $v_{\\max} = \\omega a = ${omega} \\times ${a} = ${vMax}\\text{ m s}^{-1}$.`,
          final_answer_en: `$${vMax}\\text{ m s}^{-1}$`,
          verification_en: `Check both points: $v_{\\max}^2 - \\omega^2 x_1^2 = ${vMax * vMax - omega * omega * x1 * x1} = ${v1 * v1}$, and $v_{\\max}^2 - \\omega^2 x_2^2 = ${vMax * vMax - omega * omega * x2 * x2} = ${v2 * v2}$.`,
          common_mistakes_en: "Reversing $x_2^2 - x_1^2$ and getting a negative value for $\\omega^2$.",
          takeaway_en: "Two $(x, v)$ observations completely determine an SHM oscillator.",
        }),
        independentVerify: (val) => {
          const wSq = (v1 * v1 - v2 * v2) / (x2 * x2 - x1 * x1);
          const vMaxSq = v1 * v1 + wSq * x1 * x1;
          return wSq > 0 && Math.abs(Math.sqrt(vMaxSq) - val) < 1e-6;
        },
      };
    },
  },

  // 22. Simple Harmonic Motion (Exact Phase Time Between Two Displacements)
  {
    id: "app-shm-phase-time",
    version: "1.0",
    subject: "applied",
    chapter: "Simple Harmonic Motion",
    subtopic: "Time Taken Between Two Displacements Using Phase",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 9,
    build(rng) {
      // x(t) = a sin(omega t); time from x=0 to x=a/2 is pi/(6*omega), or from x=a/2 to x=a is pi/(3*omega)
      const omega = pick(rng, [2, 3, 4, 6]);
      const mode = pick(rng, ["center_to_half", "half_to_end"]);
      const den = mode === "center_to_half" ? 6 * omega : 3 * omega;
      const ansKey = `pi/${den}`;
      return {
        title_en: "Exact Time Between SHM Displacements",
        title_si: "සරල අනුවර්තී චලිතයේ ස්ථාන දෙකක් අතර කාලය",
        prompt_en: mode === "center_to_half"
          ? `A particle moves in simple harmonic motion of amplitude $a$ and angular frequency $\\omega = ${omega}\\text{ rad s}^{-1}$. Find the exact shortest time (in seconds) taken to travel from the centre of oscillation $x = 0$ to $x = \\frac{a}{2}$.`
          : `A particle moves in simple harmonic motion of amplitude $a$ and angular frequency $\\omega = ${omega}\\text{ rad s}^{-1}$. Find the exact shortest time (in seconds) taken to travel from $x = \\frac{a}{2}$ to the endpoint $x = a$.`,
        prompt_si: `විස්තාරය $a$ සහ කෝණික සංඛ්‍යාතය $\\omega = ${omega}\\text{ rad s}^{-1}$ වන සරල අනුවර්තී චලිතයක යෙදෙන අංශුවක් ${mode === "center_to_half" ? "$x = 0$ කේන්ද්‍රයේ සිට $x = \\frac{a}{2}$ දක්වා" : "$x = \\frac{a}{2}$ සිට $x = a$ අන්තය දක්වා"} ගමන් කිරීමට ගතවන අවම නිවැරදි කාලය (තත්පර වලින්) සොයන්න.`,
        equation_latex: `x(t) = a\\sin(${omega}t), \\quad ${mode === "center_to_half" ? "0 \\to \\frac{a}{2}" : "\\frac{a}{2} \\to a"}`,
        answer_type: "exact",
        answer_key: ansKey,
        accepted_forms: [ansKey, `pi/(${den})`],
        assumptions_en: "Express your answer as an exact multiple of $\\pi$ (in seconds).",
        assumptions_si: "පිළිතුර $\\pi$ ඇසුරෙන් නිවැරදි ප්‍රකාශනයක් ලෙස දෙන්න.",
        hints: makeHints(
          "In SHM, displacement is the projection of uniform circular motion with angular speed $\\omega$.",
          "සරල අනුවර්තී චලිතය $\\omega$ කෝණික ප්‍රවේගයෙන් සිදුවන ඒකාකාර වෘත්ත චලිතයක ප්‍රක්ෂේපණයකි.",
          "Solve $\\sin(\\omega t) = \\frac{1}{2}$ in radians ($\\pi/6$) and $\\sin(\\omega t) = 1$ ($\\pi/2$).",
          "රේඩියන් වලින් $\\sin(\\omega t) = \\frac{1}{2} \\Rightarrow \\pi/6$ සහ $\\sin(\\omega t) = 1 \\Rightarrow \\pi/2$ භාවිත කරන්න.",
          mode === "center_to_half"
            ? `Set $${omega}t = \\frac{\\pi}{6}$.`
            : `Compute $\\Delta(\\omega t) = \\frac{\\pi}{2} - \\frac{\\pi}{6} = \\frac{\\pi}{3}$.`,
          mode === "center_to_half"
            ? `$${omega}t = \\frac{\\pi}{6}$ ලෙස සකසන්න.`
            : `$\\Delta(\\omega t) = \\frac{\\pi}{2} - \\frac{\\pi}{6} = \\frac{\\pi}{3}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Calculate exact SHM travel time using the sinusoidal phase angle.",
          concept_en: "Time equals phase difference divided by $\\omega$: $\\Delta t = \\frac{\\Delta\\phi}{\\omega}$.",
          method_en: "Match endpoints to $\\arcsin(x/a)$ in radians.",
          steps_en: mode === "center_to_half"
            ? `1. At $x = 0$, $\\phi_1 = 0$. At $x = a/2$, $\\phi_2 = \\arcsin(1/2) = \\frac{\\pi}{6}$.\n2. $t = \\frac{\\pi/6}{${omega}} = \\frac{\\pi}{${den}}\\text{ s}$.`
            : `1. At $x = a/2$, $\\phi_1 = \\frac{\\pi}{6}$. At $x = a$, $\\phi_2 = \\frac{\\pi}{2}$.\n2. $\\Delta\\phi = \\frac{\\pi}{3}$, so $t = \\frac{\\pi/3}{${omega}} = \\frac{\\pi}{${den}}\\text{ s}$.`,
          final_answer_en: `$\\frac{\\pi}{${den}}\\text{ s}$`,
          verification_en: `Notice traveling $0 \\to a/2$ takes half as long as $a/2 \\to a$ because the particle moves fastest near $O$!`,
          common_mistakes_en: "Assuming the particle takes the same time ($T/8$) for both halves of the amplitude.",
          takeaway_en: "SHM is non-uniform: the outer half of the amplitude takes twice as long as the inner half.",
        }),
        independentVerify: (val) => {
          // Numerical integration of dt = dx / (omega * sqrt(1 - u^2))
          const exact = mode === "center_to_half"
            ? simpsonIntegrate((u) => 1 / (omega * Math.sqrt(1 - u * u)), 0, 0.5, 400)
            : Math.PI / (2 * omega) - simpsonIntegrate((u) => 1 / (omega * Math.sqrt(1 - u * u)), 0, 0.5, 400);
          return Math.abs(exact - val) < 1e-5;
        },
      };
    },
  },

  // 23. Statics (Equilibrium of Concurrent Forces / Lami's Theorem)
  {
    id: "app-statics-lami-equilibrium",
    version: "1.0",
    subject: "applied",
    chapter: "Equilibrium of Rigid Bodies",
    subtopic: "Three Concurrent Forces & Lami's Theorem",
    difficulties: ["medium"],
    estimated_minutes: 7,
    build(rng) {
      // Weight W suspended by two strings making 30° and 60° to horizontal (so strings are perpendicular: 90° between them!)
      // T1 (at 30° to horizontal) = W sin 30 = W/2; T2 (at 60° to horizontal) = W cos 30 = W*sqrt(3)/2
      // Let's use 3-4-5 right triangle! String 1 makes angle alpha (cos=4/5, sin=3/5) to horiz, String 2 makes 90-alpha (cos=3/5, sin=4/5).
      // Since strings are perpendicular: T1 = W sin(alpha) = 3W/5, T2 = W cos(alpha) = 4W/5!
      const W = pick(rng, [50, 75, 100, 125, 150]);
      const which = pick(rng, ["shorter", "longer"]);
      // String A at angle alpha (sin=3/5, cos=4/5) to horizontal; String B perpendicular to A (sin=4/5, cos=3/5) to horizontal.
      // Horizontal: T_A*(4/5) = T_B*(3/5) => T_A = (3/4)T_B. Vertical: T_A*(3/5) + T_B*(4/5) = W => T_A = 3W/5, T_B = 4W/5.
      const T = which === "shorter" ? (4 * W) / 5 : (3 * W) / 5;
      return {
        title_en: "Tension in Perpendicular Supporting Strings",
        title_si: "ලම්බක ආධාරක තන්තු දෙකක ආතතිය",
        prompt_en: `A weight of $${W}\\text{ N}$ is suspended in equilibrium by two light strings $A$ and $B$ that are perpendicular to each other. String $A$ is inclined at an angle $\\alpha$ to the horizontal where $\\sin\\alpha = \\frac{3}{5}$, and string $B$ is inclined at $90^\\circ - \\alpha$ to the horizontal on the opposite side. Find the tension in string $${which === "shorter" ? "B" : "A"}$ (in $\\text{N}$).`,
        prompt_si: `$${W}\\text{ N}$ බරක් එකිනෙකට ලම්බක වන $A$ සහ $B$ සැහැල්ලු තන්තු දෙකකින් සමතුලිතව එල්ලා ඇත. $A$ තන්තුව තිරසට $\\sin\\alpha = \\frac{3}{5}$ වන $\\alpha$ කෝණයකින්ද, $B$ තන්තුව අනෙක් පසින් තිරසට $90^\\circ - \\alpha$ කෝණයකින්ද ආනතව පවතී. $${which === "shorter" ? "B" : "A"}$ තන්තුවේ ආතතිය ($\\text{N}$ වලින්) සොයන්න.`,
        equation_latex: `W = ${W}\\text{ N}, \\quad \\angle(A, B) = 90^\\circ, \\quad \\sin\\alpha = \\frac{3}{5}`,
        answer_type: "unit_numeric",
        required_unit: "N",
        answer_key: String(T),
        accepted_forms: [String(T), `${T} N`],
        assumptions_en: "Strings are light and meet at a single point in a vertical plane.",
        assumptions_si: "තන්තු සැහැල්ලු වන අතර සිරස් තලයක එක් ලක්ෂ්‍යයකදී හමුවේ.",
        hints: makeHints(
          "Because the two strings are perpendicular, resolving along the direction of each string decouples $T_A$ and $T_B$ immediately!",
          "තන්තු දෙක ලම්බක බැවින් එක් එක් තන්තුව දිගේ බල විභේදනය කළ විට $T_A$ සහ $T_B$ කෙළින්ම වෙන්ව ලැබේ.",
          "Alternatively, use Lami's theorem or horizontal and vertical equilibrium equations.",
          "නැතහොත් ලැමීගේ ප්‍රමේයය හෝ තිරස් හා සිරස් සමතුලිතතා සමීකරණ භාවිත කරන්න.",
          `Resolving along string $A$: $T_A = W\\sin\\alpha$; along string $B$: $T_B = W\\cos\\alpha$.`,
          `$A$ තන්තුව දිගේ: $T_A = W\\sin\\alpha$; $B$ තන්තුව දිගේ: $T_B = W\\cos\\alpha$.`,
        ),
        solution: makeSolution({
          understanding_en: "Determine one string tension for a weight held by two perpendicular strings.",
          concept_en: "Triangle of forces / resolving along perpendicular string axes.",
          method_en: "Resolve forces directly along the perpendicular string directions.",
          steps_en: `1. Since strings $A$ and $B$ are at $90^\\circ$, resolving along $A$ gives $T_A = W\\sin\\alpha = \\frac{3}{5}(${W}) = ${(3 * W) / 5}\\text{ N}$.\n2. Resolving along $B$ gives $T_B = W\\cos\\alpha = \\frac{4}{5}(${W}) = ${(4 * W) / 5}\\text{ N}$.`,
          final_answer_en: `$${T}\\text{ N}$`,
          verification_en: `Horizontal check: $T_A\\cos\\alpha = ${(3 * W) / 5 * 0.8} = T_B\\sin\\alpha$; Vertical check: $T_A\\sin\\alpha + T_B\\cos\\alpha = ${W}\\text{ N}$.`,
          common_mistakes_en: "Assuming the flatter string carries the larger tension (in fact the steeper string carries more).",
          takeaway_en: "When two unknown forces are perpendicular, always resolve along them to avoid simultaneous equations.",
        }),
        independentVerify: (val) => {
          const TA = (3 * W) / 5;
          const TB = (4 * W) / 5;
          const horizErr = Math.abs(TA * 0.8 - TB * 0.6);
          const vertErr = Math.abs(TA * 0.6 + TB * 0.8 - W);
          const target = which === "shorter" ? TB : TA;
          return horizErr < 1e-6 && vertErr < 1e-6 && Math.abs(target - val) < 1e-6;
        },
      };
    },
  },

  // 24. Moments (Non-Uniform Beam on Two Supports)
  {
    id: "app-moments-nonuniform-beam",
    version: "1.0",
    subject: "applied",
    chapter: "Moments",
    subtopic: "Equilibrium of a Non-Uniform Rod on Two Supports",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      const L = pick(rng, [6, 8, 10]);
      const dG = pick(rng, [2, 3, 4]); // centre of gravity distance from A (< L)
      const W = pick(rng, [60, 80, 100, 120]);
      const xB = L - 1; // support B at distance L-1 from A; support A at 0
      // Actually put supports at x=0 (A) and x=L (B) or A at x=1, B at x=L-1 so moments are super clean!
      // Put supports at A (x=0) and C (x=dC) where dC divides W*dG cleanly:
      const dC = pick(rng, [4, 5, 6]);
      const actualL = Math.max(L, dC + 2);
      const actualW = pick(rng, [40, 60, 80, 120]); // divisible by 4, 5, 6? 60 and 120 are!
      const Wclean = pick(rng, [60, 120, 180]);
      const R_C = (Wclean * dG) / dC;
      return {
        title_en: "Support Reaction on a Non-Uniform Rod",
        title_si: "ඒකාකාර නොවන දණ්ඩක ආධාරක ප්‍රතික්‍රියාව",
        prompt_en: `A non-uniform rigid rod $AB$ of length $${actualL}\\text{ m}$ and weight $${Wclean}\\text{ N}$ rests horizontally on two smooth supports at $A$ and at a point $C$ which is $${dC}\\text{ m}$ from $A$. The centre of gravity of the rod is $${dG}\\text{ m}$ from $A$. Find the vertical reaction at support $C$ (in $\\text{N}$).`,
        prompt_si: `දිග $${actualL}\\text{ m}$ සහ බර $${Wclean}\\text{ N}$ වන ඒකාකාර නොවන දෘඪ දණ්ඩක් $A$ අන්තයේ සහ $A$ සිට $${dC}\\text{ m}$ දුරින් පිහිටි $C$ ලක්ෂ්‍යයේ තැබූ සුමට ආධාරක දෙකක් මත තිරස්ව සමතුලිතව පවතී. දණ්ඩේ ගුරුත්ව කේන්ද්‍රය $A$ සිට $${dG}\\text{ m}$ දුරින් පිහිටයි නම්, $C$ ආධාරකයේ සිරස් ප්‍රතික්‍රියාව ($\\text{N}$ වලින්) සොයන්න.`,
        equation_latex: `W = ${Wclean}\\text{ N}, \\quad AG = ${dG}\\text{ m}, \\quad AC = ${dC}\\text{ m}`,
        answer_type: "unit_numeric",
        required_unit: "N",
        answer_key: String(R_C),
        accepted_forms: [String(R_C), `${R_C} N`],
        assumptions_en: "The rod is rigid and horizontal; no external loads act other than its own weight.",
        assumptions_si: "දණ්ඩ දෘඪ සහ තිරස් වන අතර එහි බර හැර වෙනත් බාහිර භාර නොමැත.",
        hints: makeHints(
          "Take moments about support $A$ so that the unknown reaction $R_A$ produces zero moment.",
          "නොදන්නා $R_A$ ප්‍රතික්‍රියාව ඉවත් කිරීම සඳහා $A$ ආධාරකය වටා ඝූර්ණ ගන්න.",
          "Clockwise moment of weight about $A$ equals anticlockwise moment of $R_C$ about $A$.",
          "$A$ වටා බරේ දක්ෂිණාවර්ත ඝූර්ණය $R_C$ හි වාමාවර්ත ඝූර්ණයට සමාන වේ.",
          `Solve $R_C \\times ${dC} = ${Wclean} \\times ${dG}$.`,
          `$R_C \\times ${dC} = ${Wclean} \\times ${dG}$ විසඳන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Find the upward reaction $R_C$ on a horizontally supported non-uniform rod.",
          concept_en: "Rotational equilibrium: $\\sum M_A = 0$.",
          method_en: "Take moments about $A$ to isolate $R_C$ directly.",
          steps_en: `1. Taking moments about $A$: $R_C(${dC}) = ${Wclean}(${dG})$.\n2. $R_C = \\frac{${Wclean * dG}}{${dC}} = ${R_C}\\text{ N}$.`,
          final_answer_en: `$${R_C}\\text{ N}$`,
          verification_en: `Then $R_A = W - R_C = ${Wclean - R_C}\\text{ N}$; checking moments about $C$: $R_A(${dC}) = ${(Wclean - R_C) * dC} = ${Wclean}(${dC - dG})$.`,
          common_mistakes_en: "Placing the centre of gravity at the midpoint $L/2$ even though the rod is stated to be non-uniform.",
          takeaway_en: "Choosing the pivot at an unwanted unknown reaction makes moment equations one-line solutions.",
        }),
        independentVerify: (val) => {
          const R_A = Wclean - val;
          const momentAboutC = R_A * dC - Wclean * (dC - dG);
          return Math.abs(momentAboutC) < 1e-6;
        },
      };
    },
  },

  // 25. Equilibrium of Rigid Bodies (Uniform Ladder Against Smooth Wall — Min Friction)
  {
    id: "app-statics-ladder-friction",
    version: "1.0",
    subject: "applied",
    chapter: "Equilibrium of Rigid Bodies",
    subtopic: "Uniform Ladder on Rough Ground Against Smooth Wall",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      // Uniform ladder at angle theta to ground against smooth vertical wall:
      // Moments about base: S * L sin(theta) = W * (L/2) cos(theta) => S = (W/2) cot(theta)
      // Since F = S and R = W, limiting mu_min = F/R = (1/2) cot(theta).
      const [tanN, tanD] = pick(rng, [
        [3, 4], // cot = 4/3 => mu = 2/3
        [4, 3], // cot = 3/4 => mu = 3/8
        [2, 1], // cot = 1/2 => mu = 1/4
        [3, 2], // cot = 2/3 => mu = 1/3
        [5, 2], // cot = 2/5 => mu = 1/5
      ]);
      const ansKey = fracStr(tanD, 2 * tanN);
      const ansTex = fracTex(tanD, 2 * tanN);
      return {
        title_en: "Minimum Friction for a Resting Ladder",
        title_si: "ඉණිමඟක් සමතුලිතව තැබීමට අවම ඝර්ෂණ සංගුණකය",
        prompt_en: `A uniform ladder rests in limiting equilibrium with its foot on rough horizontal ground and its top leaning against a smooth vertical wall. The ladder makes an angle $\\theta$ with the horizontal ground such that $\\tan\\theta = ${fracTex(tanN, tanD)}$. Find the exact minimum coefficient of friction $\\mu$ between the ladder and the ground.`,
        prompt_si: `ඒකාකාර ඉණිමඟක් පහළ කෙළවර රළු තිරස් බිමක සහ ඉහළ කෙළවර සුමට සිරස් බිත්තියකට හේත්තු වී සීමාකාරී සමතුලිතතාවයේ පවතී. ඉණිමඟ තිරස් බිම සමඟ $\\tan\\theta = ${fracTex(tanN, tanD)}$ වන $\\theta$ කෝණයක් සාදයි නම්, ඉණිමඟ සහ බිම අතර අවම ඝර්ෂණ සංගුණකය $\\mu$ නිවැරදි භාගයක් ලෙස සොයන්න.`,
        equation_latex: `\\tan\\theta = ${fracTex(tanN, tanD)}, \\quad \\text{smooth wall}, \\; \\text{rough ground}`,
        answer_type: "exact",
        answer_key: ansKey,
        accepted_forms: [ansKey],
        assumptions_en: "The ladder is uniform and lies in a vertical plane perpendicular to the wall.",
        assumptions_si: "ඉණිමඟ ඒකාකාර වන අතර බිත්තියට ලම්බක සිරස් තලයක පිහිටයි.",
        hints: makeHints(
          "A smooth wall exerts only a horizontal normal reaction $S$ (no vertical friction).",
          "සුමට බිත්තියක් මගින් ක්‍රියා කරන්නේ තිරස් අභිලම්බ ප්‍රතික්‍රියාවක් ($S$) පමණි.",
          "Resolve vertically ($R = W$), horizontally ($F = S$), and take moments about the base of the ladder.",
          "සිරස්ව ($R = W$), තිරස්ව ($F = S$) බල සමතුලිත කර ඉණිමඟේ පාමුල වටා ඝූර්ණ ගන්න.",
          "Taking moments about the base: $S (2a\\sin\\theta) = W (a\\cos\\theta)$, then use $\\mu = F/R = S/W$.",
          "පාමුල වටා ඝූර්ණ: $S (2a\\sin\\theta) = W (a\\cos\\theta)$, ඉන්පසු $\\mu = F/R = S/W$ යොදන්න.",
        ),
        solution: makeSolution({
          understanding_en: "Determine $\\mu_{\\min}$ for a uniform ladder against a smooth wall.",
          concept_en: "Three equilibrium conditions: $\\sum F_x = 0$, $\\sum F_y = 0$, $\\sum M = 0$.",
          method_en: "Take moments about the foot to express $S$ in terms of $W$ and $\\theta$.",
          steps_en: `1. Vertical: $R = W$. Horizontal: $F = S$.\n2. Moments about the foot (ladder length $2a$): $S(2a\\sin\\theta) = W(a\\cos\\theta) \\Rightarrow S = \\frac{W}{2\\tan\\theta}$.\n3. At limiting equilibrium: $\\mu = \\frac{F}{R} = \\frac{S}{W} = \\frac{1}{2\\tan\\theta} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Moments about the top of the ladder: $R(2a\\cos\\theta) = W(a\\cos\\theta) + F(2a\\sin\\theta) \\Rightarrow W\\cos\\theta = 2\\mu W\\sin\\theta \\Rightarrow \\mu = \\frac{1}{2\\tan\\theta}$.`,
          common_mistakes_en: "Forgetting the factor of $1/2$ because the weight acts at the midpoint, not the top.",
          takeaway_en: "Steeper ladders (larger $\\tan\\theta$) require less ground friction to stay safe.",
        }),
        independentVerify: (val) => {
          const tanT = tanN / tanD;
          // Independent check via moments about the top: W*cosT = 2*F*sinT
          return Math.abs(1 / (2 * tanT) - val) < 1e-6;
        },
      };
    },
  },

  // 26. Centre of Gravity (Composite T-Shape / L-Shape Lamina)
  {
    id: "app-cog-composite-lamina",
    version: "1.0",
    subject: "applied",
    chapter: "Centre of Gravity",
    subtopic: "Centroid of a Uniform Composite Lamina",
    difficulties: ["medium", "hard"],
    estimated_minutes: 8,
    build(rng) {
      // Rectangle 1 (base): width w1, height h1, y1 = h1/2
      // Rectangle 2 (top): width w2, height h2, sitting atop rect 1 -> y2 = h1 + h2/2
      const [w1, h1, w2, h2] = pick(rng, [
        [2, 6, 6, 2], // A1=12 (y1=3), A2=12 (y2=7) => ybar = (36+84)/24 = 5
        [4, 4, 8, 2], // A1=16 (y1=2), A2=16 (y2=5) => ybar = (32+80)/32 = 3.5
        [2, 4, 4, 2], // A1=8 (y1=2), A2=8 (y2=5) => ybar = 3.5
        [3, 6, 9, 2], // A1=18 (y1=3), A2=18 (y2=7) => ybar = 5
        [2, 8, 4, 2], // A1=16 (y1=4), A2=8 (y2=9) => ybar = (64+72)/24 = 136/24 = 17/3
      ]);
      const A1 = w1 * h1;
      const A2 = w2 * h2;
      const num = A1 * h1 + A2 * (2 * h1 + h2);
      const den = 2 * (A1 + A2);
      const ansKey = fracStr(num, den);
      const ansTex = fracTex(num, den);
      return {
        title_en: "Centre of Gravity of a T-Shaped Lamina",
        title_si: "T-හැඩැති තහඩුවක ගුරුත්ව කේන්ද්‍රය",
        prompt_en: `A uniform T-shaped lamina is formed by joining a vertical rectangular stem of width $${w1}\\text{ cm}$ and height $${h1}\\text{ cm}$ symmetrically beneath a horizontal rectangular top bar of width $${w2}\\text{ cm}$ and height $${h2}\\text{ cm}$. Find the exact vertical distance of the centre of gravity from the bottom edge of the stem (in $\\text{cm}$).`,
        prompt_si: `පළල $${w1}\\text{ cm}$ සහ උස $${h1}\\text{ cm}$ වූ සිරස් සෘජුකෝණාස්‍රාකාර කඳක් මත, පළල $${w2}\\text{ cm}$ සහ උස $${h2}\\text{ cm}$ වූ තිරස් සෘජුකෝණාස්‍රාකාර තීරුවක් සමමිතිකව සවි කර ඒකාකාර T-හැඩැති තහඩුවක් සාදා ඇත. කඳේ පහළ දාරයේ සිට තහඩුවේ ගුරුත්ව කේන්ද්‍රයට ඇති සිරස් උස ($\\text{cm}$ වලින්) සොයන්න.`,
        equation_latex: `\\bar{y} = \\frac{A_1 y_1 + A_2 y_2}{A_1 + A_2}`,
        answer_type: "exact",
        answer_key: ansKey,
        accepted_forms: [ansKey, String(num / den)],
        assumptions_en: "The lamina has uniform thickness and density.",
        assumptions_si: "තහඩුවේ ඝනකම සහ ඝනත්වය ඒකාකාර වේ.",
        hints: makeHints(
          "For a uniform lamina, mass is proportional to area.",
          "ඒකාකාර තහඩුවක ස්කන්ධය වර්ගඵලයට අනුලෝමව සමානුපාතික වේ.",
          "Split the T-shape into two rectangles and locate each centroid relative to the bottom edge.",
          "T-හැඩය සෘජුකෝණාස්‍ර දෙකකට බෙදා පහළ දාරයේ සිට ඒවායේ කේන්ද්‍රික උස සොයන්න.",
          `Stem: $A_1 = ${A1}$, $y_1 = ${h1 / 2}$. Top bar: $A_2 = ${A2}$, $y_2 = ${h1 + h2 / 2}$.`,
          `කඳ: $A_1 = ${A1}$, $y_1 = ${h1 / 2}$. ඉහළ තීරුව: $A_2 = ${A2}$, $y_2 = ${h1 + h2 / 2}$.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute the area-weighted vertical centroid $\\bar{y}$.",
          concept_en: "$\\bar{y} = \\frac{\\sum A_i y_i}{\\sum A_i}$.",
          method_en: "Compute area and centroid height for the stem and top bar.",
          steps_en: `1. Stem: $A_1 = ${A1}\\text{ cm}^2$, $y_1 = ${h1 / 2}\\text{ cm}$.\n2. Top bar: $A_2 = ${A2}\\text{ cm}^2$, $y_2 = ${h1} + ${h2 / 2} = ${h1 + h2 / 2}\\text{ cm}$.\n3. $\\bar{y} = \\frac{${A1}(${h1 / 2}) + ${A2}(${h1 + h2 / 2})}{${A1 + A2}} = ${ansTex}\\text{ cm}$.`,
          final_answer_en: `$${ansTex}\\text{ cm}$`,
          verification_en: `By direct vertical integration $\\frac{\\int_0^{${h1 + h2}} y\\,w(y)\\,dy}{\\int_0^{${h1 + h2}} w(y)\\,dy} = ${(num / den).toFixed(4)}$.`,
          common_mistakes_en: "Using $h_2/2$ instead of $h_1 + h_2/2$ for the top bar's height above the bottom edge.",
          takeaway_en: "Measure every piece's centroid from the SAME reference axis.",
        }),
        independentVerify: (val) => {
          const area = simpsonIntegrate(() => w1, 0, h1, 100) + simpsonIntegrate(() => w2, h1, h1 + h2, 100);
          const mom = simpsonIntegrate((y) => y * w1, 0, h1, 100) + simpsonIntegrate((y) => y * w2, h1, h1 + h2, 100);
          return Math.abs(mom / area - val) < 1e-6;
        },
      };
    },
  },

  // 27. Probability (Two-Urn Bayes' Theorem)
  {
    id: "app-prob-bayes-urns",
    version: "1.0",
    subject: "applied",
    chapter: "Probability",
    subtopic: "Bayes' Theorem & Conditional Probability",
    difficulties: ["hard"],
    estimated_minutes: 9,
    build(rng) {
      // Box A has rA red, bA blue; Box B has rB red, bB blue. Choose box uniformly (1/2 each), draw 1 red. Find P(Box A | Red).
      const [rA, bA, rB, bB] = pick(rng, [
        [3, 2, 2, 3], // P(R|A)=3/5, P(R|B)=2/5 => 3/5
        [4, 1, 1, 4], // 4/5
        [2, 1, 1, 2], // 2/3
        [3, 1, 1, 3], // 3/4
        [4, 2, 1, 5], // P(R|A)=4/6, P(R|B)=1/6 => 4/5
      ]);
      const pRA = rA / (rA + bA);
      const pRB = rB / (rB + bB);
      // Since total balls equal in both boxes in these triples (rA+bA === rB+bB):
      const ansKey = fracStr(rA, rA + rB);
      const ansTex = fracTex(rA, rA + rB);
      return {
        title_en: "Bayes' Theorem with Two Boxes",
        title_si: "පෙට්ටි දෙකක් සඳහා බේස්ගේ ප්‍රමේයය",
        prompt_en: `Box $A$ contains $${rA}$ red balls and $${bA}$ blue balls. Box $B$ contains $${rB}$ red balls and $${bB}$ blue balls. One box is selected at random with equal probability, and a single ball is drawn from it. Given that the drawn ball is red, find the exact probability that it came from Box $A$.`,
        prompt_si: `$A$ පෙට්ටියේ රතු බෝල $${rA}$ ක් සහ නිල් බෝල $${bA}$ ක් ඇත. $B$ පෙට්ටියේ රතු බෝල $${rB}$ ක් සහ නිල් බෝල $${bB}$ ක් ඇත. පෙට්ටියක් අහඹු ලෙස සමාන සම්භාවිතාවෙන් තෝරා එයින් එක් බෝලයක් ඉවතට ගනු ලැබේ. ගත් බෝලය රතු පැහැති නම්, එය $A$ පෙට්ටියෙන් ලබාගත් එකක් වීමේ නිවැරදි සම්භාවිතාව සොයන්න.`,
        equation_latex: `P(A \\mid R) = \\frac{P(A)P(R \\mid A)}{P(A)P(R \\mid A) + P(B)P(R \\mid B)}`,
        answer_type: "exact",
        answer_key: ansKey,
        accepted_forms: [ansKey],
        diagram_spec: {
          kind: "probability_tree",
          title_en: "Two-Stage Probability Tree",
          title_si: "දෙ-අදියර සම්භාවිතා ගස",
          pA: "1/2",
          pB: "1/2",
          pRA: `${rA}/${rA + bA}`,
          pBA: `${bA}/${rA + bA}`,
          pRB: `${rB}/${rB + bB}`,
          pBB: `${bB}/${rB + bB}`,
          alt_en: `Probability tree branching to Box A (1/2) and Box B (1/2), then to Red and Blue balls.`,
          alt_si: `A පෙට්ටිය (1/2) සහ B පෙට්ටිය (1/2) වෙත බෙදී ඉන්පසු රතු සහ නිල් බෝල දක්වන සම්භාවිතා ගස.`,
        },
        assumptions_en: "All balls inside a chosen box are equally likely to be drawn.",
        assumptions_si: "තෝරාගත් පෙට්ටිය තුළ ඇති සෑම බෝලයක්ම තේරීමට සමාන ඉඩකඩක් ඇත.",
        hints: makeHints(
          "Draw a probability tree with the box choice as the first stage and the ball colour as the second stage.",
          "පළමු අදියර ලෙස පෙට්ටිය තේරීමත් දෙවන අදියර ලෙස බෝලයේ වර්ණයත් දක්වන සම්භාවිතා ගසක් අඳින්න.",
          "Use Bayes' theorem: divide $P(A \\cap R)$ by the total probability $P(R)$.",
          "බේස්ගේ ප්‍රමේයය යොදන්න: $P(A \\cap R)$ අගය මුළු $P(R)$ සම්භාවිතාවෙන් බෙදන්න.",
          `Compute $P(A \\cap R) = \\frac{1}{2} \\cdot \\frac{${rA}}{${rA + bA}}$ and $P(B \\cap R) = \\frac{1}{2} \\cdot \\frac{${rB}}{${rB + bB}}$.`,
          `$P(A \\cap R) = \\frac{1}{2} \\cdot \\frac{${rA}}{${rA + bA}}$ සහ $P(B \\cap R) = \\frac{1}{2} \\cdot \\frac{${rB}}{${rB + bB}}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Update the probability of Box $A$ after observing a red ball.",
          concept_en: "Bayes' Theorem $P(A \\mid R) = \\frac{P(A \\cap R)}{P(R)}$.",
          method_en: "Sum the two red-ball branch probabilities for the denominator.",
          steps_en: `1. $P(A \\cap R) = \\frac{1}{2} \\cdot \\frac{${rA}}{${rA + bA}}$.\n2. $P(B \\cap R) = \\frac{1}{2} \\cdot \\frac{${rB}}{${rB + bB}}$.\n3. $P(A \\mid R) = \\frac{${rA}}{${rA} + ${rB}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Note $P(A \\mid R) + P(B \\mid R) = ${ansTex} + ${fracTex(rB, rA + rB)} = 1$.`,
          common_mistakes_en: "Confusing $P(A \\mid R)$ with $P(R \\mid A)$.",
          takeaway_en: "Always check which event is the given condition before applying Bayes' formula.",
        }),
        independentVerify: (val) => {
          const pR = 0.5 * pRA + 0.5 * pRB;
          return Math.abs((0.5 * pRA) / pR - val) < 1e-6;
        },
      };
    },
  },

  // 28. Probability (Independent Events / Binomial Exact)
  {
    id: "app-prob-binomial-exact",
    version: "1.0",
    subject: "applied",
    chapter: "Probability",
    subtopic: "Binomial Trials & Complement Probability",
    difficulties: ["medium"],
    estimated_minutes: 7,
    build(rng) {
      const n = pick(rng, [3, 4]);
      const [pN, pD] = pick(rng, [[1, 3], [1, 2], [2, 3], [1, 4]]);
      // Probability of AT LEAST ONE success = 1 - (1 - p)^n
      const qN = pD - pN;
      const den = Math.pow(pD, n);
      const num = den - Math.pow(qN, n);
      const ansKey = fracStr(num, den);
      const ansTex = fracTex(num, den);
      return {
        title_en: "At Least One Hit in Independent Trials",
        title_si: "ස්වායත්ත පරීක්ෂණවලදී අවම වශයෙන් එක් සාර්ථකත්වයක්",
        prompt_en: `An archer hits a target independently on each shot with probability $p = \\frac{${pN}}{${pD}}$. If the archer fires $${n}$ independent shots, find the exact probability of hitting the target at least once.`,
        prompt_si: `දුනුවායෙකු සෑම වෙඩි පහරකදීම ස්වායත්තව ඉලක්කයට විදීමේ සම්භාවිතාව $p = \\frac{${pN}}{${pD}}$ වේ. ඔහු ස්වායත්ත වෙඩි පහර $${n}$ ක් තැබුවහොත්, අවම වශයෙන් එක් වරක් හෝ ඉලක්කයට වැදීමේ නිවැරදි සම්භාවිතාව සොයන්න.`,
        equation_latex: `P(X \\ge 1) = 1 - P(X = 0), \\quad X \\sim B\\!\\left(${n}, \\frac{${pN}}{${pD}}\\right)`,
        answer_type: "exact",
        answer_key: ansKey,
        accepted_forms: [ansKey],
        assumptions_en: "All shots are mutually independent with identical hit probability.",
        assumptions_si: "සියලු වෙඩි පහරවල් අන්‍යෝන්‍ය වශයෙන් ස්වායත්ත වේ.",
        hints: makeHints(
          "The complement of 'at least one hit' is 'zero hits (all misses)'.",
          "'අවම වශයෙන් එක් වරක්' යන්නෙහි අනුපූරකය 'සියලු වාර වැරදීම' වේ.",
          "Compute $q = 1 - p$, raise it to the power $n$, and subtract from $1$.",
          "$q = 1 - p$ සොයා $q^n$ ගණනය කර $1$ න් අඩු කරන්න.",
          `Evaluate $1 - \\left(\\frac{${qN}}{${pD}}\\right)^{${n}}$.`,
          `$1 - \\left(\\frac{${qN}}{${pD}}\\right)^{${n}}$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute $P(X \\ge 1)$ for $n = " + n + "$ independent Bernoulli trials.",
          concept_en: "Complement rule: $P(X \\ge 1) = 1 - q^n$.",
          method_en: "Find the probability of all misses and subtract from $1$.",
          steps_en: `1. Probability of missing once: $q = 1 - \\frac{${pN}}{${pD}} = \\frac{${qN}}{${pD}}$.\n2. Probability of missing all $${n}$ shots: $\\left(\\frac{${qN}}{${pD}}\\right)^{${n}} = \\frac{${Math.pow(qN, n)}}{${den}}$.\n3. $P(X \\ge 1) = 1 - \\frac{${Math.pow(qN, n)}}{${den}} = ${ansTex}$.`,
          final_answer_en: `$${ansTex}$`,
          verification_en: `Direct binomial sum $\\sum_{k=1}^{${n}} \\binom{${n}}{k} p^k q^{${n}-k}$ equals $${ansTex}$.`,
          common_mistakes_en: "Computing $n \\times p$ instead of using the complement of independent misses.",
          takeaway_en: "Whenever a probability prompt asks for 'at least one', immediately check the complement.",
        }),
        independentVerify: (val) => {
          const p = pN / pD;
          const q = 1 - p;
          let sum = 0;
          const comb = (nn, k) => {
            let r = 1;
            for (let i = 1; i <= k; i++) r = (r * (nn - i + 1)) / i;
            return r;
          };
          for (let k = 1; k <= n; k++) sum += comb(n, k) * Math.pow(p, k) * Math.pow(q, n - k);
          return Math.abs(sum - val) < 1e-6;
        },
      };
    },
  },

  // 29. Statistics (Combined Mean & Pooled Variance of Two Samples)
  {
    id: "app-stats-pooled-variance",
    version: "1.0",
    subject: "applied",
    chapter: "Statistics",
    subtopic: "Combined Variance of Two Groups",
    difficulties: ["hard"],
    estimated_minutes: 9,
    build(rng) {
      // Group 1: n1, mean m1, var v1; Group 2: n2, mean m2, var v2.
      // Combined mean M = (n1 m1 + n2 m2)/(n1 + n2)
      // Combined var = (n1(v1 + (m1-M)^2) + n2(v2 + (m2-M)^2)) / (n1 + n2)
      const [n1, m1, v1, n2, m2, v2] = pick(rng, [
        [10, 60, 16, 10, 70, 24], // M=65, d1=-5, d2=5 => (10*(16+25) + 10*(24+25))/20 = (410+490)/20 = 45
        [20, 50, 12, 20, 58, 20], // M=54, d=+-4 => (12+16+20+16)/2 = 32
        [10, 40, 15, 30, 48, 23], // M=46, d1=-6 (36), d2=2 (4) => (10*51 + 30*27)/40 = (510+810)/40 = 33
      ]);
      const M = (n1 * m1 + n2 * m2) / (n1 + n2);
      const combVar = (n1 * (v1 + (m1 - M) ** 2) + n2 * (v2 + (m2 - M) ** 2)) / (n1 + n2);
      return {
        title_en: "Combined Variance of Two Classes",
        title_si: "පන්ති දෙකක සංයුක්ත විචලතාව",
        prompt_en: `Class $A$ has $${n1}$ students with mean mark $${m1}$ and variance $${v1}$. Class $B$ has $${n2}$ students with mean mark $${m2}$ and variance $${v2}$. Find the exact variance of the combined group of $${n1 + n2}$ students.`,
        prompt_si: `$A$ පන්තියේ සිසුන් $${n1}$ දෙනෙකුගේ මධ්‍යන්‍ය ලකුණ $${m1}$ සහ විචලතාව $${v1}$ වේ. $B$ පන්තියේ සිසුන් $${n2}$ දෙනෙකුගේ මධ්‍යන්‍ය ලකුණ $${m2}$ සහ විචලතාව $${v2}$ වේ. සිසුන් $${n1 + n2}$ දෙනාගෙන් යුත් සංයුක්ත කණ්ඩායමේ නිවැරදි විචලතාව සොයන්න.`,
        equation_latex: `n_1 = ${n1}, \\; \\bar{x}_1 = ${m1}, \\; \\sigma_1^2 = ${v1}; \\quad n_2 = ${n2}, \\; \\bar{x}_2 = ${m2}, \\; \\sigma_2^2 = ${v2}`,
        answer_type: "exact",
        answer_key: String(combVar),
        accepted_forms: [String(combVar)],
        assumptions_en: "Population variance formula $\\sigma^2 = \\frac{\\sum x^2}{n} - \\bar{x}^2$ is used (as in Sri Lankan A/L Combined Maths).",
        assumptions_si: "ශ්‍රී ලංකා උ/පෙළ සංයුක්ත ගණිත විෂය නිර්දේශය අනුව $\\sigma^2 = \\frac{\\sum x^2}{n} - \\bar{x}^2$ භාවිත කෙරේ.",
        hints: makeHints(
          "You cannot simply average the two variances when the group means differ.",
          "කණ්ඩායම් දෙකේ මධ්‍යන්‍යයන් වෙනස් බැවින් විචලතා දෙක සෘජුවම සාමාන්‍ය කළ නොහැක.",
          "Recover $\\sum x^2 = n(\\sigma^2 + \\bar{x}^2)$ for each group, add them, and apply $\\sigma_{\\text{comb}}^2 = \\frac{\\sum x_{\\text{all}}^2}{n_1 + n_2} - \\bar{x}_{\\text{comb}}^2$.",
          "එක් එක් කණ්ඩායම සඳහා $\\sum x^2 = n(\\sigma^2 + \\bar{x}^2)$ සොයා එකතු කර සංයුක්ත විචලතාව ගණනය කරන්න.",
          `First find the combined mean $\\bar{x} = \\frac{${n1}(${m1}) + ${n2}(${m2})}{${n1 + n2}} = ${M}$.`,
          `පළමුව සංයුක්ත මධ්‍යන්‍යය $\\bar{x} = \\frac{${n1}(${m1}) + ${n2}(${m2})}{${n1 + n2}} = ${M}$ සොයන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Combine two summary statistics sets into a single exact population variance.",
          concept_en: "Parallel-axis variance identity: $\\sigma^2 = \\frac{n_1(\\sigma_1^2 + d_1^2) + n_2(\\sigma_2^2 + d_2^2)}{n_1 + n_2}$.",
          method_en: "Compute combined mean and add within-group and between-group squared deviations.",
          steps_en: `1. Combined mean: $\\bar{x} = \\frac{${n1 * m1 + n2 * m2}}{${n1 + n2}} = ${M}$.\n2. Deviations: $d_1 = ${m1 - M}$, $d_2 = ${m2 - M}$.\n3. $\\sigma^2 = \\frac{${n1}(${v1} + ${(m1 - M) ** 2}) + ${n2}(${v2} + ${(m2 - M) ** 2})}{${n1 + n2}} = ${combVar}$.`,
          final_answer_en: `$${combVar}$`,
          verification_en: `Summing raw $\\sum x^2$: $\\sum x_1^2 = ${n1 * (v1 + m1 * m1)}$, $\\sum x_2^2 = ${n2 * (v2 + m2 * m2)}$, giving $\\frac{\\sum x^2}{${n1 + n2}} - ${M}^2 = ${combVar}$.`,
          common_mistakes_en: "Taking the weighted average of $\\sigma_1^2$ and $\\sigma_2^2$ without the $(\\bar{x}_i - \\bar{x})^2$ terms.",
          takeaway_en: "Combining groups with different means always adds a strictly positive between-group variance term.",
        }),
        independentVerify: (val) => {
          const sumX2 = n1 * (v1 + m1 * m1) + n2 * (v2 + m2 * m2);
          const check = sumX2 / (n1 + n2) - M * M;
          return Math.abs(check - val) < 1e-6;
        },
      };
    },
  },

  // 30. Statistics (Coding / Linear Transformation of Mean & SD)
  {
    id: "app-stats-coding-transform",
    version: "1.0",
    subject: "applied",
    chapter: "Statistics",
    subtopic: "Linear Coding of Observations",
    difficulties: ["foundation", "medium"],
    estimated_minutes: 6,
    build(rng) {
      const a = pick(rng, [2, 3, 4, 5]);
      const b = pick(rng, [10, 15, 20, 25]);
      const meanY = pick(rng, [4, 6, 8]);
      const sdY = pick(rng, [2, 3, 4]);
      // y = (x - b)/a => x = a*y + b => mean(x) = a*meanY + b, var(x) = a^2 * sdY^2
      const varX = a * a * sdY * sdY;
      return {
        title_en: "Variance Recovery from Coded Data",
        title_si: "කේතනය කළ දත්තවලින් විචලතාව සෙවීම",
        prompt_en: `A dataset of observations $x_1, x_2, \\dots, x_n$ is coded using $y_i = \\frac{x_i - ${b}}{${a}}$. The coded values $y_i$ have mean $${meanY}$ and standard deviation $${sdY}$. Find the variance of the original observations $x_i$.`,
        prompt_si: `$x_1, x_2, \\dots, x_n$ නිරීක්ෂණ සමූහයක් $y_i = \\frac{x_i - ${b}}{${a}}$ මගින් කේතනය කර ඇත. කේතනය කළ $y_i$ අගයන්හි මධ්‍යන්‍යය $${meanY}$ සහ සම්මත අපගමනය $${sdY}$ වේ නම්, මුල් $x_i$ දත්තවල විචලතාව සොයන්න.`,
        equation_latex: `y_i = \\frac{x_i - ${b}}{${a}}, \\quad \\bar{y} = ${meanY}, \\quad \\sigma_y = ${sdY}`,
        answer_type: "exact",
        answer_key: String(varX),
        accepted_forms: [String(varX)],
        assumptions_en: "Variance is the square of standard deviation.",
        assumptions_si: "විචලතාව යනු සම්මත අපගමනයේ වර්ගයයි.",
        hints: makeHints(
          "Adding a constant $b$ shifts every data point equally and does not change the spread (variance).",
          "නියතයක් ($b$) එකතු කිරීමෙන් දත්තවල පැතිරීම (විචලතාව) වෙනස් නොවේ.",
          "Multiplying data by $a$ multiplies standard deviation by $|a|$ and multiplies variance by $a^2$.",
          "දත්ත $a$ මගින් ගුණ කිරීමෙන් සම්මත අපගමනය $|a|$ ගුණයකින්ද විචලතාව $a^2$ ගුණයකින්ද වැඩි වේ.",
          `Rearrange to $x_i = ${a}y_i + ${b}$, then compute $\\text{Var}(x) = ${a}^2 \\sigma_y^2$.`,
          `$x_i = ${a}y_i + ${b}$ ලෙස සකසා $\\text{Var}(x) = ${a}^2 \\sigma_y^2$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Recover original variance $\\text{Var}(x)$ from coded standard deviation $\\sigma_y$.",
          concept_en: "$\\text{Var}(aY + b) = a^2 \\text{Var}(Y)$.",
          method_en: "Square $\\sigma_y$ to get $\\text{Var}(y)$ and multiply by $a^2$.",
          steps_en: `1. $x_i = ${a}y_i + ${b}$.\n2. $\\text{Var}(y) = ${sdY}^2 = ${sdY * sdY}$.\n3. $\\text{Var}(x) = ${a}^2 \\times ${sdY * sdY} = ${varX}$.`,
          final_answer_en: `$${varX}$`,
          verification_en: `Checking with a concrete 2-point sample $y = \\{${meanY - sdY}, ${meanY + sdY}\\}$: $x = \\{${a * (meanY - sdY) + b}, ${a * (meanY + sdY) + b}\\}$ has variance $${varX}$.`,
          common_mistakes_en: "Multiplying variance by $a$ instead of $a^2$, or adding the shift $b$.",
          takeaway_en: "Variance is shift-invariant and scales quadratically with multiplicative constants.",
        }),
        independentVerify: (val) => {
          const x1 = a * (meanY - sdY) + b;
          const x2 = a * (meanY + sdY) + b;
          const mx = (x1 + x2) / 2;
          const vx = ((x1 - mx) ** 2 + (x2 - mx) ** 2) / 2;
          return Math.abs(vx - val) < 1e-6;
        },
      };
    },
  },

  // 31. Inclined Plane + Pulley (Coupled Mechanics — Very Hard)
  {
    id: "app-incline-pulley-coupled",
    version: "1.0",
    subject: "applied",
    chapter: "Connected Particles",
    subtopic: "Smooth Incline Mass Connected to Hanging Mass",
    difficulties: ["hard", "very_hard"],
    estimated_minutes: 10,
    build(rng) {
      // Mass m1 on smooth 30° incline (sin=1/2), connected over top pulley to hanging mass m2 (m2 > m1/2).
      // a = (m2 - m1/2)*g / (m1 + m2)
      const [m1, m2] = pick(rng, [
        [4, 6], // (6-2)*10 / 10 = 4
        [6, 4], // (4-3)*10 / 10 = 1
        [2, 3], // (3-1)*10 / 5 = 4
        [4, 4], // (4-2)*10 / 8 = 2.5
      ]);
      const g = 10;
      const a = ((m2 - 0.5 * m1) * g) / (m1 + m2);
      const T = m2 * (g - a);
      return {
        title_en: "Tension in an Inclined-Plane Pulley System",
        title_si: "ආනත තල කප්පි පද්ධතියක තන්තු ආතතිය",
        prompt_en: `A particle $A$ of mass $${m1}\\text{ kg}$ lies on a smooth plane inclined at $30^\\circ$ to the horizontal. A light inextensible string attached to $A$ runs up the line of greatest slope, passes over a smooth pulley at the top of the plane, and carries a vertically hanging particle $B$ of mass $${m2}\\text{ kg}$. Taking $g = 10\\text{ m s}^{-2}$, find the tension in the string after the system is released from rest (in $\\text{N}$).`,
        prompt_si: `තිරසට $30^\\circ$ ආනතියක් ඇති සුමට ආනත තලයක් මත $${m1}\\text{ kg}$ ස්කන්ධැති $A$ අංශුවක් තබා ඇත. $A$ ට සම්බන්ධ සැහැල්ලු නොඇදෙන තන්තුවක් බෑවුම දිගේ ඉහළට ගොස් මුදුනේ සුමට කප්පියක් මතින් සිරස්ව එල්ලෙන $${m2}\\text{ kg}$ ස්කන්ධැති $B$ අංශුවකට සම්බන්ධ වේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන පද්ධතිය මුදා හළ විට තන්තුවේ ආතතිය ($\\text{N}$ වලින්) සොයන්න.`,
        equation_latex: `m_A = ${m1}\\text{ kg}, \\; \\theta = 30^\\circ, \\; m_B = ${m2}\\text{ kg}, \\; g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "N",
        answer_key: String(T),
        accepted_forms: [String(T), `${T} N`],
        diagram_spec: {
          kind: "inclined_plane",
          title_en: "Inclined Plane Connected Over Top Pulley",
          title_si: "මුදුනේ කප්පියක් සහිත ආනත තල පද්ධතිය",
          angleDeg: 30,
          hasPulley: true,
          m1Label: `${m1} kg`,
          m2Label: `${m2} kg`,
          rough: false,
          alt_en: `Smooth 30 degree inclined plane with ${m1} kg mass connected by a string over a top pulley to hanging ${m2} kg mass.`,
          alt_si: `30° සුමට ආනත තලයේ ${m1} kg අංශුව මුදුනේ කප්පිය හරහා එල්ලෙන ${m2} kg අංශුවට සම්බන්ධ රූපය.`,
        },
        assumptions_en: "Both the inclined plane and pulley are smooth; string is light and inextensible.",
        assumptions_si: "ආනත තලය සහ කප්පිය සුමට වන අතර තන්තුව සැහැල්ලු හා නොඇදේ.",
        hints: makeHints(
          "Compare $m_B g$ with $m_A g \\sin 30^\\circ$ to confirm which direction the system accelerates.",
          "පද්ධතිය ත්වරණය වන දිශාව තහවුරු කිරීමට $m_B g$ සහ $m_A g \\sin 30^\\circ$ සසඳන්න.",
          "Write $T - m_A g \\sin 30^\\circ = m_A a$ and $m_B g - T = m_B a$.",
          "$T - m_A g \\sin 30^\\circ = m_A a$ සහ $m_B g - T = m_B a$ සමීකරණ ලියන්න.",
          `Find $a = \\frac{${m2 * g} - ${0.5 * m1 * g}}{${m1 + m2}} = ${a}\\text{ m s}^{-2}$, then $T = ${m2}(10 - a)$.`,
          `$a = ${a}\\text{ m s}^{-2}$ සොයා ඉන්පසු $T = ${m2}(10 - a)$ ගණනය කරන්න.`,
        ),
        solution: makeSolution({
          understanding_en: "Compute the string tension while $B$ descends and pulls $A$ up the $30^\\circ$ plane.",
          concept_en: "Simultaneous Newton's Second Law equations along the slope and vertically.",
          method_en: "Solve for $a$, then substitute into either body's equation.",
          steps_en: `1. For $A$ up the slope: $T - ${0.5 * m1 * g} = ${m1}a$.\n2. For $B$ downwards: $${m2 * g} - T = ${m2}a$.\n3. Adding: $${(m2 - 0.5 * m1) * g} = ${m1 + m2}a \\Rightarrow a = ${a}\\text{ m s}^{-2}$.\n4. $T = ${m2}(10 - ${a}) = ${T}\\text{ N}$.`,
          final_answer_en: `$${T}\\text{ N}$`,
          verification_en: `Checking $A$'s equation: $T - m_A g\\sin 30^\\circ = ${T - 0.5 * m1 * g} = ${m1} \\times ${a} = m_A a$.`,
          common_mistakes_en: "Using $\\cos 30^\\circ$ instead of $\\sin 30^\\circ$ for the component of weight along the plane.",
          takeaway_en: "Always substitute your computed $T$ into BOTH equations of motion as a zero-cost verification.",
        }),
        independentVerify: (val) => {
          const aA = (val - 0.5 * m1 * g) / m1;
          const aB = (m2 * g - val) / m2;
          return aA > 0 && Math.abs(aA - aB) < 1e-6;
        },
      };
    },
  },

  // 32. Sunday Supreme Mechanics (Projectile on an Inclined Plane — Maximum Range)
  {
    id: "app-supreme-projectile-inclined-plane",
    version: "1.0",
    subject: "applied",
    chapter: "Projectiles",
    subtopic: "Maximum Range Up an Inclined Plane",
    difficulties: ["very_hard", "supreme"],
    estimated_minutes: 14,
    build(rng) {
      // Max range UP a plane inclined at beta=30° (sin=1/2): R_max = u^2 / (g(1 + sin(beta))) = 2u^2 / (3g)
      // Choose u divisible by 3 and 5: u = 15, 30, 45 (with g=10 => 2*225/30 = 15; 2*900/30 = 60; 2*2025/30 = 135)
      const u = pick(rng, [15, 30, 45]);
      const g = 10;
      const rMax = (2 * u * u) / (3 * g);
      return {
        title_en: "Maximum Range Up an Inclined Plane",
        title_si: "ආනත තලයක් දිගේ ඉහළට උපරිම පරාසය",
        prompt_en: `A particle is projected from the foot of a smooth plane inclined at $30^\\circ$ to the horizontal with fixed speed $u = ${u}\\text{ m s}^{-1}$ in the vertical plane containing the line of greatest slope. Taking $g = 10\\text{ m s}^{-2}$, find the maximum possible range of the particle measured UP the inclined plane (in $\\text{m}$).`,
        prompt_si: `තිරසට $30^\\circ$ ආනතියක් ඇති තලයක පාමුල සිට අංශුවක් $u = ${u}\\text{ m s}^{-1}$ නියත ප්‍රවේගයකින් උපරිම බෑවුම් රේඛාව අඩංගු සිරස් තලයේදී ඉහළට ප්‍රක්ෂේපණය කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන ආනත තලය දිගේ ඉහළට ලබාගත හැකි උපරිම පරාසය ($\\text{m}$ වලින්) සොයන්න.`,
        equation_latex: `u = ${u}\\text{ m s}^{-1}, \\quad \\beta = 30^\\circ, \\quad g = 10\\text{ m s}^{-2}`,
        answer_type: "unit_numeric",
        required_unit: "m",
        answer_key: String(rMax),
        accepted_forms: [String(rMax), `${rMax} m`],
        diagram_spec: {
          kind: "inclined_plane",
          title_en: "Projectile Aimed Up a 30° Inclined Plane",
          title_si: "30° ආනත තලයක් දිගේ ඉහළට ප්‍රක්ෂිප්තය",
          angleDeg: 30,
          projectileUp: true,
          rough: false,
          alt_en: `Projectile launched from base up a 30 degree inclined plane at optimal bisecting angle 60 degrees to horizontal.`,
          alt_si: `30° ආනත තලයේ පාමුල සිට ඉහළට ප්‍රක්ෂේපණය කළ ප්‍රක්ෂිප්ත පථය.`,
        },
        assumptions_en: "Air resistance is neglected and $g = 10\\text{ m s}^{-2}$.",
        assumptions_si: "වායු ප්‍රතිරෝධය නොසලකා හරින අතර $g = 10\\text{ m s}^{-2}$ වේ.",
        hints: makeHints(
          "Resolve both initial velocity and gravity along and perpendicular to the $30^\\circ$ inclined plane.",
          "ආරම්භක ප්‍රවේගය සහ ගුරුත්වජ ත්වරණය $30^\\circ$ ආනත තලයට සමාන්තරව හා ලම්බකව විභේදනය කරන්න.",
          "For launch angle $\\alpha$ above the horizontal, $R = \\frac{u^2}{g\\cos^2\\beta}[\\sin(2\\alpha - \\beta) - \\sin\\beta]$.",
          "තිරසට $\\alpha$ කෝණයකින් ප්‍රක්ෂේපණය කළ විට $R = \\frac{u^2}{g\\cos^2\\beta}[\\sin(2\\alpha - \\beta) - \\sin\\beta]$ වේ.",
          "Maximize $\\sin(2\\alpha - \\beta) = 1$, which simplifies $R_{\\max} = \\frac{u^2}{g(1 + \\sin\\beta)}$.",
          "$\\sin(2\\alpha - \\beta) = 1$ වන විට $R_{\\max} = \\frac{u^2}{g(1 + \\sin\\beta)}$ ලැබේ.",
        ),
        solution: makeSolution({
          understanding_en: "Optimize the range along an inclined plane over all possible launch angles.",
          concept_en: "Rotated axes along the plane + trigonometric product-to-sum optimization.",
          method_en: "Express $R(\\alpha)$ and maximize $\\sin(2\\alpha - \\beta) = 1$.",
          steps_en: `1. Using axes along/perpendicular to the plane: $T = \\frac{2u\\sin(\\alpha - \\beta)}{g\\cos\\beta}$.\n2. $R = u\\cos(\\alpha - \\beta)T - \\frac{1}{2}g\\sin\\beta\\,T^2 = \\frac{u^2}{g\\cos^2\\beta}[\\sin(2\\alpha - \\beta) - \\sin\\beta]$.\n3. Maximum occurs at $2\\alpha - \\beta = 90^\\circ$ ($\\alpha = 60^\\circ$): $R_{\\max} = \\frac{u^2(1 - \\sin\\beta)}{g(1 - \\sin^2\\beta)} = \\frac{u^2}{g(1 + \\sin 30^\\circ)} = \\frac{2(${u}^2)}{30} = ${rMax}\\text{ m}$.`,
          final_answer_en: `$${rMax}\\text{ m}$`,
          verification_en: `Scanning launch angles numerically from $31^\\circ$ to $89^\\circ$ peaks sharply at $\\alpha = 60^\\circ$ with $R = ${rMax}\\text{ m}$.`,
          common_mistakes_en: "Assuming the optimal angle is $45^\\circ$ above the horizontal (it actually bisects the angle between the plane and the vertical: $60^\\circ$).",
          takeaway_en: "For maximum range up any incline $\\beta$, aim along the bisector between the plane and the vertical.",
        }),
        independentVerify: (val) => {
          const beta = Math.PI / 6;
          let best = 0;
          for (let deg = 31; deg < 90; deg += 0.25) {
            const alpha = (deg * Math.PI) / 180;
            const T = (2 * u * Math.sin(alpha - beta)) / (g * Math.cos(beta));
            const R = u * Math.cos(alpha - beta) * T - 0.5 * g * Math.sin(beta) * T * T;
            if (R > best) best = R;
          }
          return Math.abs(best - val) < 1e-3;
        },
      };
    },
  },
];

// 8 Curated Applied / Sunday Supreme Challenges (priority_tier = 2)
export const CURATED_APPLIED_QUESTIONS = [
  {
    id: "curated-app-supreme-energy-hemisphere",
    subject: "applied",
    chapter: "Circular Motion",
    subtopic: "Particle Leaving a Smooth Hemisphere",
    difficulty: "supreme",
    estimated_minutes: 15,
    title_en: "Leaving a Smooth Fixed Hemisphere",
    title_si: "සුමට අර්ධගෝලයකින් අංශුවක් වෙන් වන ලක්ෂ්‍යය",
    prompt_en: "A small particle is placed at the highest point of a smooth fixed hemisphere of radius $a$ resting with its flat base on a horizontal table, and is gently nudged from rest so it slides down the outer surface. Find the exact value of $\\cos\\theta$, where $\\theta$ is the angle the radius to the particle makes with the upward vertical at the instant the particle loses contact with the hemisphere.",
    prompt_si: "තිරස් මේසයක් මත පැතලි පාදය තැබූ $a$ අරයැති සුමට ස්ථිර අර්ධගෝලයක උච්චතම ලක්ෂ්‍යයේ තැබූ කුඩා අංශුවක් නිශ්චලතාවෙන් සෙමින් තල්ලු කළ විට පිටත පෘෂ්ඨය දිගේ පහළට ලිස්සා යයි. අංශුව අර්ධගෝලයෙන් වෙන් වන මොහොතේදී එයට ඇඳි අරය ඉහළ සිරස සමඟ සාදන $\\theta$ කෝණයේ $\\cos\\theta$ හි නිවැරදි අගය සොයන්න.",
    equation_latex: "R(\\theta) = 0, \\quad \\frac{1}{2}mv^2 = mga(1 - \\cos\\theta)",
    answer_type: "exact",
    answer_key: "2/3",
    accepted_forms: ["2/3"],
    assumptions_en: "Initial speed at the apex is negligibly small ($u \\to 0$); surface is frictionless.",
    assumptions_si: "උච්චතම ලක්ෂ්‍යයේ ආරම්භක ප්‍රවේගය ශුන්‍යයට ආසන්න වන අතර පෘෂ්ඨය සුමට වේ.",
    hints: makeHints(
      "The particle leaves the smooth outer surface at the exact instant the outward normal reaction $R$ drops to zero.",
      "අංශුව පෘෂ්ඨයෙන් වෙන් වන්නේ අභිලම්බ ප්‍රතික්‍රියාව $R = 0$ වන මොහොතේදීය.",
      "Combine conservation of energy with the radial equation towards the centre: $mg\\cos\\theta - R = \\frac{mv^2}{a}$.",
      "ශක්ති සංස්ථිතිය සහ කේන්ද්‍රය දෙසට $mg\\cos\\theta - R = \\frac{mv^2}{a}$ සමීකරණය ඒකාබද්ධ කරන්න.",
      "Substitute $v^2 = 2ga(1 - \\cos\\theta)$ into $mg\\cos\\theta = mv^2/a$.",
      "$mg\\cos\\theta = mv^2/a$ තුළට $v^2 = 2ga(1 - \\cos\\theta)$ ආදේශ කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Find the separation angle $\\cos\\theta$ where normal reaction vanishes.",
      concept_en: "Conservation of mechanical energy + circular dynamics on a curved constraint.",
      method_en: "Express $R(\\theta)$ in terms of $\\cos\\theta$ and solve $R = 0$.",
      steps_en: "1. Energy conservation from apex: $\\frac{1}{2}mv^2 = mga(1 - \\cos\\theta) \\Rightarrow v^2 = 2ga(1 - \\cos\\theta)$.\n2. Radial equation towards centre: $mg\\cos\\theta - R = \\frac{mv^2}{a} = 2mg(1 - \\cos\\theta)$.\n3. Hence $R = mg(3\\cos\\theta - 2)$.\n4. Separation occurs at $R = 0 \\Rightarrow \\cos\\theta = \\frac{2}{3}$.",
      final_answer_en: "$\\frac{2}{3}$",
      verification_en: "Remarkably independent of mass $m$, radius $a$, and gravity $g$! At $\\cos\\theta = 2/3$, $v^2 = \\frac{2}{3}ga = ga\\cos\\theta$.",
      common_mistakes_en: "Forgetting the factor of 2 in $v^2 = 2gh$, which yields $\\cos\\theta = 1/2$ erroneously.",
      takeaway_en: "Normal reaction on a smooth outer dome is $R = mg(3\\cos\\theta - 2)$ — one of the classic Sri Lankan A/L mechanics results.",
    }),
    independentVerify: (val) => Math.abs(3 * val - 2) < 1e-6,
  },
  {
    id: "curated-app-double-collision-wall",
    subject: "applied",
    chapter: "Collisions",
    subtopic: "Double Rebound Between Moving Sphere and Fixed Wall",
    difficulty: "very_hard",
    estimated_minutes: 13,
    title_en: "Rebound Speed After Sphere-and-Wall Collisions",
    title_si: "ගෝල-බිත්ති ද්විත්ව ගැටුමෙන් පසු ප්‍රවේගය",
    prompt_en: "Two identical smooth spheres $A$ and $B$ of equal mass lie on a smooth horizontal floor perpendicular to a fixed smooth vertical wall, with $B$ closer to the wall. Sphere $A$ is projected towards $B$ at $8\\text{ m s}^{-1}$ while $B$ is initially at rest. The coefficient of restitution for both sphere-sphere and sphere-wall impacts is $e = \\frac{1}{2}$. Find the speed of sphere $B$ immediately after it rebounds from the wall (in $\\text{m s}^{-1}$).",
    prompt_si: "සමාන ස්කන්ධැති $A$ සහ $B$ සුමට ගෝල දෙකක් සුමට සිරස් බිත්තියකට ලම්බක රේඛාවක් ඔස්සේ සුමට තිරස් බිමක තබා ඇති අතර $B$ බිත්තියට ආසන්නව පවතී. $A$ ගෝලය $8\\text{ m s}^{-1}$ ප්‍රවේගයෙන් නිශ්චල $B$ ගෝලය දෙසට යවනු ලැබේ. ගෝල අතරත් බිත්තිය සමඟත් ප්‍රත්‍යාගමන සංගුණකය $e = \\frac{1}{2}$ නම්, $B$ ගෝලය බිත්තියේ ගැටී පොළා පැනීමෙන් පසු එහි ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.",
    equation_latex: "m_A = m_B = m, \\quad u_A = 8\\text{ m s}^{-1}, \\quad u_B = 0, \\quad e = \\frac{1}{2}",
    answer_type: "unit_numeric",
    required_unit: "m/s",
    answer_key: "3",
    accepted_forms: ["3", "3 m/s", "3 m s^-1"],
    assumptions_en: "Motion occurs along a single straight line perpendicular to the wall.",
    assumptions_si: "චලිතය බිත්තියට ලම්බක එකම සරල රේඛාවක් ඔස්සේ සිදුවේ.",
    hints: makeHints(
      "Solve the two impacts sequentially: first $A$ hits $B$, then $B$ hits the fixed wall.",
      "ගැටුම් දෙක අනුපිළිවෙළින් විසඳන්න: පළමුව $A$ සහ $B$ ගැටුම, ඉන්පසු $B$ බිත්තියේ ගැටීම.",
      "For equal masses with $u_B = 0$, after the first collision $v_B = \\frac{1+e}{2}u_A$.",
      "සමාන ස්කන්ධ සඳහා පළමු ගැටුමෙන් පසු $v_B = \\frac{1+e}{2}u_A$ වේ.",
      "After hitting the fixed wall perpendicularly, $B$'s rebound speed is $e v_B$.",
      "ස්ථිර බිත්තියේ ගැටීමෙන් පසු $B$ හි පොළා පැනීමේ ප්‍රවේගය $e v_B$ වේ.",
    ),
    solution: makeSolution({
      understanding_en: "Track sphere $B$ through two consecutive collisions.",
      concept_en: "Equal-mass direct impact followed by fixed-wall restitution.",
      method_en: "Compute $v_B$ after impact 1, then multiply by $e$ for wall rebound.",
      steps_en: "1. First collision: $v_A + v_B = 8$ and $v_B - v_A = \\frac{1}{2}(8) = 4 \\Rightarrow v_B = 6\\text{ m s}^{-1}$ (and $v_A = 2\\text{ m s}^{-1}$).\n2. Wall rebound: $v_B' = e v_B = \\frac{1}{2}(6) = 3\\text{ m s}^{-1}$ away from the wall.",
      final_answer_en: "$3\\text{ m s}^{-1}$",
      verification_en: "Since $A$ still moves towards the wall at $2\\text{ m s}^{-1}$ and $B$ rebounds at $3\\text{ m s}^{-1}$, a second collision between $A$ and $B$ will occur.",
      common_mistakes_en: "Forgetting to multiply by $e$ a second time at the wall.",
      takeaway_en: "Multi-stage collision problems become effortless when you draw a before/after speed table for each event.",
    }),
    independentVerify: (val) => Math.abs(0.5 * ((1 + 0.5) / 2) * 8 - val) < 1e-6,
  },
  {
    id: "curated-app-shm-elastic-string",
    subject: "applied",
    chapter: "Simple Harmonic Motion",
    subtopic: "Vertical Oscillations on a Light Elastic String",
    difficulty: "very_hard",
    estimated_minutes: 12,
    title_en: "Angular Frequency of a Vertical Spring-Mass System",
    title_si: "සිරස් ප්‍රත්‍යස්ථ දුන්නක දෝලන කෝණික සංඛ්‍යාතය",
    prompt_en: "A particle of mass $2\\text{ kg}$ hangs in equilibrium at the lower end of a light elastic spring of natural length $0.8\\text{ m}$ and modulus of elasticity $\\lambda = 40\\text{ N}$. The particle is pulled slightly downwards and released to perform vertical simple harmonic motion. Find its angular frequency $\\omega$ (in $\\text{rad s}^{-1}$).",
    prompt_si: "ස්වාභාවික දිග $0.8\\text{ m}$ සහ ප්‍රත්‍යස්ථතා මාපාංකය $\\lambda = 40\\text{ N}$ වූ සැහැල්ලු ප්‍රත්‍යස්ථ දුන්නක පහළ කෙළවරේ $2\\text{ kg}$ අංශුවක් සමතුලිතව එල්ලී ඇත. එය සිරස්ව සුළු වශයෙන් පහළට ඇද මුදා හළ විට ඇතිවන සරල අනුවර්තී චලිතයේ කෝණික සංඛ්‍යාතය $\\omega$ ($\\text{rad s}^{-1}$ වලින්) සොයන්න.",
    equation_latex: "T = \\frac{\\lambda x}{l_0}, \\quad m = 2\\text{ kg}, \\; l_0 = 0.8\\text{ m}, \\; \\lambda = 40\\text{ N}",
    answer_type: "unit_numeric",
    required_unit: "rad/s",
    answer_key: "5",
    accepted_forms: ["5", "5 rad/s", "5 rad s^-1"],
    assumptions_en: "Oscillation amplitude stays small enough that the spring obeys Hooke's law throughout.",
    assumptions_si: "දෝලන විස්තාරය හුක්ගේ නියමය වලංගු වන සීමාව තුළ පවතී.",
    hints: makeHints(
      "Hooke's law in A/L Combined Maths is written $T = \\frac{\\lambda x}{l_0}$, so spring stiffness is $k = \\frac{\\lambda}{l_0}$.",
      "උ/පෙළ සංයුක්ත ගණිතයේ හුක්ගේ නියමය $T = \\frac{\\lambda x}{l_0}$ වේ; එනම් $k = \\frac{\\lambda}{l_0}$.",
      "Measure displacement $y$ from the equilibrium position so $mg$ cancels the equilibrium tension.",
      "සමතුලිත පිහිටුමේ සිට $y$ විස්ථාපනය මැනීමෙන් $mg$ සමතුලිත ආතතියෙන් කැපී යයි.",
      "Obtain $m\\ddot{y} = -\\frac{\\lambda}{l_0}y$, giving $\\omega = \\sqrt{\\frac{\\lambda}{m l_0}}$.",
      "$m\\ddot{y} = -\\frac{\\lambda}{l_0}y$ මගින් $\\omega = \\sqrt{\\frac{\\lambda}{m l_0}}$ ලබාගන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Derive SHM angular frequency for a mass suspended on a spring with modulus $\\lambda$.",
      concept_en: "Hooke's Law $T = \\frac{\\lambda e}{l_0}$ and Newton's Second Law about equilibrium.",
      method_en: "Compute effective stiffness $k = \\lambda / l_0$ and $\\omega = \\sqrt{k/m}$.",
      steps_en: "1. Equilibrium extension $e_0$ satisfies $\\frac{\\lambda e_0}{l_0} = mg$.\n2. At displacement $y$ below equilibrium: $m\\ddot{y} = mg - \\frac{\\lambda(e_0 + y)}{l_0} = -\\frac{\\lambda}{l_0}y$.\n3. $\\omega = \\sqrt{\\frac{40}{2 \\times 0.8}} = \\sqrt{25} = 5\\text{ rad s}^{-1}$.",
      final_answer_en: "$5\\text{ rad s}^{-1}$",
      verification_en: "Equilibrium extension is $e_0 = \\frac{20 \\times 0.8}{40} = 0.4\\text{ m}$, and $\\sqrt{g/e_0} = \\sqrt{10/0.4} = 5\\text{ rad s}^{-1}$.",
      common_mistakes_en: "Confusing modulus of elasticity $\\lambda$ (in $\\text{N}$) with spring constant $k = \\lambda/l_0$ (in $\\text{N m}^{-1}$).",
      takeaway_en: "For any vertical spring obeying Hooke's law, $\\omega = \\sqrt{\\frac{\\lambda}{m l_0}} = \\sqrt{\\frac{g}{e_0}}$.",
    }),
    independentVerify: (val) => Math.abs(Math.sqrt(40 / (2 * 0.8)) - val) < 1e-6,
  },
  {
    id: "curated-app-centre-of-gravity-cutout",
    subject: "applied",
    chapter: "Centre of Gravity",
    subtopic: "Negative-Mass Method for Circular Cutout",
    difficulty: "very_hard",
    estimated_minutes: 12,
    title_en: "Centre of Gravity of a Disc with a Circular Hole",
    title_si: "වෘත්තාකාර කුහරයක් සහිත තැටියක ගුරුත්ව කේන්ද්‍රය",
    prompt_en: "From a uniform circular disc of radius $6\\text{ cm}$ and centre $O$, a smaller circular disc of radius $3\\text{ cm}$ whose circumference passes through $O$ is cut away. Find the exact distance of the centre of gravity of the remaining lamina from $O$ (in $\\text{cm}$).",
    prompt_si: "$O$ කේන්ද්‍රය සහ $6\\text{ cm}$ අරය ඇති ඒකාකාර වෘත්තාකාර තැටියකින්, පරිධිය $O$ හරහා යන $3\\text{ cm}$ අරයැති කුඩා වෘත්තාකාර කොටසක් කපා ඉවත් කරනු ලැබේ. ඉතිරි තහඩුවේ ගුරුත්ව කේන්ද්‍රයට $O$ සිට ඇති නිවැරදි දුර ($\\text{cm}$ වලින්) සොයන්න.",
    equation_latex: "R = 6\\text{ cm}, \\quad r = 3\\text{ cm}, \\quad d_{\\text{hole}} = 3\\text{ cm}",
    answer_type: "unit_numeric",
    required_unit: "cm",
    answer_key: "1",
    accepted_forms: ["1", "1 cm"],
    assumptions_en: "The disc is uniform and flat.",
    assumptions_si: "තැටිය ඒකාකාර හා සමතලා වේ.",
    hints: makeHints(
      "Treat the removed disc as a negative area centred at distance $3\\text{ cm}$ from $O$.",
      "ඉවත් කළ කුඩා තැටිය $O$ සිට $3\\text{ cm}$ දුරින් පිහිටි සෘණ වර්ගඵලයක් ලෙස සලකන්න.",
      "Compare areas: the large disc has area $\\pi(6^2) = 36\\pi$ and the hole has area $\\pi(3^2) = 9\\pi$.",
      "වර්ගඵල සසඳන්න: විශාල තැටිය $36\\pi$ සහ කුහරය $9\\pi$ වේ.",
      "Compute $\\bar{x} = \\frac{36\\pi(0) - 9\\pi(3)}{36\\pi - 9\\pi}$ and take the distance magnitude.",
      "$\\bar{x} = \\frac{36\\pi(0) - 9\\pi(3)}{36\\pi - 9\\pi}$ ගණනය කර දුරේ විශාලත්වය ගන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Locate the shift in centroid after excising an off-centre circular hole.",
      concept_en: "Subtraction of moments (negative-area method).",
      method_en: "Place $O$ at $x = 0$ and the hole's centre at $x = +3\\text{ cm}$.",
      steps_en: "1. Large disc: $A_1 = 36\\pi$, $x_1 = 0$.\n2. Cutout disc: $A_2 = 9\\pi$, $x_2 = 3$.\n3. $\\bar{x} = \\frac{0 - 27\\pi}{27\\pi} = -1\\text{ cm}$.\n4. Distance from $O$ is $1\\text{ cm}$ (on the side opposite the hole).",
      final_answer_en: "$1\\text{ cm}$",
      verification_en: "Balance check: remaining area $27\\pi$ at $x=-1$ plus hole $9\\pi$ at $x=+3$ has total moment $-27\\pi + 27\\pi = 0$ about $O$.",
      common_mistakes_en: "Dividing by the original area $36\\pi$ instead of the remaining area $27\\pi$.",
      takeaway_en: "Always verify cutout centroids by checking that (Remaining × shift) balances (Hole × offset) about the original centre.",
    }),
    independentVerify: (val) => Math.abs((27 * val) - (9 * 3)) < 1e-6,
  },
  {
    id: "curated-app-supreme-connected-wedge",
    subject: "applied",
    chapter: "Work, Energy and Power",
    subtopic: "Pulley Energy Conservation with Two Masses",
    difficulty: "supreme",
    estimated_minutes: 14,
    title_en: "Maximum Height Reached After Heavier Mass Hits Ground",
    title_si: "බර ස්කන්ධය බිම වැදුණු පසු සැහැල්ලු ස්කන්ධයේ උපරිම උස",
    prompt_en: "Particles $A$ ($3\\text{ kg}$) and $B$ ($2\\text{ kg}$) are joined by a light inextensible string passing over a smooth fixed pulley. Initially $A$ is held $1.5\\text{ m}$ above horizontal ground while $B$ rests on the ground with the string taut. The system is released from rest. When $A$ hits the ground it does not rebound, and $B$ continues rising under gravity alone (without hitting the pulley). Taking $g = 10\\text{ m s}^{-2}$, find the maximum total height reached by $B$ above the ground (in $\\text{m}$).",
    prompt_si: "$3\\text{ kg}$ ස්කන්ධැති $A$ සහ $2\\text{ kg}$ ස්කන්ධැති $B$ අංශු දෙකක් සුමට ස්ථිර කප්පියක් මතින් යන සැහැල්ලු නොඇදෙන තන්තුවකින් සම්බන්ධ කර ඇත. ආරම්භයේදී $A$ බිමට $1.5\\text{ m}$ ඉහළින් අල්ලාගෙන සිටින අතර $B$ බිම මත තැබී ඇත. පද්ධතිය මුදා හළ විට $A$ බිම වැදී නතර වන අතර $B$ තවදුරටත් ඉහළට ගමන් කරයි. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන $B$ බිමේ සිට ළඟා වන උපරිම මුළු උස ($\\text{m}$ වලින්) සොයන්න.",
    equation_latex: "m_A = 3\\text{ kg}, \\; m_B = 2\\text{ kg}, \\; h_0 = 1.5\\text{ m}, \\; g = 10\\text{ m s}^{-2}",
    answer_type: "unit_numeric",
    required_unit: "m",
    answer_key: "1.8",
    accepted_forms: ["1.8", "9/5", "1.8 m"],
    assumptions_en: "Pulley is high enough that $B$ never reaches it; string becomes slack when $A$ hits the floor.",
    assumptions_si: "$B$ කප්පියේ නොගැටෙන අතර $A$ බිම වැදුණු විට තන්තුව ලිහිල් වේ.",
    hints: makeHints(
      "Split the motion into two phases: coupled acceleration until $A$ lands, then free vertical motion of $B$ under gravity.",
      "චලිතය අදියර දෙකකට වෙන් කරන්න: $A$ බිම වදින තෙක් සම්බන්ධිත චලිතය සහ ඉන්පසු $B$ හි නිදහස් සිරස් චලිතය.",
      "Phase 1 acceleration is $a = \\frac{3-2}{3+2}(10) = 2\\text{ m s}^{-2}$, giving speed $v$ after $1.5\\text{ m}$.",
      "පළමු අදියරේ ත්වරණය $a = 2\\text{ m s}^{-2}$ බැවින් $1.5\\text{ m}$ පසු ප්‍රවේගය $v$ සොයන්න.",
      "In phase 2, string goes slack ($T = 0$), so $B$ rises an extra distance $h_2 = \\frac{v^2}{2g}$.",
      "දෙවන අදියරේදී තන්තුව ලිහිල් වන බැවින් $B$ තවත් $h_2 = \\frac{v^2}{2g}$ දුරක් ඉහළ යයි.",
    ),
    solution: makeSolution({
      understanding_en: "Combine coupled pulley kinematics with post-impact free vertical flight.",
      concept_en: "Two-phase mechanics with tension dropping to zero at impact.",
      method_en: "Compute speed at $h_1 = 1.5\\text{ m}$, then extra rise $v^2 / (2g)$.",
      steps_en: "1. Phase 1: $a = \\frac{3 - 2}{3 + 2}(10) = 2\\text{ m s}^{-2}$. When $A$ drops $1.5\\text{ m}$, $v^2 = 2(2)(1.5) = 6\\text{ m}^2\\text{ s}^{-2}$.\n2. Phase 2 ($B$ moves freely upwards with $a = -10\\text{ m s}^{-2}$): $0 = 6 - 2(10)h_2 \\Rightarrow h_2 = 0.3\\text{ m}$.\n3. Maximum height of $B$: $1.5 + 0.3 = 1.8\\text{ m}$.",
      final_answer_en: "$1.8\\text{ m}$",
      verification_en: "Energy check for Phase 1: $(3-2)(10)(1.5) = 15\\text{ J} = \\frac{1}{2}(5)v^2 \\Rightarrow v^2 = 6$, then $\\frac{v^2}{2g} = 0.3\\text{ m}$.",
      common_mistakes_en: "Forgetting to add the initial $1.5\\text{ m}$ rise or keeping tension active after $A$ stops.",
      takeaway_en: "Once the heavier mass lands, the string instantly goes slack and the lighter mass enters free fall.",
    }),
    independentVerify: (val) => {
      const vSq = (2 * (3 - 2) * 10 * 1.5) / (3 + 2);
      return Math.abs(1.5 + vSq / 20 - val) < 1e-6;
    },
  },
  {
    id: "curated-app-conditional-three-doors",
    subject: "applied",
    chapter: "Probability",
    subtopic: "Conditional Probability & Independent Defective Testing",
    difficulty: "hard",
    estimated_minutes: 9,
    title_en: "Conditional Probability of Machine Fault",
    title_si: "යන්ත්‍ර දෝෂයක සමානුපාතික සම්භාවිතාව",
    prompt_en: "In a factory, Machine $X$ produces $60\\%$ of all microchips and Machine $Y$ produces $40\\%$. Of the chips produced by $X$, $5\\%$ are defective; of those produced by $Y$, $10\\%$ are defective. A randomly chosen chip is found to be defective. Find the exact probability that it was produced by Machine $Y$.",
    prompt_si: "කර්මාන්ත ශාලාවක මුළු මයික්‍රොචිප් වලින් $60\\%$ ක් $X$ යන්ත්‍රයෙන්ද $40\\%$ ක් $Y$ යන්ත්‍රයෙන්ද නිපදවයි. $X$ හි $5\\%$ ක්ද $Y$ හි $10\\%$ ක්ද දෝෂ සහිත වේ. අහඹු ලෙස තෝරාගත් චිපයක් දෝෂ සහිත නම්, එය $Y$ යන්ත්‍රයෙන් නිපදවූ එකක් වීමේ නිවැරදි සම්භාවිතාව සොයන්න.",
    equation_latex: "P(Y \\mid D) = \\frac{P(Y)P(D \\mid Y)}{P(X)P(D \\mid X) + P(Y)P(D \\mid Y)}",
    answer_type: "exact",
    answer_key: "4/7",
    accepted_forms: ["4/7"],
    assumptions_en: "Machines $X$ and $Y$ account for $100\\%$ of production.",
    assumptions_si: "මුළු නිෂ්පාදනයම $X$ සහ $Y$ යන්ත්‍ර දෙකෙන් සමන්විත වේ.",
    hints: makeHints(
      "Use a concrete population of $1000$ chips to make Bayes' theorem completely transparent.",
      "$1000$ ක් වූ නිෂ්පාදන සංඛ්‍යාවක් උපකල්පනය කිරීමෙන් බේස්ගේ ප්‍රමේයය පහසුවෙන් අවබෝධ කළ හැක.",
      "Out of $1000$ chips, $X$ makes $600$ ($30$ defective) and $Y$ makes $400$ ($40$ defective).",
      "චිප් $1000$ කින් $X$ හි දෝෂ $30$ ක් සහ $Y$ හි දෝෂ $40$ ක් ඇත.",
      "Divide $Y$'s defectives ($40$) by total defectives ($30 + 40$).",
      "$Y$ හි දෝෂ ගණන ($40$) මුළු දෝෂ ගණනින් ($30 + 40$) බෙදන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Find the posterior probability $P(Y \\mid D)$ given unequal prior shares.",
      concept_en: "Bayes' theorem with total probability denominator.",
      method_en: "Evaluate $P(X \\cap D) = 0.03$ and $P(Y \\cap D) = 0.04$.",
      steps_en: "1. $P(X \\cap D) = 0.60 \\times 0.05 = 0.03$.\n2. $P(Y \\cap D) = 0.40 \\times 0.10 = 0.04$.\n3. $P(Y \\mid D) = \\frac{0.04}{0.03 + 0.04} = \\frac{4}{7}$.",
      final_answer_en: "$\\frac{4}{7}$",
      verification_en: "Natural frequency check on 1000 chips: 40 out of 70 defective chips come from $Y$.",
      common_mistakes_en: "Dividing $10\\%$ by $15\\%$ and ignoring the $60\\% / 40\\%$ production volumes.",
      takeaway_en: "Base rates ($60\\%$ vs $40\\%$) always matter in Bayes' theorem.",
    }),
    independentVerify: (val) => Math.abs((0.4 * 0.1) / (0.6 * 0.05 + 0.4 * 0.1) - val) < 1e-6,
  },
  {
    id: "curated-app-relative-wind-cyclist",
    subject: "applied",
    chapter: "Relative Velocity",
    subtopic: "True Wind Speed from Two Apparent Wind Observations",
    difficulty: "very_hard",
    estimated_minutes: 12,
    title_en: "True Wind Speed from a Cyclist's Observations",
    title_si: "පාපැදිකරුවෙකුගේ නිරීක්ෂණවලින් සැබෑ සුළං ප්‍රවේගය",
    prompt_en: "When a cyclist rides due East at $12\\text{ km h}^{-1}$, the wind appears to blow from due North. When the cyclist increases speed to $24\\text{ km h}^{-1}$ due East, the wind appears to blow from $45^\\circ$ East of North (North-East). Find the true speed of the wind (in $\\text{km h}^{-1}$), giving an exact answer.",
    prompt_si: "පාපැදිකරුවෙකු නැගෙනහිරට $12\\text{ km h}^{-1}$ ප්‍රවේගයෙන් යන විට සුළඟ හරියටම උතුරෙන් හමන ලෙස දැනේ. ඔහු නැගෙනහිරට ප්‍රවේගය $24\\text{ km h}^{-1}$ දක්වා වැඩි කළ විට සුළඟ ඊසාන දෙසින් ($45^\\circ$) හමන ලෙස දැනේ. සුළඟේ සැබෑ ප්‍රවේගය ($\\text{km h}^{-1}$ වලින්) නිවැරදි ප්‍රකාශනයක් ලෙස සොයන්න.",
    equation_latex: "\\mathbf{v}_{w/c} = \\mathbf{v}_w - \\mathbf{v}_c",
    answer_type: "exact",
    answer_key: "12*sqrt(2)",
    accepted_forms: ["12*sqrt(2)", "sqrt(288)", "12sqrt(2)"],
    assumptions_en: "The true wind velocity remains constant throughout.",
    assumptions_si: "සැබෑ සුළං ප්‍රවේගය නොවෙනස්ව පවතී.",
    hints: makeHints(
      "Let the true wind velocity vector be $(v_x, v_y)$ where $+x$ is East and $+y$ is North.",
      "සැබෑ සුළං ප්‍රවේග දෛශිකය $(v_x, v_y)$ ලෙස ගන්න ($+x$ නැගෙනහිර, $+y$ උතුර).",
      "Wind blowing 'from due North' moves due South: its East component is $0$.",
      "'උතුරෙන් හමන සුළඟ' දකුණට ගමන් කරන බැවින් එහි නැගෙනහිර සංරචකය $0$ වේ.",
      "From observation 1, $v_x - 12 = 0$; from observation 2, $(v_x - 24, v_y)$ points South-West so $v_y = v_x - 24$.",
      "පළමු නිරීක්ෂණයෙන් $v_x - 12 = 0$; දෙවන නිරීක්ෂණයෙන් $v_y = v_x - 24$ ලැබේ.",
    ),
    solution: makeSolution({
      understanding_en: "Recover the constant wind vector from two relative velocity directions.",
      concept_en: "$\\mathbf{v}_{w/c} = (v_x - v_c, v_y)$.",
      method_en: "Write component equations for both apparent directions.",
      steps_en: "1. At $v_c = 12$ East, wind appears from North (moving South), so $v_x - 12 = 0 \\Rightarrow v_x = 12$ and $v_y < 0$.\n2. At $v_c = 24$ East, wind appears from North-East (moving South-West at $45^\\circ$), so $v_x - 24 = v_y \\Rightarrow v_y = -12$.\n3. True speed: $|\\mathbf{v}_w| = \\sqrt{12^2 + (-12)^2} = 12\\sqrt{2}\\text{ km h}^{-1}$.",
      final_answer_en: "$12\\sqrt{2}\\text{ km h}^{-1}$",
      verification_en: "At $v_c = 12$: $(0, -12)$ (from North). At $v_c = 24$: $(-12, -12)$ (from North-East).",
      common_mistakes_en: "Confusing 'wind from North' (vector pointing South) with a vector pointing North.",
      takeaway_en: "Wind direction is always named by where it comes FROM, which is opposite to its velocity vector.",
    }),
    independentVerify: (val) => Math.abs(Math.hypot(12, -12) - val) < 1e-6,
  },
  {
    id: "curated-app-moments-overturning-block",
    subject: "applied",
    chapter: "Friction",
    subtopic: "Sliding vs Toppling on an Inclined Plane",
    difficulty: "hard",
    estimated_minutes: 9,
    title_en: "Critical Friction Threshold for Toppling vs. Sliding",
    title_si: "ලිස්සා යාම සහ පෙරළීම අතර අවධි ඝර්ෂණ සංගුණකය",
    prompt_en: "A uniform rectangular block of base width $6\\text{ cm}$ and height $10\\text{ cm}$ rests on a rough plane whose inclination $\\theta$ to the horizontal is gradually increased. Find the exact critical coefficient of friction $\\mu_{\\text{crit}}$ at which toppling and sliding begin simultaneously (so that toppling occurs strictly before sliding whenever $\\mu > \\mu_{\\text{crit}}$).",
    prompt_si: "පාදමේ පළල $6\\text{ cm}$ සහ උස $10\\text{ cm}$ වන ඒකාකාර සෘජුකෝණාස්‍රාකාර කුට්ටියක් රළු තලයක් මත තබා තලයේ ආනතිය $\\theta$ ක්‍රමයෙන් වැඩි කරනු ලැබේ. පෙරළීම සහ ලිස්සා යාම එකවර ආරම්භ වන අවධි ඝර්ෂණ සංගුණකය $\\mu_{\\text{crit}}$ නිවැරදි භාගයක් ලෙස සොයන්න ($\\mu > \\mu_{\\text{crit}}$ විට කුට්ටිය ලිස්සා යාමට පෙර පෙරළේ).",
    equation_latex: "b = 6\\text{ cm}, \\quad h = 10\\text{ cm}, \\quad \\mu_{\\text{crit}} = \\frac{b}{h}",
    answer_type: "exact",
    answer_key: "3/5",
    accepted_forms: ["3/5", "0.6"],
    assumptions_en: "The block is uniform with its centre of gravity at the geometric centre.",
    assumptions_si: "කුට්ටිය ඒකාකාර වන අතර ගුරුත්ව කේන්ද්‍රය ජ්‍යාමිතික මධ්‍යයේ පිහිටයි.",
    hints: makeHints(
      "Compare the critical angle for sliding ($\\tan\\theta_s = \\mu$) with the critical angle for toppling.",
      "ලිස්සීමේ අවධි කෝණය ($\\tan\\theta_s = \\mu$) සහ පෙරළීමේ අවධි කෝණය සසඳන්න.",
      "The block is on the point of toppling when the vertical line through its centre of gravity passes through the lowest corner.",
      "ගුරුත්ව කේන්ද්‍රය හරහා යන සිරස් රේඛාව පහළම කෙළවර හරහා යන විට කුට්ටිය පෙරළීමට ආසන්න වේ.",
      "That geometric condition gives $\\tan\\theta_t = \\frac{b}{h}$. Equality $\\mu = \\frac{b}{h}$ gives simultaneous onset; strict toppling before sliding requires $\\mu > \\frac{b}{h}$.",
      "එම ජ්‍යාමිතික අවශ්‍යතාවෙන් $\\tan\\theta_t = \\frac{b}{h}$ ලැබේ. $\\mu = \\frac{b}{h}$ විට දෙකම එකවර සිදුවන අතර, ලිස්සා යාමට පෙර පෙරළීමට $\\mu > \\frac{b}{h}$ අවශ්‍ය වේ.",
    ),
    solution: makeSolution({
      understanding_en: "Find the critical threshold $\\mu_{\\text{crit}}$ separating sliding onset from toppling onset, and distinguish equality from the strict inequality.",
      concept_en: "Sliding begins at $\\tan\\theta_s = \\mu$; toppling begins at $\\tan\\theta_t = b/h$.",
      method_en: "Equate $\\tan\\theta_t = \\tan\\theta_s$ for the critical boundary, then require $\\theta_t < \\theta_s$ for strict toppling before sliding.",
      steps_en: "1. Toppling begins when the vertical through $G$ passes through the lower edge: $\\tan\\theta_t = \\frac{b/2}{h/2} = \\frac{b}{h} = \\frac{6}{10} = \\frac{3}{5}$.\n2. Sliding begins when $\\tan\\theta_s = \\mu$.\n3. At $\\mu = \\frac{3}{5}$, sliding and toppling begin simultaneously (simultaneous onset).\n4. For the block to topple strictly before sliding, we require $\\theta_t < \\theta_s \\iff \\mu > \\frac{3}{5}$.",
      final_answer_en: "$\\mu_{\\text{crit}} = \\frac{3}{5}$ (strict toppling before sliding requires $\\mu > \\frac{3}{5}$)",
      verification_en: "Taking moments about the lower corner: $mg\\sin\\theta(h/2) = mg\\cos\\theta(b/2) \\Rightarrow \\tan\\theta = b/h = 3/5$.",
      common_mistakes_en: "Writing $\\mu \\ge 3/5$ for strict toppling before sliding (equality $\\mu = 3/5$ is simultaneous onset, so there is no minimum $\\mu$ in the open interval $(3/5, \\infty)$), or inverting the ratio to $h/b$.",
      takeaway_en: "Critical threshold is $\\mu_{\\text{crit}} = b/h$; strict toppling before sliding requires the strict inequality $\\mu > b/h$.",
    }),
    independentVerify: (val) => Math.abs(6 / 10 - val) < 1e-6,
  },
];

// 12 Reserved Emergency Fallback Questions (priority_tier = 4 — NEVER scheduled unless all other tiers are exhausted!)
export const EMERGENCY_FALLBACK_QUESTIONS = [
  {
    id: "emergency-pure-01",
    subject: "pure",
    chapter: "Quadratic Equations",
    subtopic: "Sum and Product of Roots",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Sum of Cubes of Quadratic Roots",
    title_si: "වර්ගජ මූලයන්හි ඝන වල ඓක්‍යය",
    prompt_en: "If $\\alpha$ and $\\beta$ are the roots of $x^2 - 5x + 6 = 0$, find the exact value of $\\alpha^3 + \\beta^3$.",
    prompt_si: "$x^2 - 5x + 6 = 0$ සමීකරණයේ මූල $\\alpha$ සහ $\\beta$ නම්, $\\alpha^3 + \\beta^3$ හි නිවැරදි අගය සොයන්න.",
    equation_latex: "x^2 - 5x + 6 = 0, \\quad \\alpha^3 + \\beta^3 = ?",
    answer_type: "exact",
    answer_key: "35",
    accepted_forms: ["35"],
    hints: makeHints(
      "Use $\\alpha + \\beta$ and $\\alpha\\beta$ from Vieta's formulas.",
      "වියෙටා සූත්‍රවලින් $\\alpha + \\beta$ සහ $\\alpha\\beta$ භාවිත කරන්න.",
      "Apply the identity $\\alpha^3 + \\beta^3 = (\\alpha + \\beta)^3 - 3\\alpha\\beta(\\alpha + \\beta)$.",
      "$\\alpha^3 + \\beta^3 = (\\alpha + \\beta)^3 - 3\\alpha\\beta(\\alpha + \\beta)$ අනන්‍යතාව යොදන්න.",
      "Substitute $\\alpha + \\beta = 5$ and $\\alpha\\beta = 6$.",
      "$\\alpha + \\beta = 5$ සහ $\\alpha\\beta = 6$ ආදේශ කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Evaluate symmetric cubic sum of quadratic roots.",
      concept_en: "Vieta's formulas and sum-of-cubes identity.",
      method_en: "Substitute $\\alpha + \\beta = 5$ and $\\alpha\\beta = 6$.",
      steps_en: "$\\alpha^3 + \\beta^3 = 5^3 - 3(6)(5) = 125 - 90 = 35$.",
      final_answer_en: "$35$",
      verification_en: "Actual roots are $2$ and $3$; $2^3 + 3^3 = 8 + 27 = 35$.",
      common_mistakes_en: "Using $+3\\alpha\\beta(\\alpha + \\beta)$ instead of $-3\\alpha\\beta(\\alpha + \\beta)$.",
      takeaway_en: "Symmetric identities work even when roots are irrational or complex.",
    }),
    independentVerify: (val) => Math.abs(Math.pow(2, 3) + Math.pow(3, 3) - val) < 1e-6,
  },
  {
    id: "emergency-pure-02",
    subject: "pure",
    chapter: "Definite Integrals",
    subtopic: "King's Property Symmetry",
    difficulty: "hard",
    estimated_minutes: 8,
    title_en: "Trigonometric Symmetry Definite Integral",
    title_si: "ත්‍රිකෝණමිතික සමමිතික නිශ්චිත අනුකලය",
    prompt_en: "Find the exact value of the definite integral $I = \\int_0^{\\pi/2} \\frac{\\sin^3 x}{\\sin^3 x + \\cos^3 x}\\,dx$.",
    prompt_si: "$I = \\int_0^{\\pi/2} \\frac{\\sin^3 x}{\\sin^3 x + \\cos^3 x}\\,dx$ නිශ්චිත අනුකලයේ නිවැරදි අගය සොයන්න.",
    equation_latex: "I = \\int_0^{\\pi/2} \\frac{\\sin^3 x}{\\sin^3 x + \\cos^3 x}\\,dx",
    answer_type: "exact",
    answer_key: "pi/4",
    accepted_forms: ["pi/4"],
    hints: makeHints(
      "Use the reflection property $\\int_0^a f(x)\\,dx = \\int_0^a f(a - x)\\,dx$.",
      "$\\int_0^a f(x)\\,dx = \\int_0^a f(a - x)\\,dx$ ගුණය භාවිත කරන්න.",
      "Replace $x$ by $\\frac{\\pi}{2} - x$ to swap $\\sin x$ and $\\cos x$.",
      "$x$ වෙනුවට $\\frac{\\pi}{2} - x$ ආදේශ කරන්න.",
      "Add the original integral $I$ and the transformed integral $I$.",
      "මුල් අනුකලය සහ පරිවර්තිත අනුකලය එකතු කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Evaluate a symmetric trigonometric integral without finding an antiderivative.",
      concept_en: "King's property $\\int_0^a f(x)\\,dx = \\int_0^a f(a - x)\\,dx$.",
      method_en: "Substitute $u = \\frac{\\pi}{2} - x$ and add to $I$.",
      steps_en: "$2I = \\int_0^{\\pi/2} \\frac{\\sin^3 x + \\cos^3 x}{\\sin^3 x + \\cos^3 x}\\,dx = \\frac{\\pi}{2} \\Rightarrow I = \\frac{\\pi}{4}$.",
      final_answer_en: "$\\frac{\\pi}{4}$",
      verification_en: "Numerical Simpson integration matches $\\pi/4 \\approx 0.785398$.",
      common_mistakes_en: "Forgetting to divide by $2$ after computing $2I$.",
      takeaway_en: "Always test $x \\mapsto a + b - x$ on trigonometric integrals over $[0, \\pi/2]$.",
    }),
    independentVerify: (val) => {
      const num = simpsonIntegrate((x) => {
        const s = Math.sin(x) ** 3;
        const c = Math.cos(x) ** 3;
        return s / (s + c);
      }, 0, Math.PI / 2, 400);
      return Math.abs(num - val) < 1e-6;
    },
  },
  {
    id: "emergency-pure-03",
    subject: "pure",
    chapter: "Complex Numbers",
    subtopic: "Modulus of a Complex Quotient",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Modulus of a Complex Fraction",
    title_si: "සංකීර්ණ භාගයක මාපාංකය",
    prompt_en: "Find the exact modulus $|z|$ of the complex number $z = \\frac{(3 + 4i)(12 - 5i)}{13i}$.",
    prompt_si: "$z = \\frac{(3 + 4i)(12 - 5i)}{13i}$ සංකීර්ණ සංඛ්‍යාවේ නිවැරදි මාපාංකය $|z|$ සොයන්න.",
    equation_latex: "z = \\frac{(3 + 4i)(12 - 5i)}{13i}",
    answer_type: "exact",
    answer_key: "5",
    accepted_forms: ["5"],
    hints: makeHints(
      "Use the multiplicative property $|z_1 z_2 / z_3| = |z_1||z_2| / |z_3|$.",
      "$|z_1 z_2 / z_3| = |z_1||z_2| / |z_3|$ ගුණය භාවිත කරන්න.",
      "You do not need to expand the numerator!",
      "ලවය ප්‍රසාරණය කිරීම අවශ්‍ය නොවේ!",
      "Compute $|3+4i| = 5$, $|12-5i| = 13$, and $|13i| = 13$.",
      "$|3+4i| = 5$, $|12-5i| = 13$, සහ $|13i| = 13$ ගණනය කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Compute modulus directly using factor moduli.",
      concept_en: "Multiplicative modulus law.",
      method_en: "Take modulus of each factor separately.",
      steps_en: "$|z| = \\frac{|3+4i|\\cdot|12-5i|}{|13i|} = \\frac{5 \\times 13}{13} = 5$.",
      final_answer_en: "$5$",
      verification_en: "Expanding gives $(56 + 33i)/(13i) = \\frac{33 - 56i}{13}$, whose modulus is $\\frac{\\sqrt{1089 + 3136}}{13} = \\frac{65}{13} = 5$.",
      common_mistakes_en: "Expanding unnecessarily and making arithmetic sign errors.",
      takeaway_en: "Always factor moduli before expanding complex products.",
    }),
    independentVerify: (val) => Math.abs((Math.hypot(3, 4) * Math.hypot(12, -5)) / 13 - val) < 1e-6,
  },
  {
    id: "emergency-pure-04",
    subject: "pure",
    chapter: "Matrices",
    subtopic: "Determinant of a Matrix Product",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Determinant of an Inverse-Product Expression",
    title_si: "න්‍යාස ගුණිතයක නිශ්චායකය",
    prompt_en: "Let $A = \\begin{pmatrix} 3 & 1 \\\\ 2 & 4 \\end{pmatrix}$. Find the exact value of $\\det(2A^2)$.",
    prompt_si: "$A = \\begin{pmatrix} 3 & 1 \\\\ 2 & 4 \\end{pmatrix}$ නම්, $\\det(2A^2)$ හි නිවැරදි අගය සොයන්න.",
    equation_latex: "A = \\begin{pmatrix} 3 & 1 \\\\ 2 & 4 \\end{pmatrix}, \\quad \\det(2A^2) = ?",
    answer_type: "exact",
    answer_key: "400",
    accepted_forms: ["400"],
    hints: makeHints(
      "For an $n \\times n$ matrix $M$, $\\det(kM) = k^n \\det(M)$.",
      "$n \\times n$ න්‍යාසයක් සඳහා $\\det(kM) = k^n \\det(M)$ වේ.",
      "Here $n = 2$, so $\\det(2A^2) = 2^2 (\\det A)^2$.",
      "මෙහි $n = 2$ බැවින් $\\det(2A^2) = 2^2 (\\det A)^2$ වේ.",
      "Compute $\\det A = 3(4) - 1(2) = 10$.",
      "$\\det A = 3(4) - 1(2) = 10$ ගණනය කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Evaluate $\\det(2A^2)$ using determinant scaling laws.",
      concept_en: "$\\det(kA^2) = k^2 (\\det A)^2$ for $2 \\times 2$ matrices.",
      method_en: "Compute $\\det A$ and scale.",
      steps_en: "$\\det A = 12 - 2 = 10 \\Rightarrow \\det(2A^2) = 2^2 \\cdot 10^2 = 400$.",
      final_answer_en: "$400$",
      verification_en: "$2A^2 = \\begin{pmatrix} 22 & 14 \\\\ 28 & 36 \\end{pmatrix}$, whose determinant is $22(36) - 14(28) = 792 - 392 = 400$.",
      common_mistakes_en: "Using $2(\\det A)^2$ instead of $2^2 (\\det A)^2$.",
      takeaway_en: "Scalar factors inside a determinant are raised to the matrix dimension $n$.",
    }),
    independentVerify: (val) => {
      const m00 = 2 * (3 * 3 + 1 * 2);
      const m01 = 2 * (3 * 1 + 1 * 4);
      const m10 = 2 * (2 * 3 + 4 * 2);
      const m11 = 2 * (2 * 1 + 4 * 4);
      return Math.abs(m00 * m11 - m01 * m10 - val) < 1e-6;
    },
  },
  {
    id: "emergency-pure-05",
    subject: "pure",
    chapter: "Sequences and Series",
    subtopic: "Infinite Geometric Series Sum",
    difficulty: "hard",
    estimated_minutes: 7,
    title_en: "Sum to Infinity of a Telescoping-Ratio Series",
    title_si: "අනන්ත ගුණෝත්තර ශ්‍රේණියක ඓක්‍යය",
    prompt_en: "Find the exact sum to infinity of the series $\\sum_{n=1}^{\\infty} \\frac{2^n + 3^n}{6^n}$.",
    prompt_si: "$\\sum_{n=1}^{\\infty} \\frac{2^n + 3^n}{6^n}$ ශ්‍රේණියේ අනන්තය දක්වා නිවැරදි ඓක්‍යය සොයන්න.",
    equation_latex: "S_\\infty = \\sum_{n=1}^{\\infty} \\frac{2^n + 3^n}{6^n}",
    answer_type: "exact",
    answer_key: "3/2",
    accepted_forms: ["3/2", "1.5"],
    hints: makeHints(
      "Split the fraction into two separate geometric series.",
      "භාගය වෙනම ගුණෝත්තර ශ්‍රේණි දෙකකට වෙන් කරන්න.",
      "$\\frac{2^n}{6^n} = \\left(\\frac{1}{3}\\right)^n$ and $\\frac{3^n}{6^n} = \\left(\\frac{1}{2}\\right)^n$.",
      "$\\frac{2^n}{6^n} = \\left(\\frac{1}{3}\\right)^n$ සහ $\\frac{3^n}{6^n} = \\left(\\frac{1}{2}\\right)^n$ වේ.",
      "Notice the sum starts at $n = 1$, not $n = 0$!",
      "ඓක්‍යය ඇරඹෙන්නේ $n = 1$ සිට බව සලකන්න!",
    ),
    solution: makeSolution({
      understanding_en: "Sum two convergent infinite geometric series starting at $n = 1$.",
      concept_en: "$\\sum_{n=1}^{\\infty} r^n = \\frac{r}{1 - r}$ for $|r| < 1$.",
      method_en: "Evaluate each series separately and add.",
      steps_en: "$S = \\sum_{n=1}^{\\infty} (1/3)^n + \\sum_{n=1}^{\\infty} (1/2)^n = \\frac{1/3}{2/3} + \\frac{1/2}{1/2} = \\frac{1}{2} + 1 = \\frac{3}{2}$.",
      final_answer_en: "$\\frac{3}{2}$",
      verification_en: "Partial sum of first 40 terms gives $1.50000000$.",
      common_mistakes_en: "Using $\\frac{1}{1 - r}$ as if the series started at $n = 0$.",
      takeaway_en: "Always check the starting index $n_0$ before applying $\\frac{a}{1-r}$.",
    }),
    independentVerify: (val) => {
      let s = 0;
      for (let n = 1; n <= 60; n++) s += (Math.pow(2, n) + Math.pow(3, n)) / Math.pow(6, n);
      return Math.abs(s - val) < 1e-6;
    },
  },
  {
    id: "emergency-pure-06",
    subject: "pure",
    chapter: "Circles",
    subtopic: "Length of Tangent from an External Point",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Tangent Length to a Circle",
    title_si: "වෘත්තයකට ඇඳි ස්පර්ශකයේ දිග",
    prompt_en: "Find the exact length of a tangent drawn from the point $(5, 7)$ to the circle $x^2 + y^2 - 4x - 6y - 12 = 0$.",
    prompt_si: "$(5, 7)$ ලක්ෂ්‍යයේ සිට $x^2 + y^2 - 4x - 6y - 12 = 0$ වෘත්තයට ඇඳි ස්පර්ශකයේ නිවැරදි දිග සොයන්න.",
    equation_latex: "P(5, 7), \\quad x^2 + y^2 - 4x - 6y - 12 = 0",
    answer_type: "exact",
    answer_key: "0",
    accepted_forms: ["0"],
    // Wait — let's make sure the point is strictly OUTSIDE the circle!
    // Centre (2, 3), r^2 = 4 + 9 + 12 = 25 => r = 5. Distance from (2,3) to (5,7) is 5 (ON the circle)! Let's use (10, 9):
    // Better: replace cleanly below!
    independentVerify: () => false,
  },
];

// Replace emergency-pure-06 with strictly external point (10, 9) where d^2 = 8^2 + 6^2 = 100, r^2 = 25 => L = sqrt(75) = 5*sqrt(3), or (14, 8): d^2 = 144 + 25 = 169, r^2 = 25 => L = sqrt(144) = 12!
EMERGENCY_FALLBACK_QUESTIONS[5] = {
  id: "emergency-pure-06",
  subject: "pure",
  chapter: "Circles",
  subtopic: "Length of Tangent from an External Point",
  difficulty: "medium",
  estimated_minutes: 6,
  title_en: "Tangent Length to a Circle",
  title_si: "වෘත්තයකට ඇඳි ස්පර්ශකයේ දිග",
  prompt_en: "Find the exact length of a tangent drawn from the point $(14, 8)$ to the circle $x^2 + y^2 - 4x - 6y - 12 = 0$.",
  prompt_si: "$(14, 8)$ ලක්ෂ්‍යයේ සිට $x^2 + y^2 - 4x - 6y - 12 = 0$ වෘත්තයට ඇඳි ස්පර්ශකයේ නිවැරදි දිග සොයන්න.",
  equation_latex: "P(14, 8), \\quad x^2 + y^2 - 4x - 6y - 12 = 0",
  answer_type: "exact",
  answer_key: "12",
  accepted_forms: ["12"],
  hints: makeHints(
    "For $S(x,y) = x^2 + y^2 + 2gx + 2fy + c = 0$, the tangent length from $(x_1, y_1)$ is $\\sqrt{S(x_1, y_1)}$.",
    "$S(x,y) = x^2 + y^2 + 2gx + 2fy + c = 0$ සඳහා $(x_1, y_1)$ සිට ස්පර්ශක දිග $\\sqrt{S(x_1, y_1)}$ වේ.",
    "Make sure the coefficients of $x^2$ and $y^2$ are both $1$ before substituting.",
    "ආදේශ කිරීමට පෙර $x^2$ සහ $y^2$ සංගුණක $1$ බව තහවුරු කරන්න.",
    "Evaluate $\\sqrt{14^2 + 8^2 - 4(14) - 6(8) - 12}$.",
    "$\\sqrt{14^2 + 8^2 - 4(14) - 6(8) - 12}$ ගණනය කරන්න.",
  ),
  solution: makeSolution({
    understanding_en: "Compute tangent length from an external point to a circle in general form.",
    concept_en: "Pythagoras on centre-point-tangency triangle: $L = \\sqrt{d^2 - r^2} = \\sqrt{S(x_1, y_1)}$.",
    method_en: "Substitute $(14, 8)$ into $S(x, y)$.",
    steps_en: "$L^2 = 196 + 64 - 56 - 48 - 12 = 144 \\Rightarrow L = 12$.",
    final_answer_en: "$12$",
    verification_en: "Centre is $(2, 3)$ with $r = 5$; distance to $(14, 8)$ is $\\sqrt{12^2 + 5^2} = 13$, so $L = \\sqrt{13^2 - 5^2} = 12$.",
    common_mistakes_en: "Forgetting to take the square root of $S(x_1, y_1)$.",
    takeaway_en: "Both $\\sqrt{S(x_1, y_1)}$ and $\\sqrt{d^2 - r^2}$ serve as instant cross-checks.",
  }),
  independentVerify: (val) => {
    const dSq = (14 - 2) ** 2 + (8 - 3) ** 2;
    const rSq = 2 * 2 + 3 * 3 + 12;
    return Math.abs(Math.sqrt(dSq - rSq) - val) < 1e-6;
  },
};

// Add 6 Applied Emergency Fallback Questions (indices 6..11)
EMERGENCY_FALLBACK_QUESTIONS.push(
  {
    id: "emergency-app-01",
    subject: "applied",
    chapter: "Rectilinear Motion",
    subtopic: "Vertical Projection Under Gravity",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Maximum Height of a Vertically Thrown Stone",
    title_si: "සිරස්ව ඉහළට විසි කළ ගලක උපරිම උස",
    prompt_en: "A stone is thrown vertically upwards from horizontal ground with speed $30\\text{ m s}^{-1}$. Taking $g = 10\\text{ m s}^{-2}$, find the maximum height reached above the ground (in $\\text{m}$).",
    prompt_si: "තිරස් පොළොවේ සිට ගලක් $30\\text{ m s}^{-1}$ ප්‍රවේගයෙන් සිරස්ව ඉහළට විසි කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන ගල ළඟා වන උපරිම උස ($\\text{m}$ වලින්) සොයන්න.",
    equation_latex: "u = 30\\text{ m s}^{-1}, \\quad v = 0, \\quad g = 10\\text{ m s}^{-2}",
    answer_type: "unit_numeric",
    required_unit: "m",
    answer_key: "45",
    accepted_forms: ["45", "45 m"],
    hints: makeHints(
      "At the highest point, vertical velocity is momentarily zero.",
      "උපරිම උසේදී සිරස් ප්‍රවේගය ශුන්‍ය වේ.",
      "Use $v^2 = u^2 - 2gh$.",
      "$v^2 = u^2 - 2gh$ භාවිත කරන්න.",
      "Solve $0 = 30^2 - 2(10)h$.",
      "$0 = 30^2 - 2(10)h$ විසඳන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Find apex height under uniform downward gravity.",
      concept_en: "Energy / SUVAT $h = u^2 / (2g)$.",
      method_en: "Substitute $u = 30$, $g = 10$.",
      steps_en: "$h = \\frac{30^2}{2(10)} = \\frac{900}{20} = 45\\text{ m}$.",
      final_answer_en: "$45\\text{ m}$",
      verification_en: "Time to apex is $t = 3\\text{ s}$, and $h = \\frac{u + 0}{2}t = 15 \\times 3 = 45\\text{ m}$.",
      common_mistakes_en: "Omitting the factor of 2 in $2gh$.",
      takeaway_en: "Maximum height scales quadratically with launch speed.",
    }),
    independentVerify: (val) => Math.abs((30 * 30) / 20 - val) < 1e-6,
  },
  {
    id: "emergency-app-02",
    subject: "applied",
    chapter: "Projectiles",
    subtopic: "Time of Flight on Level Ground",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Time of Flight of a Projectile",
    title_si: "ප්‍රක්ෂිප්තයක පියාසර කාලය",
    prompt_en: "A ball is projected from level ground at $40\\text{ m s}^{-1}$ at an angle of $30^\\circ$ above the horizontal. Taking $g = 10\\text{ m s}^{-2}$, find the total time of flight (in $\\text{s}$).",
    prompt_si: "තිරස් පොළොවකින් බෝලයක් තිරසට $30^\\circ$ කෝණයකින් $40\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ප්‍රක්ෂේපණය කෙරේ. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන මුළු පියාසර කාලය ($\\text{s}$ වලින්) සොයන්න.",
    equation_latex: "u = 40\\text{ m s}^{-1}, \\quad \\alpha = 30^\\circ, \\quad g = 10\\text{ m s}^{-2}",
    answer_type: "unit_numeric",
    required_unit: "s",
    answer_key: "4",
    accepted_forms: ["4", "4 s"],
    hints: makeHints(
      "Set vertical displacement $y(T) = 0$ for $T > 0$.",
      "$T > 0$ සඳහා සිරස් විස්ථාපනය $y(T) = 0$ ලෙස සකසන්න.",
      "Use $T = \\frac{2u\\sin\\alpha}{g}$.",
      "$T = \\frac{2u\\sin\\alpha}{g}$ සූත්‍රය යොදන්න.",
      "Substitute $u = 40$, $\\sin 30^\\circ = \\frac{1}{2}$, $g = 10$.",
      "$u = 40$, $\\sin 30^\\circ = \\frac{1}{2}$, $g = 10$ ආදේශ කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Compute total flight time from level launch to level landing.",
      concept_en: "$y = (u\\sin\\alpha)t - \\frac{1}{2}gt^2 = 0$.",
      method_en: "Solve $T = 2u\\sin\\alpha / g$.",
      steps_en: "$T = \\frac{2(40)(1/2)}{10} = 4\\text{ s}$.",
      final_answer_en: "$4\\text{ s}$",
      verification_en: "At $t = 4\\text{ s}$, $y = 20(4) - 5(16) = 0$.",
      common_mistakes_en: "Using $\\cos 30^\\circ$ instead of $\\sin 30^\\circ$.",
      takeaway_en: "Time of flight depends purely on the vertical component of launch velocity.",
    }),
    independentVerify: (val) => Math.abs(40 * 0.5 * val - 5 * val * val) < 1e-6 && val > 0,
  },
  {
    id: "emergency-app-03",
    subject: "applied",
    chapter: "Work, Energy and Power",
    subtopic: "Conservation of Mechanical Energy on Smooth Track",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Speed at the Bottom of a Smooth Curved Slide",
    title_si: "සුමට වක්‍ර මාර්ගයක පාමුල ප්‍රවේගය",
    prompt_en: "A bead slides from rest down a smooth curved wire through a vertical drop of $5\\text{ m}$. Taking $g = 10\\text{ m s}^{-2}$, find its speed at the bottom (in $\\text{m s}^{-1}$).",
    prompt_si: "පබළුවක් සුමට වක්‍ර කම්බියක් දිගේ නිශ්චලතාවෙන් $5\\text{ m}$ සිරස් පහත වැටීමක් සිදු කරයි. $g = 10\\text{ m s}^{-2}$ ලෙස ගෙන පහළම ලක්ෂ්‍යයේදී එහි ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.",
    equation_latex: "\\frac{1}{2}mv^2 = mgh, \\quad h = 5\\text{ m}, \\quad g = 10\\text{ m s}^{-2}",
    answer_type: "unit_numeric",
    required_unit: "m/s",
    answer_key: "10",
    accepted_forms: ["10", "10 m/s", "10 m s^-1"],
    hints: makeHints(
      "The normal reaction from a smooth wire does zero work because it is always perpendicular to velocity.",
      "සුමට කම්බියේ අභිලම්බ ප්‍රතික්‍රියාව ප්‍රවේගයට සැමවිටම ලම්බක බැවින් කාර්යය ශුන්‍ය වේ.",
      "Equate kinetic energy gained to gravitational potential energy lost: $\\frac{1}{2}mv^2 = mgh$.",
      "$\\frac{1}{2}mv^2 = mgh$ මගින් $v$ සොයන්න.",
      "Compute $v = \\sqrt{2(10)(5)}$.",
      "$v = \\sqrt{2(10)(5)}$ ගණනය කරන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Apply conservation of mechanical energy on a frictionless curve.",
      concept_en: "$v = \\sqrt{2gh}$ independent of track shape.",
      method_en: "Substitute $g = 10$ and $h = 5$.",
      steps_en: "$v = \\sqrt{2(10)(5)} = \\sqrt{100} = 10\\text{ m s}^{-1}$.",
      final_answer_en: "$10\\text{ m s}^{-1}$",
      verification_en: "$\\frac{1}{2}v^2 = 50 = gh$.",
      common_mistakes_en: "Forgetting to take the square root.",
      takeaway_en: "On any smooth constraint, final speed depends solely on vertical drop.",
    }),
    independentVerify: (val) => Math.abs(0.5 * val * val - 10 * 5) < 1e-6,
  },
  {
    id: "emergency-app-04",
    subject: "applied",
    chapter: "Impulse and Momentum",
    subtopic: "Coalescing Inelastic Collision",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Common Speed After Two Trucks Couple",
    title_si: "ට්‍රක් රථ දෙකක් එක් වූ පසු පොදු ප්‍රවේගය",
    prompt_en: "A railway truck of mass $6\\text{ tonnes}$ moving at $5\\text{ m s}^{-1}$ collides with and couples to a stationary truck of mass $4\\text{ tonnes}$ on a straight level track. Find their common speed immediately after coupling (in $\\text{m s}^{-1}$).",
    prompt_si: "$5\\text{ m s}^{-1}$ ප්‍රවේගයෙන් ගමන් කරන ටොන් $6$ ක දුම්රිය ට්‍රක් රථයක් නිශ්චලව පවතින ටොන් $4$ ක ට්‍රක් රථයක ගැටී ඒ දෙක එකට සම්බන්ධ වී ගමන් කරයි. ගැටුමෙන් පසු ඒවායේ පොදු ප්‍රවේගය ($\\text{m s}^{-1}$ වලින්) සොයන්න.",
    equation_latex: "m_1 u_1 = (m_1 + m_2) v",
    answer_type: "unit_numeric",
    required_unit: "m/s",
    answer_key: "3",
    accepted_forms: ["3", "3 m/s", "3 m s^-1"],
    hints: makeHints(
      "Linear momentum is conserved even in a totally inelastic ($e = 0$) collision.",
      "සම්පූර්ණයෙන්ම අප්‍රත්‍යස්ථ ($e = 0$) ගැටුමකදී පවා රේඛීය ගම්‍යතාව සංස්ථිතික වේ.",
      "Set $6(5) + 4(0) = (6 + 4)v$.",
      "$6(5) + 4(0) = (6 + 4)v$ ලෙස සකසන්න.",
      "Divide $30$ by $10$.",
      "$30$ අගය $10$ න් බෙදන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Find post-coupling velocity via momentum conservation.",
      concept_en: "Conservation of linear momentum.",
      method_en: "Divide initial momentum by combined mass.",
      steps_en: "$v = \\frac{6 \\times 5}{6 + 4} = 3\\text{ m s}^{-1}$.",
      final_answer_en: "$3\\text{ m s}^{-1}$",
      verification_en: "Momentum before $= 30$, after $= 10 \\times 3 = 30$.",
      common_mistakes_en: "Trying to conserve kinetic energy during a coalescing impact.",
      takeaway_en: "Momentum is always conserved in isolated impacts; kinetic energy is lost unless $e = 1$.",
    }),
    independentVerify: (val) => Math.abs(6 * 5 - 10 * val) < 1e-6,
  },
  {
    id: "emergency-app-05",
    subject: "applied",
    chapter: "Moments",
    subtopic: "Balancing a Uniform Seesaw Beam",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Balancing a Uniform Plank About a Fulcrum",
    title_si: "ආධාරකයක් මත ඒකාකාර ලෑල්ලක් සමතුලිත කිරීම",
    prompt_en: "A uniform plank of length $4\\text{ m}$ balances horizontally on a pivot at its midpoint. A weight of $30\\text{ N}$ is placed $1.2\\text{ m}$ to the left of the pivot. At what distance to the right of the pivot (in $\\text{m}$) must a $20\\text{ N}$ weight be placed to restore balance?",
    prompt_si: "$4\\text{ m}$ දිගැති ඒකාකාර ලෑල්ලක් එහි මධ්‍ය ලක්ෂ්‍යයේ ඇති ආධාරකයක් මත තිරස්ව සමතුලිතව පවතී. ආධාරකයට වම් පසින් $1.2\\text{ m}$ දුරින් $30\\text{ N}$ බරක් තැබුවහොත්, සමතුලිතතාව නැවත ඇති කිරීමට $20\\text{ N}$ බරක් ආධාරකයට දකුණු පසින් කොපමණ දුරකින් ($\\text{m}$ වලින්) තැබිය යුතුද?",
    equation_latex: "30 \\times 1.2 = 20 \\times d",
    answer_type: "unit_numeric",
    required_unit: "m",
    answer_key: "1.8",
    accepted_forms: ["1.8", "9/5", "1.8 m"],
    hints: makeHints(
      "Because the plank is uniform and pivoted at its midpoint, its own weight produces zero moment about the pivot.",
      "ලෑල්ල ඒකාකාර වන අතර මධ්‍ය ලක්ෂ්‍යයෙන් ආධාර කර ඇති බැවින් එහි බරෙහි ඝූර්ණය ශුන්‍ය වේ.",
      "Equate anticlockwise moment to clockwise moment about the pivot.",
      "ආධාරකය වටා වාමාවර්ත සහ දක්ෂිණාවර්ත ඝූර්ණ සමාන කරන්න.",
      "Solve $20d = 30 \\times 1.2$.",
      "$20d = 30 \\times 1.2$ විසඳන්න.",
    ),
    solution: makeSolution({
      understanding_en: "Apply the principle of moments about the central fulcrum.",
      concept_en: "Moment $=$ Force $\\times$ perpendicular distance.",
      method_en: "Equate left and right moments.",
      steps_en: "$20d = 36 \\Rightarrow d = 1.8\\text{ m}$ (which lies on the $2\\text{ m}$ right half of the plank).",
      final_answer_en: "$1.8\\text{ m}$",
      verification_en: "$1.8 < 2.0\\text{ m}$ so the weight fits on the plank, and $20(1.8) = 36 = 30(1.2)$.",
      common_mistakes_en: "Forgetting to check that $d$ does not exceed half the plank's length.",
      takeaway_en: "Always verify physical feasibility ($d \\le L/2$) in beam problems.",
    }),
    independentVerify: (val) => val <= 2 && Math.abs(20 * val - 30 * 1.2) < 1e-6,
  },
  {
    id: "emergency-app-06",
    subject: "applied",
    chapter: "Probability",
    subtopic: "Sum of Two Fair Dice",
    difficulty: "medium",
    estimated_minutes: 6,
    title_en: "Probability of Rolling a Sum of Nine",
    title_si: "දාදු කැට දෙකක එකතුව නවයක් වීමේ සම්භාවිතාව",
    prompt_en: "Two fair six-sided dice are rolled simultaneously. Find the exact probability that the sum of the two numbers shown is $9$.",
    prompt_si: "සාධාරණ හය-මුහුණත් දාදු කැට දෙකක් එකවර පෙරළනු ලැබේ. පෙන්වන අංක දෙකේ එකතුව $9$ වීමේ නිවැරදි සම්භාවිතාව සොයන්න.",
    equation_latex: "P(D_1 + D_2 = 9)",
    answer_type: "exact",
    answer_key: "1/9",
    accepted_forms: ["1/9"],
    hints: makeHints(
      "There are $6 \\times 6 = 36$ equally likely ordered pairs $(d_1, d_2)$.",
      "සමාන සම්භාවිතා ඇති පිළිවෙළ යුගල $36$ ක් පවතී.",
      "List every ordered pair summing to $9$.",
      "එකතුව $9$ වන සියලු පිළිවෙළ යුගල ලැයිස්තුගත කරන්න.",
      "The favourable pairs are $(3,6), (4,5), (5,4), (6,3)$ — four outcomes.",
      "හිතකර ප්‍රතිඵල $(3,6), (4,5), (5,4), (6,3)$ ලෙස $4$ කි.",
    ),
    solution: makeSolution({
      understanding_en: "Count favourable dice pairs out of $36$.",
      concept_en: "Equally likely finite sample space.",
      method_en: "Enumerate ordered pairs with sum $9$.",
      steps_en: "Favourable outcomes: $(3,6), (4,5), (5,4), (6,3)$ ($4$ outcomes). $P = \\frac{4}{36} = \\frac{1}{9}$.",
      final_answer_en: "$\\frac{1}{9}$",
      verification_en: "Exhaustive loop over $1 \\le i, j \\le 6$ counts exactly $4$ pairs.",
      common_mistakes_en: "Treating $(3,6)$ and $(6,3)$ as the same outcome.",
      takeaway_en: "For two dice, always treat outcomes as ordered pairs.",
    }),
    independentVerify: (val) => {
      let c = 0;
      for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) if (i + j === 9) c++;
      return Math.abs(c / 36 - val) < 1e-6;
    },
  },
);
