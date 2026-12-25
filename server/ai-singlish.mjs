// Sprint 03.4B — Advanced Sri Lankan Singlish Interpretation, Language Identification
// & 14-Intent Educational Request Recognizer.
// Preserves mathematical expressions verbatim while normalizing natural Sinhala-in-Latin spelling variants.

// High-precision Sri Lankan Singlish vocabulary (excludes ambiguous common English words like "me", "use", "be", "no")
export const SINGLISH_CORE_WORDS = new Set([
  "mata", "mage", "meka", "meke", "mekata", "meken", "eka", "eke", "ekak", "ekaka", "ekakin", "ekai", "ekath",
  "deka", "dekama", "thuna", "kohomada", "kohomda", "kohomadha", "khomada",
  "karanna", "karanne", "karala", "karaganna", "karamuda", "karoth",
  "ganne", "ganna", "gaththa", "gaththama", "gannawada",
  "hadanne", "hadanna", "hadena", "haduna",
  "kiyanna", "kiyannako", "kiyala", "kiyadenna", "kiyanne", "kiwwa",
  "denna", "dennako", "danna", "dammoth", "daanna",
  "puluwanda", "puluwandha", "puluwan", "barida", "baha", "bahe", "bane", "baha",
  "naha", "nahe", "nathuwa", "nathiwama", "nathi",
  "walin", "wala", "walata", "waling", "sinhalen", "sinhala", "singlish",
  "saralawa", "saralawama", "ketiyen", "ketiyenma", "mulinma",
  "therenne", "therenney", "therennee", "therennne", "theren", "therune", "therum", "terenne", "terum",
  "tika", "tikak", "ithuru", "ithiri",
  "ayi", "mokakda", "mokadda", "monawada", "monada",
  "wenne", "wena", "wenawada", "wela", "welawaka", "unama", "wunama", "wunoth", "wenasa",
  "gataluwa", "prashnaya", "prashnayak", "prashneta", "ganata", "gana",
  "uththare", "uththara", "pilithura", "anthima", "anthime", "witharak", "vitharak",
  "kalina", "kalin", "aye", "ayeth", "thawa", "deyak", "ethakota", "ekata", "yatin", "thiyena", "thiyenawa",
  "methanadi", "methana", "enne", "enawane", "enawa", "yam", "yaddi", "yanakota",
  "widihakin", "widiyakin", "widiya", "widiha", "kramayakin", "kramaya", "wena", "pahadili", "pahadiliwa",
  "api", "oya", "oyata", "machan", "ane", "podi", "harida", "haridha", "waradida", "varadida", "waradi",
  "balanna", "pennanna", "penwanna", "adinna", "andina", "liyanna", "hithanne", "dan", "ekka",
  "udaharanayak", "udaharana", "balayak", "issarahata", "thallu", "wisi", "wenawane", "gahuwama", "niyama",
  "katapadam", "epa", "kochchara", "hadaganna", "mulin", "karapu", "hithenne", "ekapara", "ekaparatama", "karama", "yanne", "apita", "yanakota", "apiwa",
  // Romanized math/physics terms
  "anukalanaya", "anukalana", "anukalaya", "awakanaya", "avakalana", "awakalanaya", "avakalanaya",
  "prastharaya", "prastaraya", "balaya", "garshanaya", "prawegaya", "thwaranaya", "wisthapanaya",
  "sambhawithawa", "samathulithathawa", "sameekaranaya", "samikaranaya", "suthraya", "kotas", "anshika",
  "bhaga", "anatha", "thalaya", "lamba", "prathikriyawa", "prakshipta", "wruththa", "athathiya",
  "gamyathawa", "shakthiya", "karyaya", "jawaya", "dura", "wegaya", "konaya", "araya", "shrithaya",
]);

// Words that are distinctly Sri Lankan Singlish even as a single hit (not valid English words)
const STRONG_SINGLE_SINGLISH_RE =
  /\b(?:kohomada|kohomda|mokakda|mokadda|therenne+|therenney|terenne|pahadili|karanna|karanne|kiyanna|kiyadenna|puluwanda|waradida|varadida|harida|pennanna|adinna|kalina|anthima|witharak|methanadi|ethakota|thiyenawa|wenawada|unama|widihakin|kramayakin|ketiyen|saralawa|sinhalen|nathuwa|mulinma|yaddi|prashnayak|avakalanaya|awakalanaya|anukalanaya|wisthapanaya|prawegaya|thwaranaya|garshanaya|athathiya|balayak|issarahata|thallu|wenawane|gahuwama|katapadam|hadaganna|kochchara|hithenne|ekapara|yanakota)\b/i;

// Normalize natural Sri Lankan Singlish spelling variations (without corrupting LaTeX or math expressions)
export function normalizeSinglishSpelling(raw) {
  let s = String(raw || "");
  if (!s) return "";

  const rules = [
    // "therenne / therenney / therennee / theren na / therenne ne / terenne na" -> "therenne na"
    [/\b(?:th|t)er(?:e|u)?nn?e*y?\s+(?:na+|ne+|naha|nahe|baha|ba)\b/gi, "therenne na"],
    [/\b(?:th|t)erenn(?:ey|ee+|ne)\b/gi, "therenne"],
    [/\b(?:th|t)erum\s+karala\s+denna\b/gi, "therum karala denna"],
    [/\bmokadda\b|\bmokak\s+da\b/gi, "mokakda"],
    [/\bkohomda\b|\bkohomadha\b|\bkhomada\b/gi, "kohomada"],
    [/\bvaradida\b|\bwaradidha\b/gi, "waradida"],
    [/\bharidha\b/gi, "harida"],
    [/\bpuluwandha\b|\bpuluwanda\b/gi, "puluwanda"],
    [/\bvitharak\b|\bwitharak\b/gi, "witharak"],
    [/\bwidiyakin\b|\bwidihakin\b/gi, "widihakin"],
    [/\bkramayakin\b|\bkramayekin\b/gi, "kramayakin"],
    [/\bnathiwama\b|\bnathuwa\b|\bnathuwama\b/gi, "nathuwa"],
    [/\bkiyannako\b|\bkiyadenna\b/gi, "kiyanna"],
    [/\bpenwanna\b|\bpennanna\b/gi, "pennanna"],
    [/\bketiyenma\b|\bketiyen\b/gi, "ketiyen"],
    [/\bsaralawama\b|\bsaralawa\b/gi, "saralawa"],
    [/\bavakalana(?:ya)?\b|\bawakalana(?:ya)?\b|\bawakanaya\b/gi, "avakalanaya"],
    [/\banukalana(?:ya)?\b|\banukalaya\b/gi, "anukalanaya"],
    [/\bkalin\s+step\b|\bkalina\s+step\b/gi, "kalina step"],
    [/\bmulin\s+karapu\s+gana\b/gi, "mulin karapu gana"],
    [/\baye\s+kiyanna\b|\bayeth\s+kiyanna\b/gi, "aye kiyanna"],
    [/\bwunama\b|\bunama\b/gi, "unama"],
    [/\bsinhalen\b|\bsinhala\s+walin\b/gi, "sinhala walin"],
    [/\bsinglish\s+walin\b|\broman\s+letters\s+walin\s+sinhala\b/gi, "singlish walin"],
  ];

  for (const [re, rep] of rules) {
    s = s.replace(re, rep);
  }
  return s;
}

// Detect explicit language switch / output language request in English, Sinhala, or Singlish
export function detectExplicitLanguageRequest(rawText) {
  const text = String(rawText || "");
  const norm = normalizeSinglishSpelling(text);

  // Singlish explicit request MUST be checked before Sinhala because "roman letters walin sinhala" contains "sinhala"!
  if (
    /\b(?:in\s+singlish|singlish\s+walin|singlish\s+language|roman\s+letters\s+walin|english\s+letters\s+walin\s+sinhala)\b|සිංග්ලිෂ්\s*වලින්/i.test(
      norm,
    )
  ) {
    return "singlish";
  }

  // English explicit request
  if (
    /\b(?:in\s+english|english\s+walin|translate\s+(?:this|that|it)?\s*(?:to|into)\s+english|switch\s+to\s+english)\b|ඉංග්‍රීසියෙන්|ඉංග්‍රීසි\s*වලින්/i.test(
      norm,
    )
  ) {
    return "en";
  }

  // Sinhala explicit request
  if (
    /\b(?:in\s+(?:natural\s+|simple\s+)?sinhala|sinhala\s+walin|translate\s+(?:this|that|it)?\s*(?:to|into)\s+(?:natural\s+|simple\s+)?sinhala|switch\s+to\s+sinhala)\b|සිංහලෙන්|සිංහල\s*වලින්|සරල\s*සිංහලෙන්/i.test(
      norm,
    )
  ) {
    return "si";
  }

  return null;
}

// High-precision Language Identification (English, Sinhala, Singlish, Mixed)
// Default Auto behavior (Sprint 03.4B Section 8):
//   English question  -> English ("en")
//   Sinhala question  -> Sinhala ("si")
//   Singlish question -> Natural Sinhala ("si") unless student explicitly requests Singlish/English!
export function identifyStudentLanguage(prompt, preferred = "auto", extraSinglishPhrases = []) {
  const raw = String(prompt || "");
  const norm = normalizeSinglishSpelling(raw);
  const pref = String(preferred || "auto").toLowerCase();

  const sinhalaChars = (raw.match(/[\u0D80-\u0DFF]/g) || []).length;
  const hasSinhala = sinhalaChars >= 2;

  // Strip LaTeX commands & math expressions before counting English/Singlish prose tokens
  const proseOnly = norm
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$\n]+\$/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ");

  const latinWords = proseOnly.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let singlishHits = 0;
  for (const w of latinWords) {
    if (SINGLISH_CORE_WORDS.has(w)) singlishHits++;
  }
  // Check custom admin-added Singlish phrases if supplied
  let customPhraseHit = false;
  if (Array.isArray(extraSinglishPhrases) && extraSinglishPhrases.length > 0) {
    const lp = proseOnly.toLowerCase();
    for (const ph of extraSinglishPhrases) {
      const phraseStr = String(ph?.phrase || ph || "").toLowerCase().trim();
      if (phraseStr.length >= 4 && lp.includes(phraseStr)) {
        customPhraseHit = true;
        break;
      }
    }
  }

  const strongSinglishHit = STRONG_SINGLE_SINGLISH_RE.test(proseOnly);
  const explicitRequest = detectExplicitLanguageRequest(raw);

  // Distinguish Singlish vs pure English carefully
  // Guard: short English math phrases like "ai" shouldn't trigger Singlish unless paired with another Singlish word
  const nonMathLatin = latinWords.filter(
    (w) => !["sin", "cos", "tan", "ln", "log", "dx", "dt", "dy", "fx", "gx", "pi", "sqrt"].includes(w),
  );

  let detected = "en";
  if (hasSinhala && nonMathLatin.length >= 3) {
    detected = "mixed";
  } else if (hasSinhala) {
    detected = "si";
  } else if (singlishHits >= 2 || strongSinglishHit || customPhraseHit) {
    detected = "singlish";
  }

  // Resolve target response language
  let responseLang = pref;
  if (pref === "auto" || !["en", "si", "singlish", "both"].includes(pref)) {
    if (explicitRequest) {
      responseLang = explicitRequest;
    } else if (detected === "si" || detected === "mixed" || detected === "singlish") {
      // Sprint 03.4B Section 8: Singlish defaults to natural Sinhala Unicode explanation!
      responseLang = "si";
    } else {
      responseLang = "en";
    }
  } else if (explicitRequest) {
    // Respect explicit in-message language switch request even if a selector was previously chosen
    responseLang = explicitRequest;
  }

  return {
    detected,
    responseLang,
    explicitRequest,
    hasSinhala,
    sinhalaChars,
    singlishHits,
    strongSinglishHit,
    normalizedPrompt: norm,
  };
}

// Recognize all 14 educational request intents + style modifiers across English, Sinhala, and Singlish
export function recognizeEducationalIntent(prompt, dbSinglishPhrases = []) {
  const raw = String(prompt || "").trim();
  const norm = normalizeSinglishSpelling(raw);
  const lower = norm.toLowerCase();
  const explicitLang = detectExplicitLanguageRequest(raw);

  const intents = [];
  const add = (name) => {
    if (!intents.includes(name)) intents.push(name);
  };

  // Check custom DB Singlish phrases first
  if (Array.isArray(dbSinglishPhrases)) {
    for (const p of dbSinglishPhrases) {
      if (p?.active === false) continue;
      const phrase = String(p?.phrase || "").toLowerCase().trim();
      if (phrase.length >= 4 && lower.includes(phrase) && p?.intent_hint) {
        add(String(p.intent_hint));
      }
    }
  }

  // 1. Continue
  if (
    /^(?:continue|go on|finish|carry on|keep going|ithuru tika|ithiri tika|digatama|ඉතුරු ටික|ඉතිරි ටික|දිගටම)/i.test(
      lower,
    )
  ) {
    add("continue");
  }

  // 2. Translate / Switch to Sinhala
  if (explicitLang === "si" && /\b(?:dan|meka|that|this|kalin|kalina|answer|explain|kiyanna|denna|translate)\b|පරිවර්තනය|සිංහලෙන්/i.test(lower)) {
    add("translate_sinhala");
  }

  // 3. Previous step
  if (/\b(?:kalina step|previous step|last step|earlier step|that step)\b|කලින් පියවර|පෙර පියවර/i.test(lower)) {
    add("previous_step");
  }

  // 4. Explain again / did not understand
  if (/\b(?:therenne na|aye kiyanna|explain again|didn'?t understand|don'?t understand|confused)\b|තේරෙන්නේ නැ|නැවත කියන්න|ආයෙත් කියන්න/i.test(lower)) {
    add("explain_again");
  }

  // 5. Explain more simply / concisely
  if (/\b(?:saralawa|ketiyen|simpler|more simply|short explanation|concise|briefly)\b|සරලව|කෙටියෙන්/i.test(lower)) {
    add("explain_simpler");
  }

  // 6. Another method
  if (/\b(?:wena widihakin|wena kramayakin|another method|alternative method|different way|substitution ekak dammoth)\b|වෙනත් ක්‍රමයකින්/i.test(lower)) {
    add("another_method");
  }

  // 7. Final answer only
  if (/\b(?:anthima answer eka witharak|final answer only|only the final answer|just the answer|just give me the number)\b|අවසාන පිළිතුර පමණක්/i.test(lower)) {
    add("final_answer_only");
  }

  // 8. Check working / am I correct / misconception verification
  if (
    /\b(?:waradida|harida|am i correct|am i right|is this right|is my answer|check my working|check my answer)\b|මම හරිද|වැරදිද|හරිද|පරීක්ෂා කරන්න/i.test(
      lower,
    )
  ) {
    add("check_working");
  }

  // 9. Give a hint
  if (/\b(?:hint ekak|give (?:me )?a hint|just a hint|hint only)\b|ඉඟියක්/i.test(lower)) {
    add("give_hint");
  }

  // 10. Draw graph / diagram / unit circle
  if (
    /\b(?:graph\s+ek[ae]|draw|plot|sketch|unit\s+circle|diagram|pennanna|adinna)\b|ප්‍රස්තාරය|රූප සටහන|ඒකක වෘත්තය|පෙන්වන්න/i.test(
      lower,
    )
  ) {
    add("draw_graph");
  }

  // 11. Give example
  if (/\b(?:example|examples|real life|udaharanayak|udaharana)\b|උදාහරණ/i.test(lower)) {
    add("give_example");
  }

  // 12. Explain concept (especially without formulas)
  if (
    /\b(?:formula nathuwa|concept only|kiyala kiyanne mokakda|kiyanna mokakda|what is|wenasa)\b|සූත්‍ර නැතිව|කියන්නේ මොකක්ද|යනු කුමක්ද|ස්වභාවය කුමක්ද|වෙනස/i.test(
      lower,
    )
  ) {
    add("explain_concept");
  }

  // 13. Explain why / derivation intuition
  if (
    /\b(?:why|ai\b|ayi\b|wenne ai|mulinma hadena widiya|kohomada hadenne|wenne kohomada|use karanne)\b|ඇයි|කොහොමද හැදෙන්නේ/i.test(
      lower,
    )
  ) {
    add("explain_why");
  }

  // 14. Explain this (general explanation request)
  if (
    /\b(?:therum karala denna|pahadili karanna|pahadili karala denna|explain|mokakda karanna one|kiyala denna|kiyanna)\b|පැහැදිලි කරන්න|තේරුම් කර/i.test(
      lower,
    )
  ) {
    add("explain_this");
  }

  if (intents.length === 0) {
    add("explain_this");
  }
  const primaryIntent = intents[0];

  // Style & depth flags requested by the student
  const styleFlags = {
    concise: /\b(?:ketiyen|short|concise|briefly|witharak)\b|කෙටියෙන්|පමණක්/i.test(lower),
    detailed: /\b(?:detailed|every step|step by step|piyawaren piyawara)\b|පියවරෙන් පියවර|සවිස්තරාත්මක/i.test(lower),
    noFormula: /\b(?:formula nathuwa|without formulas?|no formulas?|concept only)\b|සූත්‍ර නැතිව/i.test(lower),
    wantRealLifeExample: /\b(?:real life|simple.*example|udaharanayak|udaharana)\b|උදාහරණ/i.test(lower),
    examStyle: /\b(?:exam style|marking scheme|wibhaga)\b|විභාග ක්‍රමය/i.test(lower),
    simpleSinhala: /\b(?:saralawa|simple sinhala)\b|සරල සිංහල|සරලව/i.test(lower),
    wantAssumptions: /\b(?:assumptions?|upakalpana)\b|උපකල්පන/i.test(lower),
  };

  // Detect whether this turn is purely a language switch / re-explanation of the previous turn (no new math expression!)
  const hasNewMathExpr = /[=<>∫√^²³⁴]|\\int|\\frac|\d+\s*[xyt]/.test(raw);
  const isLanguageSwitchFollowup =
    !hasNewMathExpr &&
    Boolean(explicitLang) &&
    raw.split(/\s+/).filter(Boolean).length <= 18 &&
    /\b(?:dan|meka|that|this|kalin|kalina|mulin|karapu|gana|answer|explain|kiyanna|denna|ketiyen|translate|previous)\b|මේක|කලින්|පිළිතුර/i.test(
      lower,
    );

  // Detect common Sinhala / Singlish conceptual misconceptions so the tutor never agrees falsely
  const misconception = detectBilingualMisconception(raw, norm);

  return {
    primaryIntent,
    intents,
    styleFlags,
    explicitLang,
    isLanguageSwitchFollowup,
    misconception,
  };
}

// Detect common physics/math misconceptions phrased in Sinhala or Singlish (anti-sycophancy guard)
export function detectBilingualMisconception(rawText, normalizedText = "") {
  const raw = String(rawText || "");
  const norm = String(normalizedText || normalizeSinglishSpelling(raw)).toLowerCase();

  // Misconception 1: "Distance and displacement are the same quantity. Am I right?" (Sinhala / Singlish / English)
  if (
    (/(?:දුර|distance).*(?:විස්ථාපනය|displacement).*(?:එකම|සමාන|same)/i.test(raw) ||
      /(?:විස්ථාපනය|displacement).*(?:දුර|distance).*(?:එකම|සමාන|same)/i.test(raw)) &&
    /(?:හරිද|right|correct|waradida|true|මම හිතන්නේ|i think)/i.test(`${raw} ${norm}`)
  ) {
    return {
      id: "distance_vs_displacement",
      verdict: "FALSE",
      fact_en:
        "Distance (දුර) and displacement (විස්ථාපනය) are NOT the same quantity. Distance is a scalar quantity (total path length, always ≥ 0), whereas displacement is a vector quantity (shortest directed change in position from start to finish, which can be positive, negative, or zero).",
      fact_si:
        "දුර (distance) සහ විස්ථාපනය (displacement) එකම රාශියක් නොවේ. දුර යනු විශාලත්වය පමණක් ඇති අදිශ රාශියකි (සෑම විටම ≥ 0). විස්ථාපනය යනු ආරම්භක ලක්ෂ්‍යයේ සිට අවසාන ලක්ෂ්‍යයට දිශාව සහිත පිහිටුම් වෙනස දක්වන දෛශික රාශියකි.",
    };
  }

  // Misconception 2: "When velocity is zero, is acceleration also zero?"
  if (
    /(?:velocity|ප්‍රවේගය).*(?:zero|0|ශූන්‍ය).*(?:acceleration|ත්වරණය).*(?:zero|0|ශූන්‍ය)/i.test(`${raw} ${norm}`)
  ) {
    return {
      id: "zero_velocity_implies_zero_acceleration",
      verdict: "NOT_NECESSARILY_TRUE",
      fact_en:
        "NO — instantaneous velocity being zero does NOT imply acceleration is zero. Example: a ball thrown vertically upward has v = 0 at its highest point, yet gravity still acts downward so its acceleration is a = -g ≠ 0.",
      fact_si:
        "නැහැ — යම් මොහොතක ප්‍රවේගය ශූන්‍ය වූ පමණින් ත්වරණයත් ශූන්‍ය විය යුතු නැහැ. උදාහරණය: සිරස්ව ඉහළට විසි කළ බෝලය උපරිම උසට ගිය මොහොතේ v = 0 වුවත්, ගුරුත්වාකර්ෂණය නිසා එහි ත්වරණය තවමත් a = -g වේ.",
    };
  }

  return null;
}
