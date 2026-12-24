// Sprint 03.3 — Adaptive Output Token Budgets, Completion Analyzer,
// Solution Planner, Bounded Automatic Continuation & Overlap Deduplicator.

// Recognize natural manual continuation requests in English, Sinhala, and Singlish
export function detectManualContinuationIntent(prompt) {
  const raw = String(prompt || "").trim();
  if (!raw || raw.length > 90) return false;
  return /^(?:continue(?:\s+please|\s+from\s+where\s+you\s+stopped|\s+the\s+rest|\s+response)?|go\s+on|finish(?:\s+it|\s+the\s+solution|\s+the\s+derivation|\s+the\s+proof|\s+please)?|next\s+step|carry\s+on|keep\s+going|complete\s+(?:it|the\s+rest|the\s+solution|the\s+derivation)|rest\s+of\s+the\s+solution|proceed|ඉතුරු\s*ටික(?:\s*කියන්න|\s*පැහැදිලි\s*කරන්න)?|ඉතිරි\s*ටික(?:\s*කියන්න|\s*සම්පූර්ණ\s*කරන්න)?|ඊළඟ\s*පියවර|දිගටම(?:\s*පැහැදිලි\s*කරන්න|\s*කියන්න)?|නතර\s*කළ\s*තැනින්.*|ithuru\s*tika(?:\s*kiyanna)?|ithin\s*eeta\s*passe|digatama(?:\s*kiyanna)?)[!?. ]*$/i.test(
    raw,
  );
}

// Identify whether a math prompt is an advanced / multi-part derivation needing a high token budget
export function isAdvancedMathPrompt(prompt, teachingMode = "explain_simply") {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  let complexityScore = 0;
  if (raw.length >= 140) complexityScore += 1;
  if (/(?:hence\s+prove|without\s+using\s+a\s+calculator|explain\s+every|discover\s+this\s+approach|complete\s+derivation|prove\s+that|followed\s+by|maximum\s+height.*and|partial\s+fractions)/i.test(lower)) {
    complexityScore += 2;
  }
  if (/(?:∫|\\int|stationary|vertical\s+circle|projectile|polynomial\s+division|double.?angle|distinct\s+real\s+roots)/i.test(raw)) {
    complexityScore += 1;
  }
  if ((raw.match(/\?/g) || []).length >= 2 || (raw.match(/\band\b/gi) || []).length >= 2) {
    complexityScore += 1;
  }
  if (teachingMode === "step_by_step" || teachingMode === "exam_mode") {
    complexityScore += 1;
  }
  return complexityScore >= 3;
}

// Compute adaptive output token budget according to task type (never blindly maxes out every prompt)
export function computeAdaptiveBudget({
  prompt,
  intent = "math_problem",
  teachingMode = "explain_simply",
  isManualContinue = false,
  configuredMaxTokens = 4096,
  overrideMaxTokens = null,
  overrideContinuationTokens = null,
}) {
  if (overrideMaxTokens && Number(overrideMaxTokens) > 0) {
    const initial = Math.min(4096, Math.max(64, Math.round(Number(overrideMaxTokens))));
    const cont =
      overrideContinuationTokens && Number(overrideContinuationTokens) > 0
        ? Math.min(4096, Math.max(64, Math.round(Number(overrideContinuationTokens))))
        : Math.min(2048, Math.max(128, initial));
    return {
      tier: "override",
      numPredict: initial,
      continuationPredict: cont,
    };
  }
  const cap = Math.min(4096, Math.max(512, Number(configuredMaxTokens) || 4096));

  if (isManualContinue) {
    return { tier: "continuation", numPredict: Math.min(cap, 2560), continuationPredict: Math.min(cap, 2048) };
  }
  if (intent === "greeting") {
    return { tier: "simple_conversation", numPredict: Math.min(cap, 384), continuationPredict: 384 };
  }
  if (intent === "conceptual" || intent === "study_guidance") {
    return { tier: "short_explanation", numPredict: Math.min(cap, 1280), continuationPredict: 1024 };
  }
  if (isAdvancedMathPrompt(prompt, teachingMode)) {
    return { tier: "advanced_derivation", numPredict: Math.min(cap, 4096), continuationPredict: Math.min(cap, 2048) };
  }
  return { tier: "standard_worked", numPredict: Math.min(cap, 2560), continuationPredict: Math.min(cap, 1536) };
}

// Identify required logical parts of a complex prompt BEFORE generation so the model allocates space cleanly
export function planMathRequirements(prompt) {
  const raw = String(prompt || "");
  const lower = raw.toLowerCase();
  const parts = [];

  if (/∫|\\int|integrate|integral/i.test(raw)) {
    if (/x\^?4.*1\s*[-−]\s*x.*1\s*\+\s*x/i.test(raw) || /polynomial\s+division/i.test(lower)) {
      parts.push("Expand the numerator cleanly without redundant expansion steps");
      parts.push("Perform polynomial division into quotient + remainder over the denominator");
    } else if (/partial\s+fraction/i.test(lower)) {
      parts.push("Decompose into partial fractions and solve for the constants cleanly");
    }
    parts.push("Integrate term by term and evaluate the exact limits");
  }
  if (/hence\s+prove|prove\s+that|show\s+that/i.test(lower)) {
    parts.push("State the key sign/positivity or identity argument and complete the requested proof explicitly");
  }
  if (/discover|independently|intuition|why\s+this\s+method/i.test(lower)) {
    parts.push("Include a brief, insightful section explaining how a student can discover this approach independently");
  }
  if (/slack|vertical\s+circle|projectile/i.test(lower)) {
    parts.push("Use energy conservation and radial/projectile equations clearly with SI/symbolic units to reach every requested quantity");
  }
  if (/stationary|classify/i.test(lower)) {
    parts.push("Find all critical points and classify each one using the requested derivative test");
  }

  return parts;
}

// Detect whether a generated response is genuinely incomplete using provider metadata AND structural checks
export function analyzeResponseCompleteness({
  text,
  doneReason = "",
  evalCount = 0,
  numPredict = 4096,
  prompt = "",
  intent = "math_problem",
  userCancelled = false,
}) {
  if (userCancelled) {
    return { complete: false, needsContinuation: false, reasons: ["user_cancelled"] };
  }
  if (doneReason === "repetition_guard") {
    return { complete: false, needsContinuation: false, reasons: ["repetition_guard"] };
  }
  const s = String(text || "").trim();
  if (!s) {
    return { complete: false, needsContinuation: true, reasons: ["empty_output"] };
  }

  const reasons = [];
  const hitLengthLimit = doneReason === "length" || (numPredict > 0 && evalCount > 0 && evalCount >= numPredict - 4);
  if (hitLengthLimit) {
    reasons.push("output_budget_exhausted");
  }

  // 1. Check unclosed display math $$ ... $$ near the end of the response (ignore stale earlier delimiter typos when model stopped cleanly)
  const displayDelims = (s.match(/\$\$/g) || []).length;
  const lastDisplayIdx = s.lastIndexOf("$$");
  if (displayDelims % 2 !== 0 && (hitLengthLimit || s.length - lastDisplayIdx <= 500)) {
    reasons.push("unclosed_display_math");
  }

  // 2. Check unclosed inline math $ ... $ on the last non-empty line (excluding $$)
  const lastLine = s.split(/\r?\n/).filter((l) => l.trim()).pop() || "";
  const inlineOnly = lastLine.replace(/\$\$/g, "").replace(/\\\$/g, "");
  const singleDollars = (inlineOnly.match(/\$/g) || []).length;
  if (singleDollars % 2 !== 0) {
    reasons.push("unclosed_inline_math");
  }

  // 3. Check incomplete LaTeX command or unfinished brace at very end
  const tail = s.slice(-140);
  if (
    /\\(?:frac|sqrt|int|sum|lim|left|right|text|mathbf|boxed|sin|cos|tan|ln|log)\s*$/.test(tail) ||
    /\\frac\s*\{[^{}]*$/.test(tail) ||
    /\\frac\s*\{[^{}]+\}\s*$/.test(tail) ||
    /\\frac\s*\{[^{}]+\}\s*\{[^{}]*$/.test(tail) ||
    /\\sqrt\s*\{[^{}]*$/.test(tail) ||
    /\\boxed\s*\{[^{}]*$/.test(tail)
  ) {
    reasons.push("incomplete_latex_command");
  }

  // 4. Check unfinished trailing equation or dangling arithmetic operator
  if (/(?:[=+\-*/]|\\cdot|\\times|\\implies|\\Rightarrow|\\to|→)\s*$/.test(s)) {
    reasons.push("unfinished_equation");
  }

  // 5. Check abrupt dangling mid-sentence ending (only when not ending in sentence punctuation, closing math, or emoji)
  const endsCleanly = /[.!?。…)\]}$"'`”’\u2700-\u27BF\u{1F300}-\u{1FAFF}]\s*$/u.test(s);
  if (!endsCleanly && (hitLengthLimit || /\b(?:the|a|an|on|in|of|to|for|with|and|or|so|that|which|where|because|since|giving|gives|equals|is|are|be|we|then|by)\s*$/i.test(s))) {
    reasons.push("abrupt_sentence_cutoff");
  }

  // 6. Check missing requested conclusion ONLY if the response is long/near limit or clearly cut short
  const lowerPrompt = String(prompt || "").toLowerCase();
  const lowerResp = s.toLowerCase();
  if (hitLengthLimit && intent === "math_problem") {
    if (/hence\s+prove|prove\s+that/.test(lowerPrompt) && !/proved|proven|therefore|hence|thus|conclude|q\.e\.d|∎|සාධනය|එබැවින්/i.test(s.slice(-600))) {
      reasons.push("missing_requested_conclusion");
    }
    if (/discover.*independently/.test(lowerPrompt) && !/discover|intuition|independently|why.*choose|how.*think|සොයාගන්න/i.test(lowerResp)) {
      reasons.push("missing_discovery_explanation");
    }
  }

  const needsContinuation = reasons.length > 0;
  return {
    complete: !needsContinuation,
    needsContinuation,
    reasons,
  };
}

// Build a surgical continuation instruction that preserves established results and forbids repeating completed steps
export function buildContinuationInstruction({
  originalQuestion,
  previousResponse,
  verifiedMath = null,
  missingReasons = [],
  responseLang = "en",
  isManual = false,
}) {
  const tailChars = 5600;
  const trimmedPrev =
    previousResponse.length > tailChars
      ? `[Earlier steps omitted for brevity]\n...${previousResponse.slice(-tailChars)}`
      : previousResponse;

  const exactTail = previousResponse.slice(-160);
  const langReminder =
    responseLang === "si"
      ? "Continue in natural Sinhala Unicode (සිංහල) with standard LaTeX equations."
      : responseLang === "singlish"
        ? "Continue in natural Sri Lankan Singlish with standard LaTeX equations."
        : "Continue in clear, concise English with standard LaTeX equations.";

  const verifiedLine =
    verifiedMath?.ok && verifiedMath?.result_str
      ? `Verified final mathematical result (do not contradict): ${verifiedMath.result_str}.`
      : "";

  const missingNote = missingReasons.length
    ? `Detected incomplete ending: ${missingReasons.join(", ")}.`
    : "";

  return [
    "CONTINUATION TASK (STRICT — DO NOT RESTART OR REPEAT EARLIER STEPS):",
    `Original student question:\n${originalQuestion}`,
    verifiedLine,
    missingNote,
    `The previous response stopped right at:\n"""${exactTail}"""`,
    "Instructions:",
    "1. Continue the previous mathematical response EXACTLY where it stopped (even if it stopped mid-equation or mid-fraction).",
    "2. Preserve all variables, notation, and established mathematical results from the previous response.",
    "3. Do NOT repeat completed expansions, polynomial division, substitutions, or introductions.",
    "4. Finish the remaining calculation, state the final answer and proof conclusion clearly, and cover any remaining requested part (such as how to discover the method).",
    `5. ${langReminder}`,
    isManual ? "6. The student explicitly asked you to continue." : "6. Output ONLY the seamless continuation text to append directly after the cutoff.",
    "",
    `Previous partial response so far:\n${trimmedPrev}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// Check if a newly generated continuation segment is just repeating already-written text (anti-loop guard)
export function detectRepetitiveContinuation(existingText, newChunk) {
  const existing = String(existingText || "").toLowerCase();
  const next = String(newChunk || "").trim();
  if (!next) return true;
  if (next.length < 24) return false;

  // Compare non-trivial lines/sentences (>= 28 chars)
  const lines = next
    .split(/\r?\n+/)
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l.length >= 28);
  if (lines.length === 0) {
    return existing.includes(next.toLowerCase());
  }
  let dupHits = 0;
  for (const line of lines) {
    if (existing.includes(line)) dupHits++;
  }
  return dupHits / lines.length >= 0.65;
}

// Seamlessly merge a continuation chunk onto the existing partial text (trims boundary overlap without breaking mid-LaTeX!)
export function mergeContinuationSegment(existingText, nextChunk) {
  const prev = String(existingText || "");
  let next = String(nextChunk || "");
  if (!prev) return next;
  if (!next.trim()) return prev;

  // Strip polite continuation preambles if the model added one despite instructions
  next = next.replace(/^\s*(?:sure[,!]?\s*(?:continuing|let'?s continue)[^:\n]*[:.\n]+|continuing from where (?:we|i) stopped[:.\n]+|here is the continuation[:.\n]+)/i, "");

  // Check exact suffix-prefix overlap (between 12 and 240 chars) and deduplicate cleanly
  const maxOverlap = Math.min(240, prev.length, next.length);
  for (let len = maxOverlap; len >= 12; len--) {
    if (prev.slice(-len) === next.slice(0, len)) {
      return prev + next.slice(len);
    }
  }

  // Mid-token / mid-LaTeX join: if prev ended mid-command, mid-fraction, or mid-word, join directly with zero newline!
  const midLaTeXOrWord =
    /\\(?:frac|sqrt|boxed|text|mathbf)?(?:\{[^{}]*)?$|\\$|[\w(+\-*/=^_]$/.test(prev) &&
    /^[\w{})\]]/.test(next);
  if (midLaTeXOrWord) {
    return prev + next;
  }

  // If previous segment ended with an open $$ block and continuation starts a new heading/step or its own $$ block,
  // close the orphaned $$ cleanly at the join boundary so merged KaTeX stays balanced.
  let safePrev = prev;
  const prevDisplayCount = (safePrev.match(/\$\$/g) || []).length;
  if (prevDisplayCount % 2 !== 0) {
    const firstCloseInNext = next.indexOf("$$");
    const nextStartsNewSection = /^\s*(?:\*\*|#{1,4}\s|Step\s+\d+|Now\b|Next\b|Therefore\b|Hence\b|\$\$)/i.test(next);
    if (nextStartsNewSection || firstCloseInNext === -1 || firstCloseInNext > 320) {
      safePrev = /\$\$\s*$/.test(safePrev)
        ? safePrev.replace(/\$\$\s*$/, "").trimEnd()
        : `${safePrev.trimEnd()}\n$$`;
    }
  }

  // Normal paragraph / step join
  if (/\n\s*$/.test(safePrev) || /^\s*\n/.test(next)) {
    return safePrev + next;
  }
  return `${safePrev}\n\n${next.trimStart()}`;
}

// Separate honest mathematical verification label from completion status (never show unconditional "Verified" on incomplete or failed steps!)
export function resolveHonestVerification({
  responseStatus,
  verifiedMath,
  workingCheck,
  finalContent = "",
  postVerify = null,
  diagram = null,
}) {
  const checkedOperations = Array.isArray(verifiedMath?.checked_operations) ? [...verifiedMath.checked_operations] : [];
  if (postVerify && postVerify.checkedClaimsCount > 0) {
    checkedOperations.push(`intermediate_claims_checked:${postVerify.verifiedClaimsCount}/${postVerify.checkedClaimsCount}`);
  }
  const assumptions = Array.isArray(verifiedMath?.assumptions) ? verifiedMath.assumptions : [];
  const rootsChecked = Boolean(Array.isArray(verifiedMath?.roots) && verifiedMath.roots.length > 0);
  const graphMatched = Boolean(diagram && (diagram.kind === "dynamic_graph" || diagram.kind === "vertical_circle_diagram"));

  const baseDetails = {
    checked_operations: checkedOperations,
    assumptions,
    roots_checked: rootsChecked,
    graph_matched: graphMatched,
    verified_claims_count: Number(postVerify?.verifiedClaimsCount || 0),
    failed_claims_count: Number(postVerify?.failedClaimsCount || 0),
    unverified_note_en:
      "Natural-language explanation prose and conceptual commentary are AI-written and not formally proof-checked.",
    unverified_note_si:
      "ස්වභාවික භාෂා පැහැදිලි කිරීම් සහ සංකල්පීය විස්තර ස්වයංක්‍රීයව සාධනය නොවන අතර ගණිතමය ප්‍රකාශන පමණක් පරීක්ෂා කෙරේ.",
  };

  if (["interrupted", "cancelled", "failed"].includes(responseStatus)) {
    return {
      verification_status: "unverified",
      verification_label_en: responseStatus === "interrupted" ? "Incomplete response" : "Not completed",
      verification_label_si: responseStatus === "interrupted" ? "අසම්පූර්ණ පිළිතුර" : "සම්පූර්ණ නොවීය",
      details: baseDetails,
    };
  }
  if (postVerify && postVerify.failedClaimsCount > 0) {
    return {
      verification_status: "partial",
      verification_label_en: "Some steps verified",
      verification_label_si: "සමහර පියවර තහවුරු විය",
      details: {
        ...baseDetails,
        unverified_note_en: "One or more intermediate expressions could not be confirmed automatically — review carefully.",
      },
    };
  }
  if (workingCheck?.ok) {
    return {
      verification_status: "verified",
      verification_label_en: "Calculations verified",
      verification_label_si: "ගණනය කිරීම් තහවුරු විය",
      details: baseDetails,
    };
  }
  const hasFullVerify = Boolean(
    verifiedMath?.ok && (verifiedMath?.verified || verifiedMath?.verification_status === "verified"),
  );
  if (hasFullVerify) {
    // Check if symbolic result matches the student-facing response when SymPy produced a concrete final expression
    const textCheck = String(finalContent || "").toLowerCase();
    const resStr = String(verifiedMath?.result_str || "").toLowerCase().trim();
    if (
      textCheck &&
      resStr &&
      !["false_premise_evaluation", "plot_functions", "compare_functions", "function_modification", "stationary_points", "analyze_function", "mechanics_vertical_circle", "mechanics_projectile_target", "mechanics_toppling_incline"].includes(
        verifiedMath?.op || "",
      )
    ) {
      const tokens = resStr.match(/[a-z]+|\d+/g) || [];
      const keyTokens = tokens.filter((t) => t.length >= 2 || /^\d+$/.test(t)).slice(0, 4);
      const matchedCount = keyTokens.filter((t) => textCheck.includes(t)).length;
      if (keyTokens.length > 0 && matchedCount < Math.ceil(keyTokens.length * 0.5)) {
        return {
          verification_status: "partial",
          verification_label_en: "Selected calculations verified",
          verification_label_si: "තෝරාගත් ගණනය කිරීම් තහවුරු විය",
          details: baseDetails,
        };
      }
    }
    const labelEn =
      postVerify && postVerify.verifiedClaimsCount > 0
        ? "Calculations verified"
        : "Final answer verified";
    const labelSi =
      postVerify && postVerify.verifiedClaimsCount > 0
        ? "ගණනය කිරීම් තහවුරු විය"
        : "අවසාන පිළිතුර තහවුරු විය";
    return {
      verification_status: "verified",
      verification_label_en: labelEn,
      verification_label_si: labelSi,
      details: baseDetails,
    };
  }
  if (verifiedMath?.ok || (postVerify && postVerify.verifiedClaimsCount > 0)) {
    return {
      verification_status: "partial",
      verification_label_en: "Some steps verified",
      verification_label_si: "සමහර පියවර තහවුරු විය",
      details: baseDetails,
    };
  }
  return {
    verification_status: "explanation_only",
    verification_label_en: "Unable to verify automatically",
    verification_label_si: "ස්වයංක්‍රීයව තහවුරු කළ නොහැක",
    details: baseDetails,
  };
}
