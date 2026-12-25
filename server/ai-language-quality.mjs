// Sprint 03.4B — Protected Mathematical Block Engine & Automatic Local Multilingual Quality Control.
// Uses Unicode-aware checks to detect unrelated scripts (CJK/Chinese/Cyrillic/Arabic),
// broken Sinhala combining marks, excessive repetition, known hallucinated Sinhala math terms,
// missing equations, altered numerical values, and English-only leaks when Sinhala is requested.
// HONESTY RULE: Automated checks catch structural/script/terminology defects ONLY — they never claim native Sinhala fluency!

// =========================================================================
// 1. PROTECTED MATHEMATICAL BLOCKS (for Approach B translation or repair)
// =========================================================================
export function protectMathBlocks(text) {
  const src = String(text || "");
  const blocks = [];
  let idx = 0;

  const stash = (match, kind) => {
    const token = `⟦${kind}_${idx++}⟧`;
    blocks.push({ token, kind, original: match });
    return token;
  };

  let protectedText = src;
  // 1a. Display LaTeX $$...$$
  protectedText = protectedText.replace(/\$\$[\s\S]*?\$\$/g, (m) => stash(m, "MATH"));
  // 1b. Inline LaTeX $...$
  protectedText = protectedText.replace(/(?<!\\)\$[^$\n]+?\$/g, (m) => stash(m, "MATH"));
  // 1c. Authorized source citations [Source #12: ...]
  protectedText = protectedText.replace(/\[Source\s*#\d+:[^\]]+\]/gi, (m) => stash(m, "CITE"));
  // 1d. Standalone SI unit expressions with values like "50 m", "9.8 m/s²", "20 m/s", "-g"
  protectedText = protectedText.replace(
    /\b\d+(?:\.\d+)?\s*(?:m\/s\^?2|m\/s²|m\/s|m\s*s\^?-2|m\s*s\^?-1|kg\s*m\/s|rad\/s|km\/h|N|kg|J|W|cm|mm|m|s)\b/g,
    (m) => stash(m, "UNIT"),
  );

  return { protectedText, blocks };
}

export function restoreMathBlocks(text, blocks = []) {
  let out = String(text || "");
  const missingTokens = [];

  for (const b of blocks) {
    if (out.includes(b.token)) {
      out = out.split(b.token).join(b.original);
    } else {
      // Also tolerate models slightly spacing or dropping unicode brackets like [MATH_0] or MATH_0
      const numId = b.token.replace(/[⟦⟧]/g, "");
      const looseRe = new RegExp(`(?:⟦|\\[|\\{)?\\s*${numId}\\s*(?:⟧|\\]|\\})?`, "g");
      if (looseRe.test(out)) {
        out = out.replace(looseRe, b.original);
      } else {
        missingTokens.push(b);
      }
    }
  }

  return {
    text: out,
    allRestored: missingTokens.length === 0,
    missingCount: missingTokens.length,
    missingTokens,
  };
}

// =========================================================================
// 2. KNOWN BAD / HALLUCINATED SINHALA TERMINOLOGY & SCRIPT REGEXES
// =========================================================================
const UNRELATED_SCRIPT_PATTERNS = [
  { name: "chinese_cjk", re: /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/g, label: "Unexpected Chinese/CJK characters" },
  { name: "japanese_kana", re: /[\u3040-\u30FF]/g, label: "Unexpected Japanese Kana characters" },
  { name: "korean_hangul", re: /[\uAC00-\uD7AF]/g, label: "Unexpected Korean Hangul characters" },
  { name: "cyrillic", re: /[\u0400-\u04FF]/g, label: "Unexpected Cyrillic characters" },
  { name: "arabic", re: /[\u0600-\u06FF]/g, label: "Unexpected Arabic characters" },
  { name: "devanagari", re: /[\u0900-\u097F]/g, label: "Unexpected Devanagari characters" },
  { name: "telugu_malayalam_kannada", re: /[\u0C00-\u0D7F]/g, label: "Unexpected South-Indian script characters" },
  { name: "thai", re: /[\u0E00-\u0E7F]/g, label: "Unexpected Thai characters" },
];

// Known broken Sinhala mistranslations documented from Sprint 03.4B Section 1 failures
const BAD_SINHALA_TERM_RULES = [
  {
    code: "wrong_term_prathipaththiya",
    re: /ප්‍රතිපත්තිය/g,
    condition: (txt) => /දිශා|ධන|ඍණ|ප්‍රවේග|විස්ථාපන|වර්ගඵල|චලිත|ධනාත්මක|ත්වරණ/.test(txt),
    fixHint: "Do NOT use 'ප්‍රතිපත්තිය' (which means policy) for positive direction — use 'ධන' (positive) or 'ධන දිශාව' (positive direction).",
  },
  {
    code: "hallucinated_word_wipuliya",
    re: /විපුලිය/g,
    condition: () => true,
    fixHint: "Remove hallucinated non-word 'විපුලිය' and replace with accurate Sinhala mathematical terms (e.g. විරුද්ධ දිශාව / විස්ථාපනය).",
  },
  {
    code: "hallucinated_word_akaryaya",
    re: /අකාර්යය/g,
    condition: () => true,
    fixHint: "Remove hallucinated word 'අකාර්යය' and write natural Sinhala prose.",
  },
  {
    code: "awkward_sir_transliteration",
    re: /^\s*සිරි[,!.\s]/m,
    condition: () => true,
    fixHint: "Do NOT transliterate 'Sir' as 'සිරි,' — address the student warmly as a teacher (e.g. 'හරි, අපි මේක පැහැදිලිව තේරුම් ගමු.').",
  },
  {
    code: "wrong_term_durakathanaya",
    re: /දුරකථන/g,
    condition: (txt) => /විස්ථාපන|ප්‍රවේග|වර්ගඵල|දුර|චලිත/.test(txt),
    fixHint: "Do NOT use 'දුරකථනය' (which means telephone!) — use 'දුර' (distance) or 'විස්ථාපනය' (displacement).",
  },
  {
    code: "hallucinated_word_adharathawa",
    re: /අධරතාව/g,
    condition: () => true,
    fixHint: "Replace 'අධරතාව' with the accurate term 'ත්වරණය' (acceleration).",
  },
  {
    code: "wrong_term_animal_for_force",
    re: /බල්ලෙක්|බළලෙක්|බල්ලා|බළලා/g,
    condition: (txt) => /නිව්ටන්|බලය|අවස්ථිති|බස්|තිරිංග|චලිත|ත්වරණ|ප්‍රවේග/.test(txt),
    fixHint: "CRITICAL: Never mistranslate Singlish 'balayak' (force) as 'බල්ලෙක්' (dog) or 'බළලෙක්' (cat) — use 'බලයක්' (a force)!",
  },
  {
    code: "wrong_term_kandu_for_gradient",
    re: /කඳු(?:ව|වක්|වල)?/g,
    condition: (txt) => /අවකල|වක්‍ර|ස්පර්ශක|ප්‍රස්තාර|අනුක්‍රමණ|x\^2|2x/.test(txt),
    fixHint: "Never translate mathematical 'gradient/slope' as 'කඳු' (mountains) — use 'අනුක්‍රමණය' (gradient).",
  },
  {
    code: "foreign_european_word_leak",
    re: /\b(?:bienvenidos|perfectamente|hola|gracias|por\s+favor|bonjour|merci|danke)\b/gi,
    condition: () => true,
    fixHint: "Remove non-Sinhala/non-English foreign greeting/filler words (e.g. Spanish/French) and write purely in natural Sinhala.",
  },
];

// Extract significant numbers from text (outside simple list indices like "1." or "2.")
function extractKeyNumbers(str) {
  const clean = String(str || "")
    .replace(/^\s*\d+[.)]\s+/gm, " ")
    .replace(/\[Source\s*#\d+[^\]]*\]/gi, " ");
  const nums = clean.match(/-?\d+(?:\.\d+)?/g) || [];
  return [...new Set(nums.filter((n) => n.length <= 10))];
}

// Detect broken Sinhala Unicode sequences:
// - Replacement char U+FFFD
// - Orphaned dependent Sinhala vowel signs (U+0DCA..U+0DDF, U+0DF2..U+0DF3) NOT preceded by a Sinhala consonant (U+0D9A..U+0DC6) or ZWJ (U+200D)
function detectBrokenSinhalaUnicode(text) {
  const issues = [];
  if (text.includes("\uFFFD")) {
    issues.push({ code: "invalid_unicode_replacement", detail: "Contains invalid Unicode replacement character (U+FFFD)." });
  }
  const orphanedMarks = text.match(/(?:^|[\s,.;:!?()[\]{}"'0-9a-zA-Z])[\u0DCA-\u0DDF\u0DF2\u0DF3]/g) || [];
  if (orphanedMarks.length > 0) {
    issues.push({
      code: "broken_sinhala_combining_marks",
      detail: `Found ${orphanedMarks.length} orphaned Sinhala vowel/al-lakuna combining sign(s).`,
    });
  }
  return issues;
}

// =========================================================================
// 3. AUTOMATIC LOCAL MULTILINGUAL RESPONSE VALIDATOR
// =========================================================================
export function validateMultilingualResponse({
  text,
  targetLang = "si",
  sourceMathText = "",
  verifiedMath = null,
  prompt = "",
  sourceMathBlocks = null,
} = {}) {
  const raw = String(text || "").trim();
  const issues = [];
  const affectedParagraphIndices = new Set();

  if (!raw) {
    return {
      ok: false,
      severity: "fail",
      issues: [{ code: "empty_response", severity: "fail", detail: "Generated response is empty." }],
      affectedParagraphIndices: [0],
      metrics: { sinhalaChars: 0, latinProseChars: 0, cjkChars: 0, mathBlocksCount: 0, equationPreserved: false },
    };
  }

  const paragraphs = raw.split(/\n{2,}/);
  const { protectedText, blocks } = protectMathBlocks(raw);
  // Prose only: strip math placeholders, markdown bullets, and punctuation for script ratio calculation
  const proseWithoutMath = protectedText
    .replace(/⟦(?:MATH|CITE|UNIT)_\d+⟧/g, " ")
    .replace(/[`*_#>-]/g, " ");

  const sinhalaChars = (proseWithoutMath.match(/[\u0D80-\u0DFF]/g) || []).length;
  const latinProseChars = (proseWithoutMath.match(/[a-zA-Z]/g) || []).length;
  let cjkChars = 0;

  // 1. Check unrelated scripts (Chinese/CJK, Kana, Hangul, Cyrillic, Arabic, Devanagari)
  for (const pat of UNRELATED_SCRIPT_PATTERNS) {
    const matches = proseWithoutMath.match(pat.re) || [];
    if (matches.length > 0) {
      if (pat.name === "chinese_cjk") cjkChars += matches.length;
      issues.push({
        code: `unrelated_script_${pat.name}`,
        severity: "fail",
        detail: `${pat.label}: "${matches.slice(0, 8).join("")}" (${matches.length} char(s)).`,
      });
      paragraphs.forEach((p, i) => {
        if (pat.re.test(p)) affectedParagraphIndices.add(i);
        pat.re.lastIndex = 0;
      });
    }
  }

  // 2. Check broken Sinhala Unicode & invalid replacement chars
  const unicodeBugs = detectBrokenSinhalaUnicode(proseWithoutMath);
  for (const u of unicodeBugs) {
    issues.push({ ...u, severity: "fail" });
  }

  // 3. Check excessive repetition / repeated meaningless phrases
  const phraseLoopMatch = proseWithoutMath.match(/(.{12,80}?)(?:\s*\1){2,}/s);
  if (phraseLoopMatch) {
    issues.push({
      code: "repeated_phrase_loop",
      severity: "fail",
      detail: `Repeated phrase detected: "${phraseLoopMatch[1].trim().slice(0, 60)}"`,
    });
  }
  const wordRunMatch = proseWithoutMath.match(/(\S{3,})\s+\1\s+\1/u);
  if (wordRunMatch) {
    issues.push({
      code: "repeated_word_stutter",
      severity: "fail",
      detail: `Word repeated 3+ times consecutively: "${wordRunMatch[1]}"`,
    });
  }
  // Check duplicate paragraphs (>= 40 chars)
  const seenParas = new Set();
  paragraphs.forEach((p, idx) => {
    const normP = p.trim().replace(/\s+/g, " ");
    if (normP.length >= 40) {
      if (seenParas.has(normP)) {
        issues.push({ code: "duplicate_paragraph", severity: "minor", detail: `Paragraph ${idx + 1} duplicates an earlier paragraph.` });
        affectedParagraphIndices.add(idx);
      }
      seenParas.add(normP);
    }
  });

  // 4. Target-language compliance checks
  if (targetLang === "si") {
    const totalAlpha = sinhalaChars + latinProseChars;
    if (totalAlpha >= 40 && sinhalaChars < 18) {
      issues.push({
        code: "english_only_when_sinhala_requested",
        severity: "fail",
        detail: `Sinhala requested, but only ${sinhalaChars} Sinhala Unicode characters found vs ${latinProseChars} Latin prose chars.`,
      });
    } else if (totalAlpha >= 100 && sinhalaChars / totalAlpha < 0.35) {
      issues.push({
        code: "excessive_english_in_sinhala",
        severity: "fail",
        detail: `Sinhala prose ratio too low (${Math.round((sinhalaChars / totalAlpha) * 100)}%).`,
      });
    }

    // Known bad/hallucinated Sinhala terminology
    for (const rule of BAD_SINHALA_TERM_RULES) {
      if (rule.re.test(raw) && rule.condition(raw)) {
        issues.push({
          code: rule.code,
          severity: "fail",
          detail: rule.fixHint,
        });
        paragraphs.forEach((p, i) => {
          rule.re.lastIndex = 0;
          if (rule.re.test(p)) affectedParagraphIndices.add(i);
        });
      }
      rule.re.lastIndex = 0;
    }
  } else if (targetLang === "singlish") {
    // Singlish should be primarily Latin script (not pure Sinhala Unicode paragraphs)
    const totalAlpha = sinhalaChars + latinProseChars;
    if (totalAlpha >= 60 && sinhalaChars / totalAlpha > 0.65) {
      issues.push({
        code: "sinhala_script_when_singlish_requested",
        severity: "minor",
        detail: "Singlish (romanized Sinhala) was requested, but response is predominantly Sinhala Unicode script.",
      });
    }
  }

  // 5. Mathematical expression & numerical preservation check
  let equationPreserved = true;
  if (verifiedMath?.ok && verifiedMath?.result_str) {
    const resStr = String(verifiedMath.result_str).trim();
    const skipOps = new Set([
      "false_premise_evaluation",
      "plot_functions",
      "compare_functions",
      "function_modification",
      "stationary_points",
      "analyze_function",
    ]);
    if (!skipOps.has(verifiedMath.op || "")) {
      const expectedNums = extractKeyNumbers(resStr).filter((n) => n !== "0" && n !== "1");
      const missingNums = expectedNums.filter((n) => !raw.includes(n));
      if (expectedNums.length > 0 && missingNums.length === expectedNums.length) {
        equationPreserved = false;
        issues.push({
          code: "missing_verified_result_value",
          severity: "fail",
          detail: `Verified result (${resStr}) numeric values (${missingNums.join(", ")}) missing from explanation.`,
        });
      }
    }
    if (Array.isArray(verifiedMath.stationary_points) && verifiedMath.stationary_points.length > 0 && /stationary|ස්ථාවර/i.test(prompt)) {
      const missingSp = verifiedMath.stationary_points.filter(
        (p) => !raw.includes(String(p.y_str)),
      );
      if (missingSp.length > 0) {
        equationPreserved = false;
        issues.push({
          code: "missing_stationary_coordinates",
          severity: "fail",
          detail: `Missing stationary point y-coordinates: ${missingSp.map((p) => `(${p.x_str}, ${p.y_str})`).join(", ")}`,
        });
      }
    }
  }

  // Check if Approach B source math blocks were preserved
  if (Array.isArray(sourceMathBlocks) && sourceMathBlocks.length > 0) {
    const mathOriginals = sourceMathBlocks.filter((b) => b.kind === "MATH").map((b) => b.original);
    const missingMath = mathOriginals.filter((orig) => !raw.includes(orig));
    if (missingMath.length > Math.floor(mathOriginals.length * 0.35)) {
      equationPreserved = false;
      issues.push({
        code: "lost_protected_equations",
        severity: "fail",
        detail: `${missingMath.length}/${mathOriginals.length} protected mathematical block(s) were altered or dropped.`,
      });
    }
  } else if (sourceMathText) {
    const srcNums = extractKeyNumbers(sourceMathText).filter((n) => n.length >= 2);
    const missingSrc = srcNums.filter((n) => !raw.includes(n));
    if (srcNums.length >= 2 && missingSrc.length > Math.ceil(srcNums.length * 0.5)) {
      equationPreserved = false;
      issues.push({
        code: "altered_numerical_values",
        severity: "minor",
        detail: `Some numerical values from verified English reasoning were altered or omitted (${missingSrc.slice(0, 4).join(", ")}).`,
      });
    }
  }

  // 6. Excessive artificial punctuation / decorative separators
  if (/[!?]{4,}|={5,}|_{5,}/.test(proseWithoutMath)) {
    issues.push({
      code: "excessive_artificial_punctuation",
      severity: "minor",
      detail: "Contains excessive repeated punctuation or decorative separators.",
    });
  }

  const hasFail = issues.some((i) => i.severity === "fail");
  const hasMinor = issues.some((i) => i.severity === "minor");

  return {
    ok: !hasFail,
    severity: hasFail ? "fail" : hasMinor ? "minor" : "pass",
    issues,
    affectedParagraphIndices: [...affectedParagraphIndices],
    metrics: {
      sinhalaChars,
      latinProseChars,
      cjkChars,
      mathBlocksCount: blocks.filter((b) => b.kind === "MATH").length,
      equationPreserved,
      automatedChecksOnly: true,
    },
  };
}

// Build a focused single-pass repair instruction preserving verified math & fixing detected issues
export function buildLanguageRepairPrompt({
  originalPrompt,
  draftResponse,
  issues,
  targetLang,
  verifiedMath,
  glossaryTerms = [],
}) {
  const issueLines = issues.map((i, idx) => `${idx + 1}. [${i.code}] ${i.detail}`).join("\n");
  const glossaryHint =
    glossaryTerms.length > 0
      ? "\nUse these verified Sri Lankan A/L Combined Mathematics terms:\n" +
        glossaryTerms.slice(0, 8).map((g) => `- ${g.term_en} = ${g.term_si}`).join("\n")
      : "";
  const mathLock =
    verifiedMath?.ok && verifiedMath?.result_str
      ? `\nVERIFIED MATHEMATICAL RESULT (DO NOT CHANGE): ${verifiedMath.result_str}`
      : "";

  const langDesc =
    targetLang === "si"
      ? "natural, grammatically sound Sri Lankan Sinhala Unicode (සිංහල) like a patient A/L Combined Mathematics teacher — ZERO Chinese/foreign script, ZERO repeated filler phrases, ZERO invented words"
      : targetLang === "singlish"
        ? "warm, natural Sri Lankan Singlish (romanized Sinhala mixed cleanly with English math terms and exact LaTeX)"
        : "clear, concise academic English";

  return [
    "Rewrite the draft response below to fix EVERY language-quality defect listed while preserving 100% of the mathematical equations, numbers, units, and logic.",
    `Target language & style: ${langDesc}.`,
    `Original student question: ${originalPrompt}`,
    mathLock,
    glossaryHint,
    `\nDetected defects to fix:\n${issueLines}`,
    `\nDraft to repair:\n${draftResponse}`,
    "\nOutput ONLY the clean repaired student-facing explanation (do NOT apologize or mention this repair).",
  ]
    .filter(Boolean)
    .join("\n");
}

// Honest fallback when Sinhala generation/repair fails validation: NEVER return gibberish Sinhala!
export function buildHonestMultilingualFallback({ englishReference = "", verifiedMath = null, targetLang = "si" }) {
  if (targetLang === "si") {
    const mathPart =
      verifiedMath?.ok && verifiedMath?.result_latex
        ? `\n\nතහවුරු කළ ගණිතමය ප්‍රතිඵලය:\n\n$$${verifiedMath.result_latex}$$\n`
        : "";
    const enPart = englishReference
      ? `\n\n**English Explanation (for accuracy while Sinhala phrasing is verified):**\n\n${englishReference}`
      : "";
    return (
      `සමාවන්න — මෙම ප්‍රශ්නය සඳහා පැහැදිලි, දෝෂ රහිත සිංහල පැහැදිලි කිරීමක් සකස් කිරීමේදී භාෂා ගුණාත්මක පරීක්ෂාව අසමත් විය. අවුල් සහගත සිංහල පිළිතුරක් ලබා නොදී, නිවැරදි ගණිතමය විස්තරය පහතින් දක්වා ඇත.${mathPart}${enPart}\n\n` +
      `ඔබට මෙය ඉංග්‍රීසි (English) හෝ Singlish වලින් තවදුරටත් පැහැදිලි කරගැනීමට අවශ්‍ය නම් කරුණාකර දන්වන්න.`
    ).trim();
  }
  return englishReference || "I couldn't produce a clean response in the requested language right now. Would you like an English explanation instead?";
}
