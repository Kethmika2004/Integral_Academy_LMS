// Sprint 03.3 — Real Live Browser Verification of Long-Form Completion,
// Bounded Automatic Continuation, Interrupted Recovery + Reload Persistence,
// Stop Cancellation, Bilingual Sinhala Completion, and Zero-Duplication Copy Modes.
// Uses genuine local Ollama inference (qwen3:4b-instruct-2507-q4_K_M @ num_ctx=8192) on RTX 4050.

import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const BASE = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const ARTIFACT_DIR =
  process.env.SPRINT033_ARTIFACT_DIR ||
  "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9";
const SHOT_DIR = join(ARTIFACT_DIR, "screenshots-sprint033");
const REC_DIR = join(ARTIFACT_DIR, "recordings-sprint033");

const Q01_PROMPT =
  "Without using a calculator or numerical approximation, evaluate:\n\n∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx\n\nHence prove that π < 22/7.\n\nExplain every mathematical transformation and show me how someone could discover this approach independently.";

const SINHALA_PROMPT =
  "ගණක යන්ත්‍රයක් භාවිත නොකර ∫₀^(π/2) [sin⁸(x)/(sin⁸(x)+cos⁸(x))] dx පියවරෙන් පියවර සිංහලෙන් පැහැදිලි කරන්න. සමමිතික ආදේශය භාවිතා කරන්නේ ඇයිදැයි පෙන්වන්න.";

const STOP_TEST_PROMPT =
  "A particle of mass m attached to a light inextensible string of length a is projected horizontally from the lowest point of a vertical circle with speed 2√(ga). Derive the tension equation, find where the string becomes slack, the velocity at that instant, and the maximum height reached above the lowest point.";

async function ensurePreviewStudent(sql) {
  const login = "IA-2027-0001";
  const pass = "StudentPreview#2026";
  const [row] = await sql`select id from account where login = ${login}`;
  if (!row) {
    await sql`
      insert into account(login, email, name, role, password, verified, secret, exam_year, batch_label)
      values(${login}, 'student.preview@integral.local', 'Kavindu Perera', 'student', ${await passwordHash(pass)}, true, '', 2027, '2027 A/L')
    `;
  } else {
    await sql`update account set password = ${await passwordHash(pass)}, verified = true where id = ${row.id}`;
    await sql`
      insert into student_settings(account, language, theme_mode)
      values(${row.id}, 'en', 'light')
      on conflict (account) do update set language = 'en', theme_mode = 'light', updated_at = now()
    `;
  }
  const [acct] = await sql`select id from account where login = ${login}`;
  return { id: acct.id, login, pass };
}

async function loginStudent(page, login, pass) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[name="login"]');
  await page.fill('input[name="login"]', login);
  await page.fill('input[name="password"]', pass);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15000 });
}

async function waitForReplyFinish(page, prevArticles, timeoutMs = 240000) {
  await page.waitForFunction(
    (prev) => {
      const stopBtn = document.querySelector('[data-testid="integral-ai-stop-btn"]');
      const articles = document.querySelectorAll('[data-testid="integral-ai-messages"] article').length;
      return !stopBtn && articles > prev;
    },
    prevArticles,
    { timeout: timeoutMs },
  );
  await page.waitForTimeout(450);
}

async function fetchLatestTutorTurn(sql, studentId) {
  const [row] = await sql`
    select tt.id, tt.thread_id, tt.content, tt.response_status, tt.done_reason,
           tt.continuation_segments, tt.tokens_out, tt.prompt_tokens,
           tt.verification_status, tt.verification_json, tt.incomplete_reasons_json,
           tt.latency_ms, tt.ttft_ms, tt.tokens_per_sec, tt.model_used
    from tutor_turn tt
    join tutor_thread th on th.id = tt.thread_id
    where th.student = ${studentId} and tt.role = 'tutor'
    order by tt.id desc
    limit 1
  `;
  return row || null;
}

async function main() {
  await mkdir(SHOT_DIR, { recursive: true });
  await mkdir(REC_DIR, { recursive: true });

  const sql = database();
  const student = await ensurePreviewStudent(sql);
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(() =>
    chromium.launch({ headless: true, channel: "msedge" }),
  );

  const consoleErrors = [];
  const summary = {
    scenarios: {},
    copyChecks: {},
    consoleErrors: [],
  };

  try {
    // ------------------------------------------------------------------
    // SCENARIO 1: Exact User Q01 Proof at Full Budget (8192 ctx / 4096 out)
    // + Copy Menu Verification (Formatted / Plain / LaTeX)
    // ------------------------------------------------------------------
    const ctx1 = await browser.newContext({
      viewport: { width: 1366, height: 820 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page1 = await ctx1.newPage();
    page1.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`[ctx1] ${m.text()}`);
    });

    await loginStudent(page1, student.login, student.pass);
    await page1.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await page1.waitForSelector('[data-testid="integral-ai-expanded"]');
    await page1.waitForTimeout(400);

    const t0Q1 = Date.now();
    await page1.locator('[data-testid="integral-ai-input"]').fill(Q01_PROMPT);
    await page1.click('[data-testid="integral-ai-send-btn"]');
    await waitForReplyFinish(page1, 0, 240000);
    const q1LatencyMs = Date.now() - t0Q1;

    const q1Turn = await fetchLatestTutorTurn(sql, student.id);
    const q1Article = page1.locator('[data-testid="integral-ai-messages"] article').last();
    const q1Visible = ((await q1Article.locator(".ia-ai-msg-body").innerText()) || "").trim();
    const q1BadgeText = ((await q1Article.locator('[data-testid="integral-ai-verification-badge"]').innerText().catch(() => "")) || "").trim();

    // Scroll to bottom of messages so final proof + badge are framed clearly
    await page1.locator('[data-testid="integral-ai-messages"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page1.waitForTimeout(300);
    await page1.screenshot({ path: join(SHOT_DIR, "01-q01-complete-solution.png") });

    // Verify all 3 Copy modes produce clean, zero-duplication output
    await q1Article.locator('[data-testid="integral-ai-copy-menu-toggle"]').click();
    await page1.waitForSelector('[data-testid="integral-ai-copy-menu"]');
    await page1.click('[data-testid="copy-mode-formatted"]');
    await page1.waitForTimeout(150);
    const copiedFormatted = await page1.evaluate(() => navigator.clipboard.readText());

    await q1Article.locator('[data-testid="integral-ai-copy-menu-toggle"]').click();
    await page1.waitForSelector('[data-testid="integral-ai-copy-menu"]');
    await page1.click('[data-testid="copy-mode-plain"]');
    await page1.waitForTimeout(150);
    const copiedPlain = await page1.evaluate(() => navigator.clipboard.readText());

    await q1Article.locator('[data-testid="integral-ai-copy-menu-toggle"]').click();
    await page1.waitForSelector('[data-testid="integral-ai-copy-menu"]');
    await page1.click('[data-testid="copy-mode-latex"]');
    await page1.waitForTimeout(150);
    const copiedLatex = await page1.evaluate(() => navigator.clipboard.readText());

    // Check zero KaTeX MathML duplication (e.g. "227227" or "\\frac{22}{7}\\frac{22}{7}")
    const copyNoDupFormatted = copiedFormatted.length > 500 && !/\\frac\{22\}\{7\}\s*\\frac\{22\}\{7\}/.test(copiedFormatted);
    const copyNoDupPlain = copiedPlain.length > 400 && !copiedPlain.includes("$$") && !copiedPlain.includes("\\frac");
    const copyNoDupLatex = copiedLatex.length > 80 && copiedLatex.includes("\\frac");

    summary.copyChecks = {
      formattedLen: copiedFormatted.length,
      plainLen: copiedPlain.length,
      latexLen: copiedLatex.length,
      copyNoDupFormatted,
      copyNoDupPlain,
      copyNoDupLatex,
      plainSample: copiedPlain.slice(0, 260),
      latexSample: copiedLatex.slice(0, 260),
    };

    const q1Content = String(q1Turn?.content || "");
    const q1Has22_7 = /(?:22\/7|\\frac\{22\}\{7\})/.test(q1Content);
    const q1HasPiLt = /(?:\\pi|π)\s*<\s*(?:22\/7|\\frac\{22\}\{7\})|22\/7\s*>\s*(?:\\pi|π)|\\frac\{22\}\{7\}\s*>\s*\\pi/.test(q1Content);
    const q1HasDiscovery = /discover|intuition|design|construct|symmetry|why|positive|remainder/i.test(q1Content);
    const q1NoRawLeaks = !/\*\*\$|\$\*\*|###\s|\\\(|\\\[|<think>/.test(q1Visible);

    summary.scenarios.q01Full = {
      pass:
        q1Turn?.response_status === "complete" &&
        q1Has22_7 &&
        q1HasPiLt &&
        q1HasDiscovery &&
        q1NoRawLeaks &&
        copyNoDupFormatted &&
        copyNoDupPlain &&
        copyNoDupLatex,
      latencyMs: q1LatencyMs,
      response_status: q1Turn?.response_status,
      done_reason: q1Turn?.done_reason,
      continuation_segments: Number(q1Turn?.continuation_segments || 0),
      tokens_out: Number(q1Turn?.tokens_out || 0),
      prompt_tokens: Number(q1Turn?.prompt_tokens || 0),
      tokens_per_sec: Number(q1Turn?.tokens_per_sec || 0),
      verification_status: q1Turn?.verification_status,
      badgeText: q1BadgeText,
      contentChars: q1Content.length,
      has22_7: q1Has22_7,
      hasPiLt: q1HasPiLt,
      hasDiscovery: q1HasDiscovery,
      noRawLeaks: q1NoRawLeaks,
      fullContent: q1Content,
    };
    console.log("SCENARIO 1 (Q01 Full):", JSON.stringify({ ...summary.scenarios.q01Full, fullContent: `[${q1Content.length} chars]` }));

    // ------------------------------------------------------------------
    // SCENARIO 3: Interrupted Response -> Honest Non-Verified Badge ->
    // Reload Persistence -> Continue Response Button (No Repetition!)
    // ------------------------------------------------------------------
    await page1.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await page1.waitForSelector('[data-testid="integral-ai-expanded"]');
    await page1.waitForTimeout(300);

    let interceptCount = 0;
    await page1.route("**/api/tutor-stream", async (route) => {
      if (interceptCount === 0) {
        interceptCount++;
        const body = route.request().postDataJSON() || {};
        body.max_tokens_override = 340;
        body.max_continuations = 0;
        await route.continue({ postData: JSON.stringify(body) });
      } else {
        await route.continue();
      }
    });

    await page1.locator('[data-testid="integral-ai-input"]').fill(Q01_PROMPT);
    await page1.click('[data-testid="integral-ai-send-btn"]');
    await waitForReplyFinish(page1, 0, 120000);

    const interruptedTurn = await fetchLatestTutorTurn(sql, student.id);
    const intArticle = page1.locator('[data-testid="integral-ai-messages"] article').last();
    const intStatusBadge = ((await intArticle.locator('[data-testid="integral-ai-status-badge"]').innerText().catch(() => "")) || "").trim();
    const intVerifyBadgeCount = await intArticle.locator('[data-testid="integral-ai-verification-badge"]').count();
    const intContinueBtnVisible = await intArticle.locator('[data-testid="integral-ai-continue-btn"]').isVisible().catch(() => false);

    await page1.locator('[data-testid="integral-ai-messages"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page1.waitForTimeout(250);
    await page1.screenshot({ path: join(SHOT_DIR, "03-interrupted-badge-and-continue-btn.png") });

    // Reload browser page and confirm interrupted state & Continue button persist from DB!
    await page1.goto(`${BASE}/integral-ai?thread=${interruptedTurn.thread_id}`, { waitUntil: "domcontentloaded" });
    await page1.waitForSelector('[data-testid="integral-ai-continue-btn"]', { timeout: 15000 });
    const persistedContinueVisible = await page1.locator('[data-testid="integral-ai-continue-btn"]').first().isVisible();
    const persistedVerifyCount = await page1.locator('[data-testid="integral-ai-verification-badge"]').count();

    // Now click Continue response button (normal budget, unintercepted)
    const beforeContArticles = await page1.locator('[data-testid="integral-ai-messages"] article').count();
    const t0Cont = Date.now();
    await page1.click('[data-testid="integral-ai-continue-btn"]');
    await waitForReplyFinish(page1, beforeContArticles, 240000);
    const contLatencyMs = Date.now() - t0Cont;
    const manualContTurn = await fetchLatestTutorTurn(sql, student.id);

    await page1.locator('[data-testid="integral-ai-messages"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page1.waitForTimeout(250);
    await page1.screenshot({ path: join(SHOT_DIR, "04-manual-continue-complete.png") });

    const manualContent = String(manualContTurn?.content || "");
    const manualReachedProof = /(?:22\/7|\\frac\{22\}\{7\})/.test(manualContent) && /(?:\\pi|π)/.test(manualContent);
    await page1.unroute("**/api/tutor-stream");

    summary.scenarios.interruptedAndManualContinue = {
      pass:
        interruptedTurn?.response_status === "interrupted" &&
        intVerifyBadgeCount === 0 &&
        intContinueBtnVisible &&
        persistedContinueVisible &&
        persistedVerifyCount === 0 &&
        manualContTurn?.response_status === "complete" &&
        manualReachedProof,
      interruptedStatus: interruptedTurn?.response_status,
      interruptedDoneReason: interruptedTurn?.done_reason,
      interruptedTokens: Number(interruptedTurn?.tokens_out || 0),
      intStatusBadge,
      intVerifyBadgeCount,
      intContinueBtnVisible,
      persistedContinueVisible,
      manualContinueStatus: manualContTurn?.response_status,
      manualContinueLatencyMs: contLatencyMs,
      manualContinueTokens: Number(manualContTurn?.tokens_out || 0),
      manualReachedProof,
    };
    console.log("SCENARIO 3 (Interrupted + Reload + Manual Continue):", JSON.stringify(summary.scenarios.interruptedAndManualContinue));

    // ------------------------------------------------------------------
    // SCENARIO 4: Stop Button Mid-Stream (Zero Auto-Continue, Preserved Partial)
    // ------------------------------------------------------------------
    await page1.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await page1.waitForSelector('[data-testid="integral-ai-expanded"]');
    await page1.waitForTimeout(300);

    await page1.locator('[data-testid="integral-ai-input"]').fill(STOP_TEST_PROMPT);
    await page1.click('[data-testid="integral-ai-send-btn"]');
    // Wait until Stop button is active and visible partial text has streamed (> 80 chars)
    await page1.waitForFunction(
      () => {
        const stopBtn = document.querySelector('[data-testid="integral-ai-stop-btn"]');
        const body = document.querySelector('[data-testid="integral-ai-messages"] article .ia-ai-msg-body');
        return Boolean(stopBtn && body && (body.textContent || "").trim().length > 80);
      },
      null,
      { timeout: 60000 },
    );
    await page1.click('[data-testid="integral-ai-stop-btn"]');
    await page1.waitForTimeout(1000);

    const stopStillBusy = await page1.locator('[data-testid="integral-ai-stop-btn"]').count();
    const stopArticle = page1.locator('[data-testid="integral-ai-messages"] article').last();
    const stopBadgeText = ((await stopArticle.locator('[data-testid="integral-ai-status-badge"]').innerText().catch(() => "")) || "").trim();
    const stopVerifyCount = await stopArticle.locator('[data-testid="integral-ai-verification-badge"]').count();
    const stopPartialLen = ((await stopArticle.locator(".ia-ai-msg-body").innerText().catch(() => "")) || "").trim().length;
    const stopContinueBtnVisible = await stopArticle.locator('[data-testid="integral-ai-continue-btn"]').isVisible().catch(() => false);

    summary.scenarios.stopCancellation = {
      pass: stopStillBusy === 0 && stopVerifyCount === 0 && stopPartialLen > 50 && /stopped/i.test(stopBadgeText) && stopContinueBtnVisible,
      stopStillBusy,
      stopBadgeText,
      stopVerifyCount,
      stopPartialLen,
      stopContinueBtnVisible,
    };
    console.log("SCENARIO 4 (Stop Cancellation):", JSON.stringify(summary.scenarios.stopCancellation));

    // ------------------------------------------------------------------
    // SCENARIO 5: Long-Form Sinhala Integration Proof
    // ------------------------------------------------------------------
    await page1.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await page1.waitForSelector('[data-testid="integral-ai-expanded"]');
    await page1.waitForTimeout(300);

    const t0Si = Date.now();
    await page1.locator('[data-testid="integral-ai-input"]').fill(SINHALA_PROMPT);
    await page1.click('[data-testid="integral-ai-send-btn"]');
    await waitForReplyFinish(page1, 0, 180000);
    const siLatencyMs = Date.now() - t0Si;
    const siTurn = await fetchLatestTutorTurn(sql, student.id);
    const siContent = String(siTurn?.content || "");
    const siCharCount = (siContent.match(/[\u0D80-\u0DFF]/g) || []).length;
    const siHasPi4 = /(?:\\frac\{\\pi\}\{4\}|π\/4|pi\/4)/i.test(siContent);

    await page1.locator('[data-testid="integral-ai-messages"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page1.waitForTimeout(250);
    await page1.screenshot({ path: join(SHOT_DIR, "05-sinhala-complete.png") });

    summary.scenarios.sinhalaLongForm = {
      pass: siTurn?.response_status === "complete" && siCharCount >= 40 && siHasPi4,
      latencyMs: siLatencyMs,
      response_status: siTurn?.response_status,
      done_reason: siTurn?.done_reason,
      tokens_out: Number(siTurn?.tokens_out || 0),
      sinhalaChars: siCharCount,
      hasPi4: siHasPi4,
    };
    console.log("SCENARIO 5 (Sinhala Long-Form):", JSON.stringify(summary.scenarios.sinhalaLongForm));
    await ctx1.close();

    // ------------------------------------------------------------------
    // SCENARIO 2: Controlled Small Budget -> Genuine Live Automatic Continuation
    // + Recorded .webm Demonstration Video
    // ------------------------------------------------------------------
    const recCtx = await browser.newContext({
      viewport: { width: 1366, height: 820 },
      recordVideo: { dir: REC_DIR, size: { width: 1366, height: 820 } },
    });
    const recPage = await recCtx.newPage();
    recPage.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`[rec] ${m.text()}`);
    });

    await loginStudent(recPage, student.login, student.pass);
    await recPage.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await recPage.waitForSelector('[data-testid="integral-ai-expanded"]');
    await recPage.waitForTimeout(400);

    // Inject small initial budget (550 tokens) with generous continuation budget (2048 tokens)
    // so genuine Ollama hits done_reason="length" and triggers REAL automatic continuation!
    await recPage.route("**/api/tutor-stream", async (route) => {
      const body = route.request().postDataJSON() || {};
      body.max_tokens_override = 550;
      body.continuation_tokens_override = 2048;
      body.max_continuations = 3;
      await route.continue({ postData: JSON.stringify(body) });
    });

    const seenStages = new Set();
    const stagePoller = setInterval(async () => {
      const txt = await recPage
        .locator('[data-testid="integral-ai-stage"]')
        .innerText()
        .catch(() => "");
      if (txt && txt.trim()) seenStages.add(txt.trim());
    }, 300);

    const t0Auto = Date.now();
    await recPage.locator('[data-testid="integral-ai-input"]').fill(Q01_PROMPT);
    await recPage.click('[data-testid="integral-ai-send-btn"]');
    await waitForReplyFinish(recPage, 0, 240000);
    clearInterval(stagePoller);
    const autoLatencyMs = Date.now() - t0Auto;

    const autoTurn = await fetchLatestTutorTurn(sql, student.id);
    const autoContent = String(autoTurn?.content || "");
    const autoBadge = ((await recPage.locator('[data-testid="integral-ai-continued-badge"]').innerText().catch(() => "")) || "").trim();

    await recPage.locator('[data-testid="integral-ai-messages"]').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await recPage.waitForTimeout(800);
    await recPage.screenshot({ path: join(SHOT_DIR, "02-auto-continuation-complete.png") });

    const videoObj = recPage.video();
    await recCtx.close();
    let finalVideoPath = "";
    if (videoObj) {
      const rawPath = await videoObj.path();
      finalVideoPath = join(REC_DIR, "integral-ai-auto-continuation-demo.webm");
      await rename(rawPath, finalVideoPath).catch(() => {
        finalVideoPath = rawPath;
      });
    }

    const autoHas22_7 = /(?:22\/7|\\frac\{22\}\{7\})/.test(autoContent);
    const autoHasPiLt = /(?:\\pi|π)\s*<\s*(?:22\/7|\\frac\{22\}\{7\})|22\/7\s*>\s*(?:\\pi|π)|\\frac\{22\}\{7\}\s*>\s*\\pi/.test(autoContent);

    summary.scenarios.autoContinuation = {
      pass:
        autoTurn?.response_status === "complete" &&
        Number(autoTurn?.continuation_segments || 0) >= 1 &&
        autoHas22_7 &&
        autoHasPiLt,
      latencyMs: autoLatencyMs,
      response_status: autoTurn?.response_status,
      done_reason: autoTurn?.done_reason,
      continuation_segments: Number(autoTurn?.continuation_segments || 0),
      tokens_out: Number(autoTurn?.tokens_out || 0),
      prompt_tokens: Number(autoTurn?.prompt_tokens || 0),
      verification_status: autoTurn?.verification_status,
      continuedBadge: autoBadge,
      seenStages: [...seenStages],
      contentChars: autoContent.length,
      has22_7: autoHas22_7,
      hasPiLt: autoHasPiLt,
      videoPath: finalVideoPath,
    };
    console.log("SCENARIO 2 (Live Auto-Continuation + Video):", JSON.stringify(summary.scenarios.autoContinuation));

    summary.consoleErrors = consoleErrors;

    // Write detailed Markdown verification report
    const md = [
      "# Sprint 03.3 — Integral AI Completion, Continuation & Verification Report",
      "",
      `- **Date:** ${new Date().toISOString()}`,
      `- **Model:** \`qwen3:4b-instruct-2507-q4_K_M\` (local Ollama, \`$0.00\` cloud spend)`,
      `- **Hardware Context:** \`num_ctx = 8192\`, adaptive \`num_predict\` up to \`4096\`, 100% RTX 4050 6 GB GPU`,
      `- **Browser Console Errors:** ${consoleErrors.length}`,
      "",
      "## 1. Live Browser Scenario Matrix",
      "",
      "| Scenario | Result | Status | Done Reason | Auto Segments | Tokens Out | Latency |",
      "|---|---|---|---|---:|---:|---:|",
      `| 1. Exact Q01 Proof (8192 ctx / 4096 out) | ${summary.scenarios.q01Full.pass ? "PASS" : "FAIL"} | ${summary.scenarios.q01Full.response_status} | ${summary.scenarios.q01Full.done_reason} | ${summary.scenarios.q01Full.continuation_segments} | ${summary.scenarios.q01Full.tokens_out} | ${(summary.scenarios.q01Full.latencyMs / 1000).toFixed(1)} s |`,
      `| 2. Forced Small Budget → Auto-Continuation (550 → +2048) | ${summary.scenarios.autoContinuation.pass ? "PASS" : "FAIL"} | ${summary.scenarios.autoContinuation.response_status} | ${summary.scenarios.autoContinuation.done_reason} | ${summary.scenarios.autoContinuation.continuation_segments} | ${summary.scenarios.autoContinuation.tokens_out} | ${(summary.scenarios.autoContinuation.latencyMs / 1000).toFixed(1)} s |`,
      `| 3. Interrupted + Reload Persistence + Manual Continue | ${summary.scenarios.interruptedAndManualContinue.pass ? "PASS" : "FAIL"} | ${summary.scenarios.interruptedAndManualContinue.interruptedStatus} → ${summary.scenarios.interruptedAndManualContinue.manualContinueStatus} | ${summary.scenarios.interruptedAndManualContinue.interruptedDoneReason} | 0 | ${summary.scenarios.interruptedAndManualContinue.interruptedTokens} + ${summary.scenarios.interruptedAndManualContinue.manualContinueTokens} | ${(summary.scenarios.interruptedAndManualContinue.manualContinueLatencyMs / 1000).toFixed(1)} s |`,
      `| 4. Stop Mid-Stream (Zero Auto-Continue, Preserved Partial) | ${summary.scenarios.stopCancellation.pass ? "PASS" : "FAIL"} | stopped | cancelled | 0 | — | — |`,
      `| 5. Long-Form Sinhala Symmetry Integral | ${summary.scenarios.sinhalaLongForm.pass ? "PASS" : "FAIL"} | ${summary.scenarios.sinhalaLongForm.response_status} | ${summary.scenarios.sinhalaLongForm.done_reason} | 0 | ${summary.scenarios.sinhalaLongForm.tokens_out} | ${(summary.scenarios.sinhalaLongForm.latencyMs / 1000).toFixed(1)} s |`,
      "",
      "## 2. Copy Modes Verification (Zero KaTeX Duplication)",
      "",
      `- **Copy formatted answer:** ${summary.copyChecks.formattedLen} chars — No duplicate LaTeX: **${summary.copyChecks.copyNoDupFormatted}**`,
      `- **Copy plain text:** ${summary.copyChecks.plainLen} chars — Clean readable Unicode (no raw \`$$\`/\`\\frac\`): **${summary.copyChecks.copyNoDupPlain}**`,
      `- **Copy LaTeX:** ${summary.copyChecks.latexLen} chars — Clean LaTeX expressions: **${summary.copyChecks.copyNoDupLatex}**`,
      "",
      "## 3. Complete Live Generated Solution for Exact User Question (Q01)",
      "",
      q1Content,
      "",
    ].join("\n");

    const reportPath = resolve("docs/sprint033-verification-report.md");
    await writeFile(reportPath, md, "utf8");
    console.log("WROTE REPORT:", reportPath);
    console.log("ALL_PASS:", Object.values(summary.scenarios).every((s) => s.pass));
    if (!Object.values(summary.scenarios).every((s) => s.pass)) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    await sql.end();
  }
}

main().catch((err) => {
  console.error("VERIFY_SPRINT033_FAILED:", err);
  process.exit(1);
});
