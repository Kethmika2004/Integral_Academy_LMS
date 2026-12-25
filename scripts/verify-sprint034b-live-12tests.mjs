// Sprint 03.4B — Live 12 Mandatory Student Acceptance Tests, 10 Screenshots & Browser Demonstration Video
// Runs genuine local Ollama inference + SymPy verification through the real Integral Academy web app on http://127.0.0.1:4173/
// Saves ALL 12 verbatim actual generated responses to docs/sprint034b-sinhala-responses-for-review.md for human review!

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../server/security.mjs";
import { validateMultilingualResponse } from "../server/ai-language-quality.mjs";
import { getGpuTelemetry } from "../server/ai-provider.mjs";

const BASE_URL = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const ARTIFACT_DIR = "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9";
const SHOT_DIR = path.join(ARTIFACT_DIR, "screenshots-sprint034b");
const VID_DIR = path.join(ARTIFACT_DIR, "recordings-sprint034b");
const REVIEW_REPORT_PATH = path.resolve(process.cwd(), "docs", "sprint034b-sinhala-responses-for-review.md");

fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(VID_DIR, { recursive: true });

async function ensurePreviewAccounts() {
  const sql = database();
  try {
    const stuHash = await passwordHash("StudentPreview#2026");
    await sql`
      insert into account(login, role, name, email, password, verified, secret)
      values('IA-2027-0001', 'student', 'Yasandu Kethmika', 'student-preview@integral.local', ${stuHash}, true, '')
      on conflict (login) do update set password = excluded.password, verified = true
    `;

    // Ensure local owner login with known MFA secret for Admin portal screenshots
    const [existingOwn] = await sql`select id, login, secret from account where login = 'IA-ADMIN-PREVIEW'`;
    const ownHash = await passwordHash("AdminPreview#2026");
    const secret = existingOwn?.secret || newSecret();
    await sql`
      insert into account(login, role, name, email, password, verified, secret)
      values('IA-ADMIN-PREVIEW', 'owner', 'Integral Academy Teacher', 'admin-preview@integral.local', ${ownHash}, true, ${secret})
      on conflict (login) do update set password = excluded.password, verified = true, secret = excluded.secret
    `;
    // Ensure config points to local Ollama + gemma3:4b for Sinhala + qwen3:4b-instruct-2507-q4_K_M for English
    await sql`
      insert into tutor_config(id, provider, ai_mode, text_model, sinhala_model, multilingual_strategy, num_ctx, max_tokens, timeout_ms, cloud_enabled, spending_cap_usd)
      values(true, 'ollama', 'local', 'qwen3:4b-instruct-2507-q4_K_M', 'gemma3:4b', 'auto_best', 8192, 4096, 300000, false, 0)
      on conflict (id) do update set
        provider = 'ollama',
        ai_mode = 'local',
        text_model = 'qwen3:4b-instruct-2507-q4_K_M',
        sinhala_model = 'gemma3:4b',
        num_ctx = 8192,
        max_tokens = 4096,
        timeout_ms = 300000,
        cloud_enabled = false,
        spending_cap_usd = 0
    `;
    return { adminSecret: secret };
  } finally {
    await sql.end();
  }
}

async function loginStudent(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.locator('input[name="login"]').fill("IA-2027-0001");
  await page.locator('input[name="password"]').fill("StudentPreview#2026");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 20000 });
}

async function loginAdmin(page, secret) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.locator('input[name="login"]').fill("IA-ADMIN-PREVIEW");
  await page.locator('input[name="password"]').fill("AdminPreview#2026");
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(1000);
  const mfaInput = page.locator('input[name="code"]');
  if (await mfaInput.isVisible().catch(() => false)) {
    const code = authenticator(secret, "IA-ADMIN-PREVIEW").generate();
    await mfaInput.fill(code);
    await page.locator('button[type="submit"]').click();
  }
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 20000 });
}

async function sendPromptAndWait(page, prompt, { newChat = true } = {}) {
  if (newChat) {
    const newBtn = page.getByRole("button", { name: /New chat|නව සංවාදය/i }).first();
    if (await newBtn.isVisible().catch(() => false)) {
      await newBtn.click();
      await page.waitForTimeout(350);
    }
  }
  const textarea = page.locator('[data-testid="integral-ai-input"]').first();
  await textarea.waitFor({ state: "visible", timeout: 15000 });
  await textarea.fill(prompt);

  const prevCopyCount = await page.locator('[data-testid="integral-ai-copy-btn"]').count();
  const targetCopyCount = newChat ? 1 : prevCopyCount + 1;
  const t0 = Date.now();
  await page.locator('[data-testid="integral-ai-send-btn"]').click();

  // Wait for completed tutor turn (copy button renders once a tutor turn finishes streaming)
  await page.waitForFunction(
    (cnt) =>
      document.querySelectorAll('[data-testid="integral-ai-copy-btn"]').length >= cnt &&
      !document.querySelector('[data-testid="integral-ai-stop-btn"]'),
    targetCopyCount,
    { timeout: 180000 },
  );
  await page.waitForTimeout(600);
  const elapsedMs = Date.now() - t0;

  const lastTurn = page.locator(".ia-ai-msg-body").last();
  const textContent = (await lastTurn.innerText()).trim();
  // Fetch exact persisted UTF-8 content from the thread via API for clean markdown reporting!
  const persisted = await page.evaluate(async () => {
    const thRes = await fetch("/api/tutor-threads", { credentials: "same-origin" });
    const thJson = await thRes.json();
    const latestThread = thJson?.threads?.[0];
    if (!latestThread) return null;
    const detRes = await fetch(`/api/tutor-thread?id=${latestThread.id}`, { credentials: "same-origin" });
    const detJson = await detRes.json();
    const tutorTurns = (detJson?.turns || []).filter((t) => t.role === "tutor");
    return tutorTurns[tutorTurns.length - 1] || null;
  });

  const hasUnitCircle = (await page.locator('[data-testid="integral-ai-unit-circle-diagram"]').count()) > 0;
  const hasAnyDiagram = (await page.locator('[data-testid="integral-ai-messages"] svg').count()) > 0;

  return {
    elapsedMs,
    visibleText: textContent,
    rawContent: persisted?.content || textContent,
    modelUsed: persisted?.model_used || "",
    language: persisted?.language || "",
    verificationStatus: persisted?.verification_status || "",
    ttftMs: persisted?.ttft_ms || 0,
    tokensOut: persisted?.tokens_out || 0,
    tokensPerSec: persisted?.tokens_per_sec || 0,
    diagramKind: persisted?.diagram?.kind || null,
    hasUnitCircle,
    hasAnyDiagram,
    lastTurnLocator: lastTurn,
  };
}

const TESTS = [
  {
    id: "TEST 01",
    targetLang: "si",
    screenshot: "02-singlish-to-sinhala-response.png",
    turns: [
      "Sir mata velocity time graph ekaka area eka negative wenne ai kiyala therum karala denna.",
    ],
  },
  {
    id: "TEST 02",
    targetLang: "si",
    turns: ["Velocity eka zero unama acceleration ekath zero wenawada?"],
  },
  {
    id: "TEST 03",
    targetLang: "si",
    turns: ["Avakalanaya kiyala kiyanne mokakda?\nFormula nathuwa pahadili karanna."],
  },
  {
    id: "TEST 04",
    targetLang: "si",
    screenshot: "01-natural-sinhala-explanation.png",
    turns: ["ඇයි අපි අනිශ්චිත අනුකලනයකදී C එකතු කරන්නේ?"],
  },
  {
    id: "TEST 05",
    targetLang: "si",
    screenshot: "03-math-embedded-in-sinhala.png",
    turns: ["Mata integration by parts formula eka mulinma hadena widiya kiyala denna."],
  },
  {
    id: "TEST 06",
    targetLang: "si",
    turns: ["ඒකාකාර වෘත්ත චලිතයේදී වේගයේ විශාලත්වය නියතව තිබියදීත් ත්වරණයක් ඇති වන්නේ ඇයි?"],
  },
  {
    id: "TEST 07",
    targetLang: "si",
    screenshot: "04-multi-turn-language-switching.png",
    turns: [
      "Find the stationary points of:\nf(x) = x³ - 3x² - 9x + 5",
      "Dan meka mata Sinhala walin ketiyen kiyanna.",
    ],
  },
  {
    id: "TEST 08",
    targetLang: "si",
    screenshot: "06-sinhala-integration-solution.png",
    turns: [
      "Mata me integration eka solve karala denna.\n∫₀¹ 2x/(1+x²) dx\nAi substitution use karanne kiyala pahadili karanna.",
    ],
  },
  {
    id: "TEST 09",
    targetLang: "si",
    turns: ["මම හිතන්නේ දුර සහ විස්ථාපනය කියන්නේ එකම රාශියක්. මම හරිද?"],
  },
  {
    id: "TEST 10",
    targetLang: "si",
    screenshot: "07-interactive-unit-circle-sinhala.png",
    turns: ["Sir sin²x + cos²x = 1 wenne kohomada? Mata unit circle ekakin pennanna."],
  },
  {
    id: "TEST 11",
    targetLang: "si",
    screenshot: "05-sinhala-mechanics-explanation.png",
    turns: [
      "Particle ekak vertical circle ekaka yaddi top point eke tension eka zero wenna puluwanda?\nExplain the assumptions and relevant equation in natural Sinhala.",
    ],
  },
  {
    id: "TEST 12",
    targetLang: "singlish",
    turns: [
      "Explain why the derivative of a constant is zero.",
      "Meka Singlish walin explain karanna.",
    ],
  },
];

async function main() {
  const { adminSecret } = await ensurePreviewAccounts();
  const browser = await chromium
    .launch({ channel: "chrome", headless: true })
    .catch(() => chromium.launch({ channel: "msedge", headless: true }));

  // Desktop context for all 12 tests + screenshots 1..7
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  await loginStudent(page);
  await page.goto(`${BASE_URL}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  const reportItems = [];
  let peakVramMiB = 0;

  for (const t of TESTS) {
    console.log(`\n=== Running ${t.id} ===`);
    const turnLogs = [];
    for (let i = 0; i < t.turns.length; i++) {
      const prompt = t.turns[i];
      console.log(`  Turn ${i + 1}: ${prompt.replace(/\n/g, " ")}`);
      const res = await sendPromptAndWait(page, prompt, { newChat: i === 0 });
      const gpu = await getGpuTelemetry();
      if (gpu.memory_used_mib > peakVramMiB) peakVramMiB = gpu.memory_used_mib;

      const expectedLang = i === 0 && t.turns.length > 1 ? "en" : t.targetLang;
      const qv = validateMultilingualResponse({ text: res.rawContent, targetLang: expectedLang, prompt });
      turnLogs.push({
        prompt,
        expectedLang,
        ...res,
        qualityOk: qv.ok,
        qualityIssues: qv.issues.map((x) => `${x.code}: ${x.detail}`),
        cjkChars: qv.metrics.cjkChars,
        sinhalaChars: qv.metrics.sinhalaChars,
      });
      console.log(
        `  -> Done in ${res.elapsedMs}ms | model=${res.modelUsed} | lang=${res.language} | verify=${res.verificationStatus} | diag=${res.diagramKind || "none"} | qCheck=${qv.ok ? "PASS" : "FAIL"} (${qv.issues.map((x) => x.code).join(",")})`,
      );
    }

    if (t.screenshot) {
      await page.evaluate(() => {
        const sc = document.querySelector(".ia-ai-root [class*='overflow-y-auto']");
        if (sc) sc.scrollTop = sc.scrollHeight;
      });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(SHOT_DIR, t.screenshot), fullPage: false });
      console.log(`  Saved screenshot: ${t.screenshot}`);
    }
    reportItems.push({ id: t.id, turns: turnLogs });
  }
  await context.close();

  // Screenshot 8: Mobile Sinhala interface (390x844) + check zero horizontal overflow!
  console.log("\n=== Capturing Screenshot 08: Mobile Sinhala Interface ===");
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mobPage = await mobCtx.newPage();
  await loginStudent(mobPage);
  await mobPage.goto(`${BASE_URL}/integral-ai`, { waitUntil: "networkidle" });
  await mobPage.waitForTimeout(600);
  // Open most recent Sinhala thread or run a quick Sinhala turn so mobile displays real Sinhala + LaTeX
  await sendPromptAndWait(mobPage, "ඇයි අපි අනිශ්චිත අනුකලනයකදී C එකතු කරන්නේ?", { newChat: true });
  const mobOverflow = await mobPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  await mobPage.screenshot({ path: path.join(SHOT_DIR, "08-sinhala-mobile-interface.png"), fullPage: false });
  console.log(`  Saved 08-sinhala-mobile-interface.png (horizontal overflow: ${mobOverflow})`);
  await mobCtx.close();

  // Screenshots 9 & 10: Admin Portal -> Language & Teaching Quality (Glossary + Language Quality Dashboard)
  console.log("\n=== Capturing Screenshots 09 & 10: Admin Glossary & Language Quality Dashboard ===");
  const admCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const admPage = await admCtx.newPage();
  await loginAdmin(admPage, adminSecret);
  await admPage.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
  await admPage.waitForTimeout(1000);
  const aiSec = admPage.locator("#integral-ai-admin");
  await aiSec.scrollIntoViewIfNeeded();
  await admPage.getByRole("button", { name: /Language & Teaching Quality|භාෂා සහ ඉගැන්වීමේ ගුණාත්මකභාවය/i }).click();
  await admPage.waitForTimeout(600);
  await aiSec.screenshot({ path: path.join(SHOT_DIR, "09-admin-mathematical-glossary.png") });
  console.log("  Saved 09-admin-mathematical-glossary.png");

  await admPage.getByTestId("lq-subtab-reviews").click();
  await admPage.waitForTimeout(500);
  await aiSec.screenshot({ path: path.join(SHOT_DIR, "10-admin-language-quality-dashboard.png") });
  console.log("  Saved 10-admin-language-quality-dashboard.png");
  await admCtx.close();

  // Short genuine browser demonstration recording (.webm): Singlish question -> Sinhala response + Unit Circle interactive slider
  console.log("\n=== Capturing Genuine Browser Demo Video (.webm) ===");
  const vidCtx = await browser.newContext({
    viewport: { width: 1280, height: 780 },
    recordVideo: { dir: VID_DIR, size: { width: 1280, height: 780 } },
  });
  const vidPage = await vidCtx.newPage();
  await loginStudent(vidPage);
  await vidPage.goto(`${BASE_URL}/integral-ai`, { waitUntil: "networkidle" });
  await vidPage.waitForTimeout(600);
  await sendPromptAndWait(vidPage, "Sir sin²x + cos²x = 1 wenne kohomada? Mata unit circle ekakin pennanna.", { newChat: true });
  const slider = vidPage.locator('input[aria-label="Unit circle angle"]');
  if (await slider.isVisible().catch(() => false)) {
    await slider.fill("60");
    await vidPage.waitForTimeout(700);
    await slider.fill("135");
    await vidPage.waitForTimeout(700);
  }
  const rawVideoPath = await vidPage.video()?.path();
  await vidCtx.close();
  const finalVidPath = path.join(VID_DIR, "sinhala-singlish-tutor-demo.webm");
  if (rawVideoPath && fs.existsSync(rawVideoPath)) {
    fs.copyFileSync(rawVideoPath, finalVidPath);
    if (rawVideoPath !== finalVidPath) fs.unlinkSync(rawVideoPath);
    console.log(`  Saved browser demo video: ${finalVidPath}`);
  }

  await browser.close();

  // Compute summary metrics & write verbatim UTF-8 human review report
  const allTurns = reportItems.flatMap((x) => x.turns);
  const avgLatency = Math.round(allTurns.reduce((s, x) => s + x.elapsedMs, 0) / Math.max(1, allTurns.length));
  const totalCjk = allTurns.reduce((s, x) => s + (x.cjkChars || 0), 0);
  const qualityPasses = allTurns.filter((x) => x.qualityOk).length;
  const totalRamMb = Math.round(os.totalmem() / (1024 * 1024));
  const usedRamMb = totalRamMb - Math.round(os.freemem() / (1024 * 1024));

  const mdLines = [
    "# Sprint 03.4B — Actual Generated Sinhala & Singlish Responses for Human Review (Tests 01–12)",
    "",
    `Generated: ${new Date().toISOString()}`,
    `Preview Server: ${BASE_URL}`,
    `Local Models: Math Reasoning = \`qwen3:4b-instruct-2507-q4_K_M\` (GPU Ollama, Apache 2.0) | Sinhala NMT = \`madlad400-3b-mt-ct2-int8\` (CPU CTranslate2 INT8, Apache 2.0) | Singlish = \`gemma3:4b\` (GPU Ollama, Gemma Terms) — $0.00 local`,
    "",
    "## Measured Live Run Telemetry",
    "",
    `- **Acceptance Tests Executed:** ${reportItems.length} tests (${allTurns.length} total conversational turns)`,
    `- **Automated Structural/Script Quality Gate:** ${qualityPasses}/${allTurns.length} turns passed (checks CJK/unrelated script absence, valid Sinhala Unicode, repetition absence, known bad terminology absence, and numeric/equation preservation — does **NOT** replace human native-Sinhala review!)`,
    `- **Unexpected CJK/Chinese Characters:** ${totalCjk}`,
    `- **Average End-to-End Turn Latency:** ${avgLatency} ms`,
    `- **Peak Measured GPU VRAM:** ${peakVramMiB} MiB / 6141 MiB (RTX 4050)`,
    `- **System RAM Observed:** ${usedRamMb} MB / ${totalRamMb} MB`,
    `- **Mobile 390px Horizontal Overflow:** ${mobOverflow ? "YES (investigate)" : "NO (0 px overflow)"}`,
    `- **Browser Console Page Errors:** ${consoleErrors.length}`,
    "",
    "---",
    "",
  ];

  for (const item of reportItems) {
    mdLines.push(`## ${item.id}`, "");
    item.turns.forEach((tr, idx) => {
      mdLines.push(
        `### Turn ${idx + 1}`,
        `**Student Prompt:**`,
        "```text",
        tr.prompt,
        "```",
        "",
        `- **Model Used:** \`${tr.modelUsed}\` | **Response Language:** \`${tr.language}\` | **Verification:** \`${tr.verificationStatus}\` | **Diagram:** \`${tr.diagramKind || "none"}\` | **Latency:** ${tr.elapsedMs} ms (TTFT ${tr.ttftMs} ms, ${tr.tokensPerSec} t/s)`,
        `- **Automated Script/Structure Check:** ${tr.qualityOk ? "PASS" : `FLAGGED (${tr.qualityIssues.join("; ")})`} · Sinhala chars: ${tr.sinhalaChars} · CJK chars: ${tr.cjkChars}`,
        "",
        "**Actual Model-Generated Response (Verbatim UTF-8):**",
        "",
        tr.rawContent,
        "",
        "---",
        "",
      );
    });
  }

  fs.writeFileSync(REVIEW_REPORT_PATH, mdLines.join("\n"), "utf8");
  console.log(`\nFull verbatim UTF-8 review report saved to: ${REVIEW_REPORT_PATH}`);
  console.log(`Summary: ${qualityPasses}/${allTurns.length} automated quality passes | ${totalCjk} CJK chars | avg ${avgLatency}ms | peak VRAM ${peakVramMiB} MiB | pageErrors=${consoleErrors.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
