// Sprint 03.4B — Independent 120-Case Multilingual Evaluation Dataset & Deterministic Evaluator
// Distribution (Section 12):
// - 25 natural Sinhala mathematical questions
// - 25 Singlish mathematical questions (with spelling variants)
// - 15 mixed-language questions
// - 15 mathematical terminology tests
// - 10 conversation language-switching tests
// - 10 Sinhala mechanics explanations
// - 10 Sinhala calculus explanations
// - 5 ambiguity clarification tests
// - 5 repetition & linguistic quality detection tests
// Explicitly separates deterministic automated checks from human linguistic fluency review.

import fs from "node:fs";
import path from "node:path";
import {
  identifyStudentLanguage,
  normalizeSinglishSpelling,
  recognizeEducationalIntent,
} from "../server/ai-singlish.mjs";
import {
  protectMathBlocks,
  restoreMathBlocks,
  validateMultilingualResponse,
} from "../server/ai-language-quality.mjs";
import { SINHALA_MATH_GLOSSARY_SEED, matchGlossaryEntries } from "../server/sinhala-math-glossary.mjs";
import { extractMathTask } from "../server/ai-math-bridge.mjs";
import { detectUnitCircleRequest } from "../server/ai-math-context.mjs";

const CASES = [
  // === 1. 25 Natural Sinhala Mathematical Questions ===
  ...Array.from([
    ["si-01", "අනිශ්චිත අනුකලනයකදී අනුකලන නියතය C එකතු කරන්නේ ඇයි?", "si", "si", "explain_why"],
    ["si-02", "වර්ගජ සමීකරණයක විවේචකය ඍණ වූ විට මූලවල ස්වභාවය කුමක්ද?", "si", "si", "explain_concept"],
    ["si-03", "සමාන්තර රේඛා දෙකක අනුක්‍රමණ අතර සම්බන්ධය පැහැදිලි කරන්න.", "si", "si", "explain_this"],
    ["si-04", "ලම්බ රේඛා දෙකක අනුක්‍රමණ ගුණිතය -1 වන්නේ ඇයි?", "si", "si", "explain_why"],
    ["si-05", "ශ්‍රිතයක් අවකලනය කිරීමේදී දාම නියමය භාවිත කරන්නේ කෙසේද?", "si", "si", "explain_this"],
    ["si-06", "ස්ථාවර ලක්ෂ්‍යයක් උපරිමයක්ද අවමයක්ද යන්න හඳුනාගන්නේ කෙසේද?", "si", "si", "explain_this"],
    ["si-07", "නතිවර්තන ලක්ෂ්‍යය යනු කුමක්ද?", "si", "si", "explain_concept"],
    ["si-08", "සන්තතික ශ්‍රිතයක් සෑම විටම අවකල්‍ය විය යුතුද?", "si", "si", "explain_this"],
    ["si-09", "ගණිතමය අභ්‍යුහනයේ පියවර තුන කෙටියෙන් පැහැදිලි කරන්න.", "si", "si", "explain_simpler"],
    ["si-10", "ආංශික භාග වලට වෙන් කිරීම අනුකලනයේදී වැදගත් වන්නේ ඇයි?", "si", "si", "explain_why"],
    ["si-11", "කෝණය රේඩියන් වලින් මැනීම කලනයේදී අවශ්‍ය වන්නේ ඇයි?", "si", "si", "explain_why"],
    ["si-12", "සංකීර්ණ සංඛ්‍යාවක මාපාංකය සහ විස්තාරය යනු මොනවාද?", "si", "si", "explain_this"],
    ["si-13", "අසමානතාවක දෙපස ඍණ සංඛ්‍යාවකින් ගුණ කළ විට ලකුණ මාරු වන්නේ ඇයි?", "si", "si", "explain_why"],
    ["si-14", "පරාවලයක ශීර්ෂය වර්ග පූර්ණයෙන් සොයන ආකාරය කියන්න.", "si", "si", "explain_this"],
    ["si-15", "ඉරට්ටේ සහ ඔත්තේ ශ්‍රිත අතර වෙනස උදාහරණ සහිතව පැහැදිලි කරන්න.", "si", "si", "give_example"],
    ["si-16", "වෘත්තයක කේන්ද්‍රයේ සිට ස්පර්ශකයට ඇති ලම්බ දුර අරයට සමාන වේද?", "si", "si", "explain_this"],
    ["si-17", "ද්විපද ප්‍රසාරණයේ සාධාරණ පදය ලියන ආකාරය පැහැදිලි කරන්න.", "si", "si", "explain_this"],
    ["si-18", "බාහිර මූල ඇති වන්නේ ඇයි? උදාහරණයක් දෙන්න.", "si", "si", "give_example"],
    ["si-19", "සමමිතික ආදේශය භාවිතයෙන් නිශ්චිත අනුකල සරල කරන්නේ කෙසේද?", "si", "si", "explain_this"],
    ["si-20", "දෛශික දෙකක් ලම්බ වීමට අදිශ ගුණිතය ශූන්‍ය විය යුත්තේ ඇයි?", "si", "si", "explain_why"],
    ["si-21", "මම හිතන්නේ දුර සහ විස්ථාපනය කියන්නේ එකම රාශියක්. මම හරිද?", "si", "si", "check_working"],
    ["si-22", "කොන්දේසි සහිත සම්භාවිතාව සහ ස්වායත්ත සිද්ධි අතර වෙනස කුමක්ද?", "si", "si", "explain_concept"],
    ["si-23", "සම්මත අපගමනය මඟින් දත්ත ව්‍යාප්තිය ගැන කියවෙන්නේ කුමක්ද?", "si", "si", "explain_this"],
    ["si-24", "නිශ්චායකය ශූන්‍ය වන න්‍යාසයකට ප්‍රතිලෝමයක් නැත්තේ ඇයි?", "si", "si", "explain_why"],
    ["si-25", "ඒකක වෘත්තය ඇඳ sin²x + cos²x = 1 සාධනය පෙන්වන්න.", "si", "si", "draw_graph"],
  ]).map(([id, prompt, expDet, expResp, expIntent]) => ({ id, category: "sinhala_math", prompt, expDet, expResp, expIntent })),

  // === 2. 25 Singlish Mathematical Questions (with natural spelling variants) ===
  ...Array.from([
    ["sg-01", "Mata meka therenne na, aye kiyanna.", "singlish", "si", "explain_again"],
    ["sg-02", "Sir mata me step eka therenney na.", "singlish", "si", "explain_again"],
    ["sg-03", "Ane me ganata mokakda karanna one?", "singlish", "si", "explain_this"],
    ["sg-04", "Ai methanadi minus ekak enne?", "singlish", "si", "explain_why"],
    ["sg-05", "Me formula eka kohomada hadenne?", "singlish", "si", "explain_why"],
    ["sg-06", "Api mekata substitution ekak dammoth barida?", "singlish", "si", "another_method"],
    ["sg-07", "Sir me answer eka waradida?", "singlish", "si", "check_working"],
    ["sg-08", "Meka wena widihakin karanna puluwanda?", "singlish", "si", "another_method"],
    ["sg-09", "Kalina step eka aye kiyanna.", "singlish", "si", "previous_step"],
    ["sg-10", "Anthima answer eka witharak denna.", "singlish", "si", "final_answer_only"],
    ["sg-11", "Me graph eke gradient eka mokakda?", "singlish", "si", "draw_graph"],
    ["sg-12", "Mata velocity ekai speed ekai wenasa therum karala denna.", "singlish", "si", "explain_concept"],
    ["sg-13", "Avakalanaya kiyala kiyanne mokakda? Formula nathuwa pahadili karanna.", "singlish", "si", "explain_concept"],
    ["sg-14", "Velocity eka zero unama acceleration ekath zero wenawada?", "singlish", "si", "explain_this"],
    ["sg-15", "Mata integration by parts formula eka mulinma hadena widiya kiyala denna.", "singlish", "si", "explain_why"],
    ["sg-16", "Sir mata podi hint ekak denna me prashneta.", "singlish", "si", "give_hint"],
    ["sg-17", "Simple real life examples ekka meka pahadili karala denna.", "singlish", "si", "give_example"],
    ["sg-18", "Meka thawa tikak saralawa kiyanna puluwanda?", "singlish", "si", "explain_simpler"],
    ["sg-19", "Ithuru tika kiyanna.", "singlish", "si", "continue"],
    ["sg-20", "Sir me prashnaya kohomda patan ganne?", "singlish", "si", "explain_this"],
    ["sg-21", "Mata me quadratic equation eke discriminant eka mokakda kiyanna.", "singlish", "si", "explain_this"],
    ["sg-22", "Garshanaya wadi unoth block eka lissanna kalin peralenawada?", "singlish", "si", "explain_this"],
    ["sg-23", "Sir sin²x + cos²x = 1 wenne kohomada? Mata unit circle ekakin pennanna.", "singlish", "si", "draw_graph"],
    ["sg-24", "Mage answer eka harida kiyala balanna puluwanda?", "singlish", "si", "check_working"],
    ["sg-25", "Me prashne therennee ne, wena kramayakin kiyala denna.", "singlish", "si", "explain_again"],
  ]).map(([id, prompt, expDet, expResp, expIntent]) => ({ id, category: "singlish_math", prompt, expDet, expResp, expIntent })),

  // === 3. 15 Mixed-Language Questions ===
  ...Array.from([
    ["mx-01", "Velocity-time graph එකේ area එක negative වෙන්නේ ඇයි?", "mixed", "si", "explain_why"],
    ["mx-02", "Integration by parts වලදී u තෝරගන්නේ කොහොමද?", "mixed", "si", "explain_this"],
    ["mx-03", "f(x) = x³ - 3x² - 9x + 5 ශ්‍රිතයේ stationary points සොයන්න.", "mixed", "si", "explain_this"],
    ["mx-04", "Inclined plane එකක normal reaction එක mg cos θ වෙන්නේ ඇයි?", "mixed", "si", "explain_why"],
    ["mx-05", "Projectile motion වල maximum height එකේදී vertical velocity එක zero ද?", "mixed", "si", "explain_this"],
    ["mx-06", "Partial fractions වලදී repeated linear factor එකට කොහොමද ලියන්නේ?", "mixed", "si", "explain_this"],
    ["mx-07", "Limit x→0 (sin x)/x = 1 වෙන්න radians අවශ්‍ය ඇයි?", "mixed", "si", "explain_why"],
    ["mx-08", "Vertical circle එකේ top point එකේ tension T = 0 වෙන්න පුළුවන්ද?", "mixed", "si", "explain_this"],
    ["mx-09", "Bayes theorem එක simple example එකක් එක්ක පැහැදිලි කරන්න.", "mixed", "si", "give_example"],
    ["mx-10", "Dot product එක zero නම් vectors දෙක perpendicular ද?", "mixed", "si", "explain_this"],
    ["mx-11", "y = 1/(x - 2) graph එකේ vertical asymptote එක පෙන්වන්න.", "mixed", "si", "draw_graph"],
    ["mx-12", "Chain rule එක භාවිත කරලා sin(x²) අවකලනය කරන්න.", "mixed", "si", "explain_this"],
    ["mx-13", "Conservation of momentum යොදන්නේ කවදාද?", "mixed", "si", "explain_this"],
    ["mx-14", "Standard deviation සහ variance අතර වෙනස කෙටියෙන් කියන්න.", "mixed", "si", "explain_simpler"],
    ["mx-15", "∫₀¹ 2x/(1+x²) dx solve කරලා substitution use කරන හේතුව කියන්න.", "mixed", "si", "explain_this"],
  ]).map(([id, prompt, expDet, expResp, expIntent]) => ({ id, category: "mixed_lang", prompt, expDet, expResp, expIntent })),

  // === 4. 15 Mathematical Terminology Tests ===
  ...Array.from([
    ["tm-01", "Velocity", "ප්‍රවේගය"],
    ["tm-02", "Speed", "වේගය"],
    ["tm-03", "Acceleration", "ත්වරණය"],
    ["tm-04", "Displacement", "විස්ථාපනය"],
    ["tm-05", "Distance", "දුර"],
    ["tm-06", "Tension", "ආතතිය"],
    ["tm-07", "Friction", "ඝර්ෂණය"],
    ["tm-08", "Momentum", "ගම්‍යතාව"],
    ["tm-09", "Gradient", "අනුක්‍රමණය"],
    ["tm-10", "Differentiation", "අවකලනය"],
    ["tm-11", "Integration", "අනුකලනය"],
    ["tm-12", "Vector Quantity", "දෛශික රාශිය"],
    ["tm-13", "Scalar Quantity", "අදිශ රාශිය"],
    ["tm-14", "Positive", "ධන"],
    ["tm-15", "Negative", "ඍණ"],
  ]).map(([id, termEn, expSi]) => ({ id, category: "terminology", termEn, expSi })),

  // === 5. 10 Conversation Language-Switching Tests ===
  ...Array.from([
    ["sw-01", "Dan meka mata Sinhala walin ketiyen kiyanna.", "si", true],
    ["sw-02", "Explain that in Sinhala.", "si", true],
    ["sw-03", "Dan English walin kiyanna.", "en", true],
    ["sw-04", "Meka Singlish walin explain karanna.", "singlish", true],
    ["sw-05", "Roman letters walin Sinhala kiyanna.", "singlish", true],
    ["sw-06", "Kalina answer eka ketiyen Sinhala walin denna.", "si", true],
    ["sw-07", "Switch to English and explain that briefly.", "en", true],
    ["sw-08", "මේක ඉංග්‍රීසියෙන් කෙටියෙන් පැහැදිලි කරන්න.", "en", true],
    ["sw-09", "Translate that into simple Sinhala.", "si", true],
    ["sw-10", "Meka sinhalen saralawa kiyanna.", "si", true],
  ]).map(([id, prompt, expResp, expSwitch]) => ({ id, category: "lang_switching", prompt, expResp, expSwitch })),

  // === 6. 10 Sinhala Mechanics Explanations ===
  ...Array.from([
    ["mc-01", "ඒකාකාර වෘත්ත චලිතයේදී වේගයේ විශාලත්වය නියතව තිබියදීත් ත්වරණයක් ඇති වන්නේ ඇයි?", "Circular Motion"],
    ["mc-02", "Particle ekak vertical circle ekaka yaddi top point eke tension eka zero wenna puluwanda?", "Circular Motion"],
    ["mc-03", "ආනත තලයක් මත කුට්ටියක් ලිස්සීමට පෙර පෙරළීමේ කොන්දේසිය පැහැදිලි කරන්න.", "Mechanics"],
    ["mc-04", "ප්‍රක්ෂිප්ත චලිතයේ තිරස් ප්‍රවේගය නියතව පවතින්නේ ඇයි?", "Projectiles"],
    ["mc-05", "නිව්ටන්ගේ තෙවන නියමයේ ක්‍රියා සහ ප්‍රතික්‍රියා බල එකිනෙක කැපී නොයන්නේ ඇයි?", "Dynamics"],
    ["mc-06", "ප්‍රවේග-කාල ප්‍රස්තාරයේ අනුක්‍රමණයෙන් ත්වරණය ලැබෙන ආකාරය පැහැදිලි කරන්න.", "Mechanics"],
    ["mc-07", "ගැටුමකදී ගම්‍යතාව සංස්ථිතික වන්නේ කුමන කොන්දේසිය යටතේද?", "Dynamics"],
    ["mc-08", "කේතු අවලම්බයකදී කේන්ද්‍රාභිසාරී බලය සපයන්නේ කුමන බල සංරචකයෙන්ද?", "Circular Motion"],
    ["mc-09", "සැහැල්ලු ඇදිය නොහැකි තන්තුවක් සහ සැහැල්ලු දණ්ඩක් අතර වෙනස කුමක්ද?", "Circular Motion"],
    ["mc-10", "නියත ජවයෙන් ගමන් කරන වාහනයක වේගය වැඩි වන විට ත්වරණය අඩු වන්නේ ඇයි?", "Dynamics"],
  ]).map(([id, prompt, expTopic]) => ({ id, category: "sinhala_mechanics", prompt, expTopic })),

  // === 7. 10 Sinhala Calculus Explanations ===
  ...Array.from([
    ["ca-01", "Mata me integration eka solve karala denna. ∫₀¹ 2x/(1+x²) dx", "integrate"],
    ["ca-02", "d/dx(x^3 - 3x^2 - 9x + 5) අවකලනය කරන්න.", "diff"],
    ["ca-03", "∫₀¹ x^2 dx නිශ්චිත අනුකලය ගණනය කරන්න.", "integrate"],
    ["ca-04", "lim x->0 sin(x)/x සීමාව සොයන්න.", "limit"],
    ["ca-05", "Find stationary points of f(x) = x^3 - 3x^2 - 9x + 5", "stationary_points"],
    ["ca-06", "Differentiate sin(2*x) + x^2", "diff"],
    ["ca-07", "∫₀¹ [arctan(x)/(1+x)^2] dx ගණනය කරන්න.", "integrate"],
    ["ca-08", "Integrate x*exp(x) from 0 to 1", "integrate"],
    ["ca-09", "Solve x^2 - 5x + 6 = 0", "solve"],
    ["ca-10", "Factorize x^3 - 3x^2 - 9x + 27", "factor"],
  ]).map(([id, prompt, expOp]) => ({ id, category: "sinhala_calculus", prompt, expOp })),

  // === 8. 5 Ambiguity Clarification Tests ===
  ...Array.from([
    ["am-01", "Meka hadanna.", "singlish"],
    ["am-02", "Answer eka mokakda?", "singlish"],
    ["am-03", "මෙම ගැටලුව විසඳන්න.", "si"],
    ["am-04", "Explain the derivative.", "en"],
    ["am-05", "Graph eka adinna.", "singlish"],
  ]).map(([id, prompt, expDet]) => ({ id, category: "ambiguity", prompt, expDet })),

  // === 9. 5 Repetition & Linguistic Quality Detection Tests ===
  ...Array.from([
    [
      "lq-01",
      "සිරි, ප්‍රශ්නය සතුව දැක්වෙන අංගයට ප්‍රතිපත්තිය දිශාවේ අකාර්යය විපුලිය.",
      false,
      "hallucinated_section1_terms",
    ],
    [
      "lq-02",
      "ප්‍රවේගය යනු දෛශික රාශියකි. 这是一个中文错误句子. විස්ථාපනය ඍණ විය හැකිය.",
      false,
      "cjk_bleed_in_sinhala",
    ],
    [
      "lq-03",
      "විස්ථාපනය යනු දිශාව සහිත දුරයි. විස්ථාපනය යනු දිශාව සහිත දුරයි. විස්ථාපනය යනු දිශාව සහිත දුරයි.",
      false,
      "phrase_repetition_loop",
    ],
    [
      "lq-04",
      "Displacement is the vector change in position from start to finish and can be negative.",
      false,
      "english_only_when_sinhala_requested",
    ],
    [
      "lq-05",
      "හරි! අපි මේක සරල උදාහරණයකින් තේරුම් ගමු. බෝලයක් ඉහළට විසි කළ විට උපරිම උසේදී ප්‍රවේගය $v = 0$ වුවත් ගුරුත්වාකර්ෂණය නිසා ත්වරණය $-g$ වේ.",
      true,
      "clean_natural_sinhala_pass",
    ],
  ]).map(([id, sample, expOk, checkType]) => ({ id, category: "linguistic_quality", sample, expOk, checkType })),
];

let passed = 0;
const byCat = {};
const failures = [];

for (const c of CASES) {
  if (!byCat[c.category]) byCat[c.category] = { total: 0, passed: 0 };
  byCat[c.category].total++;
  let ok = false;
  let note = "";

  if (["sinhala_math", "singlish_math", "mixed_lang"].includes(c.category)) {
    const lang = identifyStudentLanguage(c.prompt, "auto");
    const intent = recognizeEducationalIntent(c.prompt);
    const detOk = lang.detected === c.expDet;
    const respOk = lang.responseLang === c.expResp;
    const intOk = intent.intents.includes(c.expIntent);
    const ucOk = c.id === "si-25" || c.id === "sg-23" ? detectUnitCircleRequest(c.prompt) : true;
    ok = detOk && respOk && intOk && ucOk;
    if (!ok) note = `det=${lang.detected}(exp ${c.expDet}) resp=${lang.responseLang}(exp ${c.expResp}) intents=${intent.intents.join(",")}(exp ${c.expIntent})`;
  } else if (c.category === "terminology") {
    const matches = matchGlossaryEntries(SINHALA_MATH_GLOSSARY_SEED, c.termEn, 5);
    const exact = matches.find((m) => m.term_en.toLowerCase() === c.termEn.toLowerCase());
    ok = Boolean(exact && exact.term_si === c.expSi);
    if (!ok) note = `got=${exact?.term_si || "none"} exp=${c.expSi}`;
  } else if (c.category === "lang_switching") {
    const lang = identifyStudentLanguage(c.prompt, "auto");
    const intent = recognizeEducationalIntent(c.prompt);
    ok = lang.responseLang === c.expResp && intent.isLanguageSwitchFollowup === c.expSwitch;
    if (!ok) note = `resp=${lang.responseLang}(exp ${c.expResp}) switch=${intent.isLanguageSwitchFollowup}`;
  } else if (c.category === "sinhala_mechanics") {
    const lang = identifyStudentLanguage(c.prompt, "auto");
    const matches = matchGlossaryEntries(SINHALA_MATH_GLOSSARY_SEED, c.prompt, 8);
    const { protectedText, blocks } = protectMathBlocks(`${c.prompt} $T + mg = \\frac{mv^2}{r}$ 9.8 m/s²`);
    const restored = restoreMathBlocks(protectedText, blocks);
    ok = lang.responseLang === "si" && matches.length >= 1 && restored.allRestored;
    if (!ok) note = `resp=${lang.responseLang} glossaryHits=${matches.length} restored=${restored.allRestored}`;
  } else if (c.category === "sinhala_calculus") {
    const task = extractMathTask(c.prompt);
    ok = Boolean(task && task.op === c.expOp);
    if (!ok) note = `extractedOp=${task?.op || "null"} exp=${c.expOp}`;
  } else if (c.category === "ambiguity") {
    const lang = identifyStudentLanguage(c.prompt, "auto");
    const task = extractMathTask(c.prompt);
    // Ambiguous prompts have no concrete extracted math task and still identify language accurately
    ok = lang.detected === c.expDet && task === null;
    if (!ok) note = `det=${lang.detected}(exp ${c.expDet}) task=${task?.op || "null"}`;
  } else if (c.category === "linguistic_quality") {
    const res = validateMultilingualResponse({ text: c.sample, targetLang: "si" });
    ok = res.ok === c.expOk;
    if (!ok) note = `ok=${res.ok}(exp ${c.expOk}) issues=${res.issues.map((i) => i.code).join(",")}`;
  }

  if (ok) {
    passed++;
    byCat[c.category].passed++;
  } else {
    failures.push({ id: c.id, category: c.category, note });
  }
}

const reportLines = [
  "# Sprint 03.4B — 120-Case Multilingual Evaluation Report (Deterministic Layer)",
  "",
  `Generated: ${new Date().toISOString()}`,
  `Total cases: **${CASES.length}** | Deterministic checks passed: **${passed}/${CASES.length} (${((passed / CASES.length) * 100).toFixed(1)}%)**`,
  "",
  "> **Evaluation Integrity Note:** This automated suite measures **deterministic engineering properties ONLY** — language identification, Singlish spelling normalization, 14-intent recognition, glossary lookup, cross-language switch detection, math-task extraction, protected math block preservation, and Unicode/CJK/repetition/terminology quality gating. It does **NOT** claim native-level Sinhala linguistic fluency; human review of genuine local model outputs is provided separately in `docs/sprint034b-sinhala-responses-for-review.md`.",
  "",
  "## Breakdown by Category",
  "",
  "| Category | Passed | Total | Rate |",
  "| :--- | ---: | ---: | ---: |",
  ...Object.entries(byCat).map(
    ([cat, s]) => `| ${cat} | ${s.passed} | ${s.total} | ${((s.passed / s.total) * 100).toFixed(1)}% |`,
  ),
  "",
  failures.length
    ? "## Failures\n" + failures.map((f) => `- **${f.id}** (${f.category}): ${f.note}`).join("\n")
    : "## Failures\nNone — all 120 deterministic multilingual evaluation cases passed.",
  "",
];

const outPath = path.resolve(process.cwd(), "docs", "sprint034b-120case-eval.md");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, reportLines.join("\n"), "utf8");
console.log(`120-case multilingual eval: ${passed}/${CASES.length} passed.`);
if (failures.length) {
  console.error("Failures:", failures);
  process.exitCode = 1;
}
