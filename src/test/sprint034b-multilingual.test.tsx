// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RichTex } from "../components/ia/Tex";
import { TutorDiagram } from "../components/ia/TutorDiagram";
import { PrefsProvider } from "../lib/prefs";

afterEach(() => {
  cleanup();
});

describe("Sprint 03.4B — Advanced Sinhala, Singlish & Multilingual Mathematical Tutoring", () => {
  it("normalizes Sri Lankan Singlish spelling variations and recognizes all 14 educational intents", async () => {
    // @ts-expect-error plain ESM server module
    const sg = await import("../../server/ai-singlish.mjs");
    const variants = [
      "Mata meka therenne na.",
      "Mata meka therenney na.",
      "Mata meka therennee ne.",
      "Mata meka theren na.",
      "Mata meka therenne ne.",
      "Mata meka terenne naha.",
    ];
    for (const v of variants) {
      expect(sg.normalizeSinglishSpelling(v)).toContain("therenne na");
      const intent = sg.recognizeEducationalIntent(v);
      expect(intent.intents).toContain("explain_again");
      const lang = sg.identifyStudentLanguage(v, "auto");
      expect(lang.detected).toBe("singlish");
      expect(lang.responseLang).toBe("si"); // Section 8 default: Singlish -> Natural Sinhala!
    }

    const intentPairs: [string, string][] = [
      ["Me ganata mokakda karanna one?", "explain_this"],
      ["Kalina step eka aye kiyanna.", "previous_step"],
      ["Meka saralawa kiyanna.", "explain_simpler"],
      ["Avakalanaya kiyala kiyanne mokakda? Formula nathuwa pahadili karanna.", "explain_concept"],
      ["Meka wena widihakin karanna puluwanda?", "another_method"],
      ["Anthima answer eka witharak denna.", "final_answer_only"],
      ["Sir me answer eka waradida?", "check_working"],
      ["Mata podi hint ekak denna.", "give_hint"],
      ["Me graph eka adinna puluwanda?", "draw_graph"],
      ["Simple real life examples ekka pahadili karanna.", "give_example"],
      ["Ai methanadi minus ekak enne?", "explain_why"],
      ["Ithuru tika kiyanna.", "continue"],
      ["Dan meka mata Sinhala walin ketiyen kiyanna.", "translate_sinhala"],
    ];
    for (const [prompt, expectedIntent] of intentPairs) {
      const res = sg.recognizeEducationalIntent(prompt);
      expect(res.intents).toContain(expectedIntent);
    }
  });

  it("distinguishes English, Sinhala, Mixed, and Singlish accurately and honors explicit language switches", async () => {
    // @ts-expect-error plain ESM server module
    const sg = await import("../../server/ai-singlish.mjs");
    expect(sg.identifyStudentLanguage("Explain why the derivative of a constant is zero.", "auto")).toMatchObject({
      detected: "en",
      responseLang: "en",
    });
    expect(sg.identifyStudentLanguage("ඇයි අපි අනිශ්චිත අනුකලනයකදී C එකතු කරන්නේ?", "auto")).toMatchObject({
      detected: "si",
      responseLang: "si",
    });
    expect(sg.identifyStudentLanguage("Velocity eka zero unama acceleration ekath zero wenawada?", "auto")).toMatchObject({
      detected: "singlish",
      responseLang: "si",
    });
    expect(sg.identifyStudentLanguage("Meka Singlish walin explain karanna.", "auto")).toMatchObject({
      responseLang: "singlish",
      explicitRequest: "singlish",
    });
    expect(sg.identifyStudentLanguage("Roman letters walin Sinhala kiyanna.", "auto")).toMatchObject({
      responseLang: "singlish",
      explicitRequest: "singlish",
    });
    expect(sg.identifyStudentLanguage("Dan English walin kiyanna.", "auto")).toMatchObject({
      responseLang: "en",
      explicitRequest: "en",
    });
    const sw = sg.recognizeEducationalIntent("Dan meka mata Sinhala walin ketiyen kiyanna.");
    expect(sw.isLanguageSwitchFollowup).toBe(true);
    expect(sw.styleFlags.concise).toBe(true);
  });

  it("detects bilingual misconceptions (distance vs displacement, v=0 implies a=0) to prevent sycophancy", async () => {
    // @ts-expect-error plain ESM server module
    const sg = await import("../../server/ai-singlish.mjs");
    const m1 = sg.detectBilingualMisconception("මම හිතන්නේ දුර සහ විස්ථාපනය කියන්නේ එකම රාශියක්. මම හරිද?");
    expect(m1?.id).toBe("distance_vs_displacement");
    expect(m1?.verdict).toBe("FALSE");

    const m2 = sg.detectBilingualMisconception("Velocity eka zero unama acceleration ekath zero wenawada?");
    expect(m2?.id).toBe("zero_velocity_implies_zero_acceleration");
    expect(m2?.verdict).toBe("NOT_NECESSARILY_TRUE");
  });

  it("provides 300+ unique Sri Lankan A/L Combined Mathematics glossary terms across all 14 syllabus chapters", async () => {
    // @ts-expect-error plain ESM server module
    const gl = await import("../../server/sinhala-math-glossary.mjs");
    const seed = gl.SINHALA_MATH_GLOSSARY_SEED as Array<{ term_en: string; term_si: string; chapter: string }>;
    expect(seed.length).toBeGreaterThanOrEqual(300);
    const uniqueEn = new Set(seed.map((g) => g.term_en.toLowerCase()));
    expect(uniqueEn.size).toBe(seed.length);

    const chapters = new Set(seed.map((g) => g.chapter));
    for (const required of [
      "Algebra",
      "Functions",
      "Quadratic Equations",
      "Trigonometry",
      "Differentiation",
      "Integration",
      "Coordinate Geometry",
      "Vectors",
      "Mechanics",
      "Circular Motion",
      "Projectiles",
      "Dynamics",
      "Statistics",
      "Probability",
    ]) {
      expect(chapters.has(required)).toBe(true);
    }

    const byEn = new Map(seed.map((g) => [g.term_en, g.term_si]));
    expect(byEn.get("Velocity")).toBe("ප්‍රවේගය");
    expect(byEn.get("Speed")).toBe("වේගය");
    expect(byEn.get("Acceleration")).toBe("ත්වරණය");
    expect(byEn.get("Displacement")).toBe("විස්ථාපනය");
    expect(byEn.get("Distance")).toBe("දුර");
    expect(byEn.get("Positive")).toBe("ධන");
    expect(byEn.get("Negative")).toBe("ඍණ");
    expect(byEn.get("Zero")).toBe("ශූන්‍යය");

    const matched = gl.matchGlossaryEntries(
      seed,
      "Velocity time graph eke displacement eka negative wenne ai?",
      8,
    ) as Array<{ term_en: string }>;
    const matchedNames = matched.map((m) => m.term_en);
    expect(matchedNames).toContain("Velocity");
    expect(matchedNames).toContain("Displacement");
    expect(gl.DEFAULT_SINGLISH_PHRASES.length).toBeGreaterThanOrEqual(15);
    expect(gl.DEFAULT_TEACHING_EXAMPLES.length).toBeGreaterThanOrEqual(4);
  });

  it("protects and restores LaTeX equations, SI units, and citations verbatim during natural-language processing", async () => {
    // @ts-expect-error plain ESM server module
    const lq = await import("../../server/ai-language-quality.mjs");
    const src =
      "From [Source #3: Mechanics Tute], the particle moves 50 m East and 20 m West so $$s = \\int_0^1 \\frac{2x}{1+x^2}\\,dx = \\ln(2)$$ with velocity $v = 9.8 m/s$ and acceleration $-g$.";
    const { protectedText, blocks } = lq.protectMathBlocks(src);
    expect(blocks.length).toBeGreaterThanOrEqual(4);
    expect(protectedText).not.toContain("\\int_0^1");
    expect(protectedText).toContain("⟦MATH_");
    expect(protectedText).toContain("⟦CITE_");

    const simulatedTranslated = protectedText.replace("the particle moves", "අංශුව ගමන් කරයි");
    const restored = lq.restoreMathBlocks(simulatedTranslated, blocks);
    expect(restored.allRestored).toBe(true);
    expect(restored.text).toContain("$$s = \\int_0^1 \\frac{2x}{1+x^2}\\,dx = \\ln(2)$$");
    expect(restored.text).toContain("[Source #3: Mechanics Tute]");
    expect(restored.text).toContain("50 m");
  });

  it("detects CJK bleed, hallucinated Sinhala terms, repetition loops, and English-only leaks while passing natural Sinhala", async () => {
    // @ts-expect-error plain ESM server module
    const lq = await import("../../server/ai-language-quality.mjs");
    const brokenSection1 =
      "සිරි, ප්‍රශ්නය සතුව දැක්වෙන අංගයට පිහිටා ගැනීමට විසින් පැවැත්වේ. අකාර්යය සිදුවීමේ විපුලිය දිශාවේ ගමන් කිරීමට ප්‍රවේගය නැවිත් වූ අතර ප්‍රතිපත්තිය දිශාවේ වේ.";
    const vBroken = lq.validateMultilingualResponse({ text: brokenSection1, targetLang: "si" });
    expect(vBroken.ok).toBe(false);
    const codes = (vBroken.issues as Array<{ code: string }>).map((i) => i.code);
    expect(codes).toContain("wrong_term_prathipaththiya");
    expect(codes).toContain("hallucinated_word_wipuliya");
    expect(codes).toContain("hallucinated_word_akaryaya");
    expect(codes).toContain("awkward_sir_transliteration");

    const cjkBleed = "විස්ථාපනය යනු දෛශික රාශියකි. 这里的方向很重要. ඒ නිසා ප්‍රවේගය ඍණ විය හැකිය.";
    const vCjk = lq.validateMultilingualResponse({ text: cjkBleed, targetLang: "si" });
    expect(vCjk.ok).toBe(false);
    expect((vCjk.issues as Array<{ code: string }>).some((i) => i.code === "unrelated_script_chinese_cjk")).toBe(true);

    const enOnly = "Velocity is a vector quantity that includes direction, while speed is a scalar quantity.";
    const vEnOnly = lq.validateMultilingualResponse({ text: enOnly, targetLang: "si" });
    expect(vEnOnly.ok).toBe(false);
    expect((vEnOnly.issues as Array<{ code: string }>).some((i) => i.code === "english_only_when_sinhala_requested")).toBe(true);

    const cleanSi =
      "හරි! අපි මේක සරල උදාහරණයකින් තේරුම් ගමු.\n\nප්‍රවේග-කාල ප්‍රස්තාරයේ කාල අක්ෂයට පහළින් ඇති වර්ගඵලය ඍණ ($v < 0$) ලෙස සලකන්නේ වස්තුව විරුද්ධ දිශාවට ගමන් කරන නිසයි. විස්ථාපනය දෛශික රාශියක් නිසා දිශාව වැදගත් වේ.";
    const vClean = lq.validateMultilingualResponse({ text: cleanSi, targetLang: "si" });
    expect(vClean.ok).toBe(true);
    expect(vClean.metrics.automatedChecksOnly).toBe(true);

    const fb = lq.buildHonestMultilingualFallback({
      englishReference: "Displacement is signed area.",
      verifiedMath: { ok: true, result_latex: "\\ln(2)" },
      targetLang: "si",
    });
    expect(fb).toContain("\\ln(2)");
    expect(fb).toContain("English Explanation");
  });

  it("generates deterministic Unit Circle diagram for TEST 10, extracts TEST 08 integral, and protects TEST 11", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");
    // @ts-expect-error plain ESM server module
    const ctxMod = await import("../../server/ai-math-context.mjs");

    expect(ctxMod.detectUnitCircleRequest("Sir sin²x + cos²x = 1 wenne kohomada? Mata unit circle ekakin pennanna.")).toBe(true);
    const uc = bridge.buildUnitCircleDiagram(38);
    expect(uc.kind).toBe("unit_circle_diagram");
    expect(Math.abs(uc.cos_val ** 2 + uc.sin_val ** 2 - 1)).toBeLessThan(0.01);

    const t8 = bridge.extractMathTask("Mata me integration eka solve karala denna.\n∫₀¹ 2x/(1+x²) dx\nAi substitution use karanne kiyala pahadili karanna.");
    expect(t8?.op).toBe("integrate");
    expect(t8?.lower).toBe("0");
    expect(t8?.upper).toBe("1");

    expect(
      ctxMod.detectVerticalCircleTask(
        "Particle ekak vertical circle ekaka yaddi top point eke tension eka zero wenna puluwanda? Explain the assumptions and relevant equation in natural Sinhala.",
      ),
    ).toBeNull();

    const reused = await bridge.computeStructuredMathTools("Dan meka mata Sinhala walin ketiyen kiyanna.", {
      threadMathContext: {
        originalFunction: { name: "f(x)", var: "x", expr: "x^3 - 3*x^2 - 9*x + 5", label: "f(x) = x³ - 3x² - 9x + 5" },
        currentFunction: { name: "f(x)", var: "x", expr: "x^3 - 3*x^2 - 9*x + 5", label: "f(x) = x³ - 3x² - 9x + 5" },
        lastVerifiedResult: {
          ok: true,
          op: "stationary_points",
          verified: true,
          result_str: "(-1, 10) [local_maximum]; (3, -22) [local_minimum]",
          stationary_points: [
            { x_str: "-1", y_str: "10", kind: "local_maximum" },
            { x_str: "3", y_str: "-22", kind: "local_minimum" },
          ],
        },
      },
      isLanguageSwitchFollowup: true,
      lang: "si",
    });
    expect(reused.verifiedMath?.ok).toBe(true);
    expect(reused.verifiedMath?.reused_from_conversation_memory).toBe(true);
    expect(reused.verifiedMath?.stationary_points?.length).toBe(2);
  });

  it("renders interactive UnitCircleSvg and applies Sinhala typography isolation in RichTex", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");
    const uc = bridge.buildUnitCircleDiagram(45);
    render(
      <PrefsProvider>
        <TutorDiagram diagram={uc} />
        <RichTex text="ඒකක වෘත්තයේ පයිතගරස් ප්‍රමේයය අනුව $\sin^2 x + \cos^2 x = 1$ වේ." />
      </PrefsProvider>,
    );

    expect(screen.getByTestId("integral-ai-unit-circle-diagram")).toBeInTheDocument();
    const slider = screen.getByLabelText("Unit circle angle") as HTMLInputElement;
    fireEvent.change(slider, { target: { value: "60" } });
    expect(screen.getByText("x = 60°")).toBeInTheDocument();
    expect(screen.getByText(/cos x = 0\.500/)).toBeInTheDocument();

    const sinhalaEl = document.querySelector(".ia-sinhala-prose");
    expect(sinhalaEl).toBeTruthy();
    expect(sinhalaEl?.getAttribute("lang")).toBe("si");
    expect(sinhalaEl?.querySelector(".katex")).toBeTruthy();
  });

  it("applies deterministic Sri Lankan A/L Combined Mathematics terminology alignment on Sinhala NMT output", async () => {
    // @ts-expect-error plain ESM server module
    const nmt = await import("../../server/ai-translate-bridge.mjs");
    const aligned = nmt.applySriLankanMathTerminology(
      "වේග-කාල ග්‍රැෆික් එකක ප්‍රදේශය ස්ථානගත වීම පෙන්වන අතර, දේශීය උපරිමය සහ මානසික ආතතිය ප්‍රතිපත්තිය දිශාවට වේ.",
      "On a velocity-time graph, the area represents displacement, with local maximum, tension, and positive direction.",
    );
    expect(aligned).toContain("ප්‍රවේග-කාල");
    expect(aligned).toContain("ප්‍රස්තාරයක");
    expect(aligned).toContain("වර්ගඵලය");
    expect(aligned).toContain("විස්ථාපනය");
    expect(aligned).toContain("ස්ථානීය උපරිමය");
    expect(aligned).toContain("ආතතිය");
    expect(aligned).not.toContain("මානසික ආතතිය");
    expect(aligned).not.toContain("ප්‍රතිපත්තිය");
  });
});
