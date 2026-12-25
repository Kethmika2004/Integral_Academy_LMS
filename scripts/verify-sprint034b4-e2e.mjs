// Sprint 03.4B.4 — Real End-to-End Browser Verification Suite (Tests A through M)
// Phase A: Real browser tests A (Owner Groq + Student Local Fixed), B, C, D, E+F (Multi-turn + Graph), G (Retry Dedup), K (Rapid Submit Dedup), L (Minor Protection), M (Refresh Survival)
// Phase B: Post-Server-Restart persistence test J + Admin Providers & Failure Diagnostics verification

import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as OTPAuth from "otpauth";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const PHASE = process.argv[2] || "A";
const BASE = "http://127.0.0.1:4173";
const SHOTS = "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9/screenshots-sprint034b4";
const STATE_FILE = resolve(process.cwd(), "scratch", "sprint034b4-e2e-results.json");
mkdirSync(SHOTS, { recursive: true });
mkdirSync(resolve(process.cwd(), "scratch"), { recursive: true });

const EXACT_SINHALA_PROMPT = `මට අවකලනය ගැන කිසිම අවබෝධයක් නැහැ.
මම පළවෙනි වතාවට අවකලනය ඉගෙන ගන්න
ළමයෙක් කියලා හිතලා, එදිනෙදා ජීවිතයේ
උදාහරණයක් භාවිතයෙන් අවකලනය කියන්නේ
මොකක්ද කියලා සරලව පැහැදිලි කරන්න.

ගණිත සූත්‍රවලට යන්න කලින් මට ඒකේ
මූලික සංකල්පය තේරුම් කරලා දෙන්න.`;

async function loginOwnerCookies() {
  const benchLogin = "IA-BENCH-OWNER";
  const benchPass = "BenchOwner#2026!";
  const benchSecret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  const sql = database();
  try {
    const pw = await passwordHash(benchPass);
    await sql`
      insert into account(login, role, name, email, password, verified, secret, last_step)
      values(${benchLogin}, 'owner', 'Synthetic Benchmark Owner', 'bench-owner@integral.local', ${pw}, true, ${benchSecret}, 0)
      on conflict (login) do update set password = ${pw}, verified = true, secret = ${benchSecret}, last_step = 0, role = 'owner'
    `;
  } finally {
    await sql.end();
  }

  const r1 = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ login: benchLogin, password: benchPass }),
  });
  if (!r1.ok) throw new Error(`Owner login failed: ${r1.status}`);
  const c1 = (r1.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const csrf1 = c1.match(/ia_csrf=([^;]+)/)?.[1] || "";

  const totp = new OTPAuth.TOTP({
    issuer: "Integral Academy",
    label: benchLogin,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(benchSecret),
  });
  const r2 = await fetch(`${BASE}/api/mfa`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: c1, "x-ia-csrf": csrf1, origin: BASE },
    body: JSON.stringify({ code: totp.generate() }),
  });
  if (!r2.ok) throw new Error(`Owner MFA failed: ${r2.status}`);
  const c2 = (r2.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const csrf2 = c2.match(/ia_csrf=([^;]+)/)?.[1] || "";
  return { cookieHeader: c2, csrf: csrf2 };
}

async function loginStudentCookies() {
  const sql = database();
  const stuLogin = "IA-MINOR-EVAL";
  const stuPass = "MinorEval#2026!";
  try {
    const pw = await passwordHash(stuPass);
    const [row] = await sql`
      insert into account(login, role, name, email, password, verified, secret)
      values(${stuLogin}, 'student', 'Synthetic Under-18 Student', 'minor-eval@integral.local', ${pw}, true, '')
      on conflict (login) do update set password = ${pw}, verified = true, role = 'student'
      returning id
    `;
    await sql`
      insert into ai_external_consent(account, consented, disclosure_version, updated_at)
      values(${row.id}, true, '2026-12-25', now())
      on conflict (account) do update set consented = true, updated_at = now()
    `;
  } finally {
    await sql.end();
  }
  const r1 = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ login: stuLogin, password: stuPass }),
  });
  if (!r1.ok) throw new Error(`Student login failed: ${r1.status}`);
  const c = (r1.headers.getSetCookie?.() || []).map((x) => x.split(";")[0]).join("; ");
  const csrf = c.match(/ia_csrf=([^;]+)/)?.[1] || "";
  return { cookieHeader: c, csrf };
}

function toPlaywrightCookies(cookieHeader) {
  return cookieHeader.split(";").map((kv) => {
    const i = kv.indexOf("=");
    return { name: kv.slice(0, i).trim(), value: kv.slice(i + 1).trim(), domain: "127.0.0.1", path: "/" };
  });
}

async function getAdminDashboard(cookieHeader) {
  const res = await fetch(`${BASE}/api/admin-ai-dashboard`, {
    headers: { cookie: cookieHeader, origin: BASE },
  });
  return res.json();
}

async function startFreshChat(page) {
  const newChatBtn = page.locator("button").filter({ hasText: /New chat|නව සංවාදය/i }).first();
  if (await newChatBtn.count()) {
    await newChatBtn.click();
    await page.waitForTimeout(450);
  }
}

async function sendAndAwaitOwnerTurn(page, prompt, expectedPillCountBefore, timeoutMs = 60000) {
  const textarea = page.locator("textarea").first();
  await textarea.fill(prompt);
  const sendBtn = page.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last();
  await sendBtn.click();

  await page.waitForFunction(
    (prevCount) => document.querySelectorAll('[data-testid="integral-ai-diagnostic-pill"]').length > prevCount,
    expectedPillCountBefore,
    { timeout: timeoutMs },
  );
  await page.waitForTimeout(500);
  const pill = page.getByTestId("integral-ai-diagnostic-pill").last();
  const pillText = await pill.innerText();

  const sql = database();
  try {
    const [latest] = await sql`
      select id, thread_id, provider_mode, model_used, latency_ms, ttft_ms, prompt_tokens, tokens_out,
             verification_status, response_status, diagnostics_json, content
      from tutor_turn where role = 'tutor' order by id desc limit 1
    `;
    const turnCounts = await sql`
      select role, count(*)::int as cnt from tutor_turn where thread_id = ${latest.thread_id} group by role
    `;
    return { pillText, latest, turnCounts };
  } finally {
    await sql.end();
  }
}

async function scrollChatBottom(page) {
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("div")) {
      if (d.scrollHeight > d.clientHeight + 60) d.scrollTop = d.scrollHeight;
    }
  });
  await page.waitForTimeout(350);
}

const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};

if (PHASE === "A") {
  const { cookieHeader } = await loginOwnerCookies();
  const dashStart = await getAdminDashboard(cookieHeader);
  const groqStart = dashStart?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
  console.log("=== PHASE A START ===");
  console.log("Mode:", dashStart?.providerDashboard?.provider_mode, "| Source:", dashStart?.providerDashboard?.effective_config?.config_source, "| Groq reqs:", groqStart?.daily_requests);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 }, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.addCookies(toPlaywrightCookies(cookieHeader));
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

  // Open Integral AI workspace
  await page.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  // ── TEST A (Owner — Exact User Sinhala Differentiation Prompt) ───────────────
  console.log("\n[TEST A - Owner] Submitting exact Sinhala differentiation prompt...");
  await startFreshChat(page);
  const resA = await sendAndAwaitOwnerTurn(page, EXACT_SINHALA_PROMPT, 0, 75000);
  await page.getByTestId("integral-ai-diagnostic-pill").last().click();
  await page.getByTestId("integral-ai-diagnostic-details").last().waitFor({ state: "visible", timeout: 5000 });
  const detailsA = await page.getByTestId("integral-ai-diagnostic-details").last().innerText();
  await scrollChatBottom(page);
  await page.screenshot({ path: resolve(SHOTS, "01-testA-owner-exact-sinhala-groq.png") });
  console.log("TEST A Pill:", resA.pillText);
  console.log("TEST A Counts:", JSON.stringify(resA.turnCounts), "| Latency:", resA.latest.latency_ms, "ms | Provider:", resA.latest.provider_mode, "| Status:", resA.latest.response_status);

  // Pace 10s for Groq 8000 TPM budget
  await page.waitForTimeout(10000);

  // ── TEST B (Simple English Math Question) ──────────────────────────────────
  console.log("\n[TEST B] Simple English math question...");
  await startFreshChat(page);
  const resB = await sendAndAwaitOwnerTurn(page, "What is the derivative of f(x) = x^3 + 2x with respect to x?", 0, 60000);
  console.log("TEST B Pill:", resB.pillText, "| Latency:", resB.latest.latency_ms, "ms | Provider:", resB.latest.provider_mode);

  await page.waitForTimeout(8000);

  // ── TEST C (Singlish Mechanics Question) ───────────────────────────────────
  console.log("\n[TEST C] Singlish mechanics question...");
  await startFreshChat(page);
  const resC = await sendAndAwaitOwnerTurn(
    page,
    "Sir, bus ekak ekaparatama brake karama passengers la issarahata yana hethuwa Newton's first law eken saralawa kiyala denna.",
    0,
    60000,
  );
  console.log("TEST C Pill:", resC.pillText, "| Latency:", resC.latest.latency_ms, "ms | Provider:", resC.latest.provider_mode);

  await page.waitForTimeout(10000);

  // ── TEST D (Advanced Integration Question) ─────────────────────────────────
  console.log("\n[TEST D] Advanced integration question...");
  await startFreshChat(page);
  const resD = await sendAndAwaitOwnerTurn(
    page,
    "Evaluate the definite integral ∫₀¹ x e^x dx step by step using integration by parts.",
    0,
    60000,
  );
  console.log("TEST D Pill:", resD.pillText, "| Latency:", resD.latest.latency_ms, "ms | Provider:", resD.latest.provider_mode);

  await page.waitForTimeout(10000);

  // ── TEST E & F (Multi-turn Conversation + Interactive Mathematical Graph) ──
  console.log("\n[TEST E & F] Multi-turn conversation + interactive graph...");
  await startFreshChat(page);
  const resE1 = await sendAndAwaitOwnerTurn(page, "Find the stationary points of f(x) = x^3 - 3x^2 - 9x + 5.", 0, 60000);
  await page.waitForTimeout(9000);
  const resE2 = await sendAndAwaitOwnerTurn(
    page,
    "Now draw its actual mathematical graph using your interactive graphing engine.",
    1,
    60000,
  );
  await scrollChatBottom(page);
  const svgGraphCount = await page.locator("svg").count();
  await page.screenshot({ path: resolve(SHOTS, "03-testEF-multiturn-graph.png") });
  console.log("TEST E1 Pill:", resE1.pillText, "| TEST E2 Pill:", resE2.pillText, "| Thread match:", resE1.latest.thread_id === resE2.latest.thread_id, "| SVGs:", svgGraphCount);

  await page.waitForTimeout(8000);

  // ── TEST K (Rapid Duplicate Submission Prevention) & TEST G (Retry Dedup) & TEST M (Browser Refresh) ──
  console.log("\n[TEST K] Testing rapid triple-click submit deduplication...");
  await startFreshChat(page);
  let streamPostCount = 0;
  const reqListener = (req) => {
    if (req.url().includes("/api/tutor-stream") && req.method() === "POST") streamPostCount++;
  };
  page.on("request", reqListener);

  const textareaK = page.locator("textarea").first();
  await textareaK.fill("Give the exact value of d/dx(sin x) at x = 0.");
  const sendBtnK = page.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last();
  // Fire 3 rapid clicks synchronously in browser to try to trigger duplicate submission!
  await sendBtnK.evaluate((el) => {
    el.click();
    el.click();
    el.click();
  });
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="integral-ai-diagnostic-pill"]').length >= 1,
    { timeout: 60000 },
  );
  await page.waitForTimeout(500);
  page.off("request", reqListener);

  const sqlCheckK = database();
  const [turnK] = await sqlCheckK`
    select id, thread_id, provider_mode, model_used, latency_ms, content from tutor_turn where role = 'tutor' order by id desc limit 1
  `;
  const countsK = await sqlCheckK`
    select role, count(*)::int as cnt from tutor_turn where thread_id = ${turnK.thread_id} group by role
  `;
  console.log("TEST K | Network POST /api/tutor-stream count:", streamPostCount, "| DB counts:", JSON.stringify(countsK));
  if (streamPostCount !== 1) throw new Error(`TEST K FAILED: Expected 1 POST request on rapid triple-click, got ${streamPostCount}`);

  // ── TEST G (Retry / Regenerate without duplicating user message!) ──────────
  console.log("\n[TEST G] Clicking Regenerate/Retry on existing thread and verifying ZERO duplicate user messages...");
  await page.waitForTimeout(8000);
  const regenBtn = page.locator('button[title*="Regenerate"], button[title*="නැවත"]').last();
  await regenBtn.click();
  // Wait for busy to start & finish (new turn id > turnK.id)
  await page.waitForTimeout(1500);
  await page.waitForFunction(
    () => !document.querySelector('button[aria-label*="Stop"], button[title*="Stop"]'),
    { timeout: 60000 },
  ).catch(() => {});
  await page.waitForTimeout(3000);
  // Wait until DB has a newer tutor turn in the same thread
  let retriedTurn = null;
  for (let i = 0; i < 30; i++) {
    const [latest] = await sqlCheckK`
      select id, thread_id, provider_mode, model_used, latency_ms, diagnostics_json, content
      from tutor_turn where thread_id = ${turnK.thread_id} and role = 'tutor' order by id desc limit 1
    `;
    if (latest && latest.id !== turnK.id) {
      retriedTurn = latest;
      break;
    }
    await page.waitForTimeout(1000);
  }
  const countsG = await sqlCheckK`
    select role, count(*)::int as cnt from tutor_turn where thread_id = ${turnK.thread_id} group by role
  `;
  await sqlCheckK.end();
  const stuCountG = countsG.find((r) => r.role === "student")?.cnt ?? 0;
  const tutCountG = countsG.find((r) => r.role === "tutor")?.cnt ?? 0;
  console.log("TEST G | Old turn id:", turnK.id, "-> New turn id:", retriedTurn?.id, "| Student turns:", stuCountG, "| Tutor turns:", tutCountG);
  if (stuCountG !== 1 || tutCountG !== 1) {
    throw new Error(`TEST G FAILED: Expected 1 student & 1 tutor turn after retry, got stu=${stuCountG}, tut=${tutCountG}`);
  }

  // ── TEST M (Browser Refresh Survival) ──────────────────────────────────────
  console.log("\n[TEST M] Reloading browser page to verify history + diagnostics persist cleanly...");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  // Click the most recent thread in sidebar if not already active
  const pillsAfterReload = await page.getByTestId("integral-ai-diagnostic-pill").count();
  if (pillsAfterReload === 0) {
    const firstThread = page.locator("aside button").filter({ hasText: /sin x|d\/dx/i }).first();
    if (await firstThread.count()) {
      await firstThread.click();
      await page.waitForTimeout(800);
    }
  }
  const pillsM = await page.getByTestId("integral-ai-diagnostic-pill").count();
  if (pillsM > 0) {
    await page.getByTestId("integral-ai-diagnostic-pill").last().click();
    await page.waitForTimeout(300);
  }
  await scrollChatBottom(page);
  await page.screenshot({ path: resolve(SHOTS, "04-testGKM-retry-dedup-and-refresh.png") });
  console.log("TEST M | Diagnostic pills visible after hard reload:", pillsM);
  await ctx.close();

  // ── TEST A-LOCAL & TEST L (Synthetic Under-18 Student — Exact Sinhala Prompt on Local Fallback!) ──
  console.log("\n[TEST A-LOCAL & TEST L] Testing exact user Sinhala prompt on under-18 student account (MUST stay local & SUCCEED without NMT_ERROR)...");
  const dashBeforeStudent = await getAdminDashboard(cookieHeader);
  const groqBeforeStudent = dashBeforeStudent?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;

  const stu = await loginStudentCookies();
  const stuCtx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  await stuCtx.addCookies(toPlaywrightCookies(stu.cookieHeader));
  const stuPage = await stuCtx.newPage();
  await stuPage.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await stuPage.waitForTimeout(800);
  await startFreshChat(stuPage);
  await stuPage.locator("textarea").first().fill(EXACT_SINHALA_PROMPT);
  const stuStart = Date.now();
  await stuPage.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last().click();

  // Wait up to 150s for local Ollama + NMT / Gemma GPU fallback to finish
  await stuPage.waitForFunction(
    () => document.querySelectorAll('[data-testid="integral-ai-copy-btn"]').length >= 1,
    null,
    { timeout: 150000 },
  );
  const stuElapsedMs = Date.now() - stuStart;
  await stuPage.waitForTimeout(600);
  const stuDiagPills = await stuPage.getByTestId("integral-ai-diagnostic-pill").count();
  const stuErrorNotice = await stuPage.locator("text=මෙම පිළිතුර සම්පූර්ණ කළ නොහැකි විය").count();
  await scrollChatBottom(stuPage);
  await stuPage.screenshot({ path: resolve(SHOTS, "02-testA-student-local-fallback-fixed.png") });
  await stuCtx.close();

  const sqlStu = database();
  const [stuTurn] = await sqlStu`
    select id, thread_id, provider_mode, model_used, latency_ms, response_status, diagnostics_json, content
    from tutor_turn where role = 'tutor' order by id desc limit 1
  `;
  const stuCounts = await sqlStu`
    select role, count(*)::int as cnt from tutor_turn where thread_id = ${stuTurn.thread_id} group by role
  `;
  await sqlStu.end();

  const dashAfterStudent = await getAdminDashboard(cookieHeader);
  const groqAfterStudent = dashAfterStudent?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;
  console.log(
    "TEST A-LOCAL / L | Elapsed:",
    stuElapsedMs,
    "ms | Provider:",
    stuTurn.provider_mode,
    "| Model:",
    stuTurn.model_used,
    "| Status:",
    stuTurn.response_status,
    "| DiagPillsVisibleToStudent:",
    stuDiagPills,
    "| ErrorBannerCount:",
    stuErrorNotice,
    "| GroqUnchanged:",
    groqBeforeStudent === groqAfterStudent,
    "| ContentChars:",
    (stuTurn.content || "").length,
  );
  if (stuDiagPills !== 0) throw new Error(`TEST L FAILED: Student saw ${stuDiagPills} admin diagnostic pills!`);
  if (groqAfterStudent !== groqBeforeStudent) throw new Error("TEST L FAILED: Under-18 student triggered Groq Free!");
  if (stuErrorNotice > 0 || stuTurn.response_status === "error") {
    throw new Error(`TEST A-LOCAL FAILED: Student local fallback still failed with status=${stuTurn.response_status}!`);
  }

  state.phaseA = {
    startedAt: new Date().toISOString(),
    modeStart: dashStart?.providerDashboard?.provider_mode,
    configSource: dashStart?.providerDashboard?.effective_config?.config_source,
    groqStart: groqStart?.daily_requests ?? 0,
    groqEnd: groqAfterStudent,
    liveRateLimits: dashAfterStudent?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.live_rate_limits || null,
    spendUsd: dashAfterStudent?.providerDashboard?.monetary_expenditure_usd ?? 0,
    consoleErrors,
    testA_owner: {
      pillText: resA.pillText,
      detailsText: detailsA,
      turnCounts: resA.turnCounts,
      turn: resA.latest,
    },
    testA_student_local_L: {
      elapsedMs: stuElapsedMs,
      provider_mode: stuTurn.provider_mode,
      model_used: stuTurn.model_used,
      response_status: stuTurn.response_status,
      diagnostics_hidden_to_student: stuDiagPills === 0,
      groq_requests_unchanged: groqBeforeStudent === groqAfterStudent,
      turnCounts: stuCounts,
      diagnostics_persisted_in_db: stuTurn.diagnostics_json,
      contentPreview: (stuTurn.content || "").slice(0, 600),
      contentLength: (stuTurn.content || "").length,
    },
    testB: { pill: resB.pillText, provider: resB.latest.provider_mode, model: resB.latest.model_used, latencyMs: resB.latest.latency_ms, preview: (resB.latest.content || "").slice(0, 260) },
    testC: { pill: resC.pillText, provider: resC.latest.provider_mode, model: resC.latest.model_used, latencyMs: resC.latest.latency_ms, preview: (resC.latest.content || "").slice(0, 260) },
    testD: { pill: resD.pillText, provider: resD.latest.provider_mode, model: resD.latest.model_used, latencyMs: resD.latest.latency_ms, preview: (resD.latest.content || "").slice(0, 260) },
    testEF: {
      sameThread: resE1.latest.thread_id === resE2.latest.thread_id,
      turn1Pill: resE1.pillText,
      turn2Pill: resE2.pillText,
      svgGraphCount,
      turn2Provider: resE2.latest.provider_mode,
      turn2LatencyMs: resE2.latest.latency_ms,
    },
    testK_rapidDedup: { streamPostCount, dbCounts: countsK },
    testG_retryDedup: { oldTurnId: turnK.id, newTurnId: retriedTurn?.id, studentTurns: stuCountG, tutorTurns: tutCountG },
    testM_refresh: { pillsVisibleAfterReload: pillsM },
  };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  await browser.close();
  console.log("\n=== PHASE A COMPLETE! ===");
} else if (PHASE === "A2") {
  // Run Test M (Browser Refresh on existing thread #181) + Test A-Local & L (Under-18 student exact Sinhala prompt)
  // Zero extra Groq quota spent!
  const { cookieHeader } = await loginOwnerCookies();
  const dashBeforeStudent = await getAdminDashboard(cookieHeader);
  const groqBeforeStudent = dashBeforeStudent?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;

  const browser = await chromium.launch({ channel: "chrome", headless: true });

  // 1. TEST M — Browser Refresh Survival on existing thread
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  await ctx.addCookies(toPlaywrightCookies(cookieHeader));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  // Click the latest saved thread in the sidebar
  const threadBtn = page.locator("aside button").filter({ hasText: /Give the exact value|sin x|මට අවකලනය/i }).first();
  if (await threadBtn.count()) {
    await threadBtn.click();
    await page.waitForTimeout(900);
  }
  const pillsBeforeReload = await page.getByTestId("integral-ai-diagnostic-pill").count();
  // Hard reload browser!
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  // Re-select the same thread after reload if workspace starts on New Chat
  let pillsAfterReload = await page.getByTestId("integral-ai-diagnostic-pill").count();
  if (pillsAfterReload === 0) {
    const threadBtnAfter = page.locator("aside button").filter({ hasText: /Give the exact value|sin x|මට අවකලනය/i }).first();
    if (await threadBtnAfter.count()) {
      await threadBtnAfter.click();
      await page.waitForTimeout(900);
      pillsAfterReload = await page.getByTestId("integral-ai-diagnostic-pill").count();
    }
  }
  if (pillsAfterReload > 0) {
    await page.getByTestId("integral-ai-diagnostic-pill").last().click();
    await page.waitForTimeout(400);
  }
  await scrollChatBottom(page);
  await page.screenshot({ path: resolve(SHOTS, "04-testGKM-retry-dedup-and-refresh.png") });
  console.log("TEST M | Pills before reload:", pillsBeforeReload, "| Pills after reload:", pillsAfterReload);
  await ctx.close();

  // 2. TEST A-LOCAL & TEST L — Under-18 Student exact user Sinhala prompt on local GPU fallback!
  const stu = await loginStudentCookies();
  const stuCtx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  await stuCtx.addCookies(toPlaywrightCookies(stu.cookieHeader));
  const stuPage = await stuCtx.newPage();
  await stuPage.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await stuPage.waitForTimeout(800);
  await startFreshChat(stuPage);
  await stuPage.locator("textarea").first().fill(EXACT_SINHALA_PROMPT);
  const stuStart = Date.now();
  await stuPage.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last().click();

  await stuPage.waitForFunction(
    () => document.querySelectorAll('[data-testid="integral-ai-copy-btn"]').length >= 1,
    null,
    { timeout: 150000 },
  );
  const stuElapsedMs = Date.now() - stuStart;
  await stuPage.waitForTimeout(700);
  const stuDiagPills = await stuPage.getByTestId("integral-ai-diagnostic-pill").count();
  const stuErrorNotice = await stuPage.locator("text=මෙම පිළිතුර සම්පූර්ණ කළ නොහැකි විය").count();
  await scrollChatBottom(stuPage);
  await stuPage.screenshot({ path: resolve(SHOTS, "02-testA-student-local-fallback-fixed.png") });
  await stuCtx.close();
  await browser.close();

  const sqlStu = database();
  const [stuTurn] = await sqlStu`
    select id, thread_id, provider_mode, model_used, latency_ms, response_status, diagnostics_json, content
    from tutor_turn where role = 'tutor' order by id desc limit 1
  `;
  const stuCounts = await sqlStu`
    select role, count(*)::int as cnt from tutor_turn where thread_id = ${stuTurn.thread_id} group by role
  `;
  await sqlStu.end();

  const dashAfterStudent = await getAdminDashboard(cookieHeader);
  const groqAfterStudent = dashAfterStudent?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;
  console.log(
    "TEST A-LOCAL / L | Elapsed:",
    stuElapsedMs,
    "ms | Provider:",
    stuTurn.provider_mode,
    "| Model:",
    stuTurn.model_used,
    "| Status:",
    stuTurn.response_status,
    "| DiagPillsVisibleToStudent:",
    stuDiagPills,
    "| ErrorBannerCount:",
    stuErrorNotice,
    "| GroqUnchanged:",
    groqBeforeStudent === groqAfterStudent,
    "| ContentChars:",
    (stuTurn.content || "").length,
    "| TurnCounts:",
    JSON.stringify(stuCounts),
  );
  if (stuDiagPills !== 0) throw new Error(`TEST L FAILED: Student saw ${stuDiagPills} admin diagnostic pills!`);
  if (groqAfterStudent !== groqBeforeStudent) throw new Error("TEST L FAILED: Under-18 student triggered Groq Free!");
  if (stuErrorNotice > 0 || stuTurn.response_status === "error") {
    throw new Error(`TEST A-LOCAL FAILED: Student local fallback failed with status=${stuTurn.response_status}!`);
  }

  state.phaseA2 = {
    testM_refresh: { pillsBeforeReload, pillsAfterReload },
    testA_student_local_L: {
      elapsedMs: stuElapsedMs,
      turnId: stuTurn.id,
      threadId: stuTurn.thread_id,
      provider_mode: stuTurn.provider_mode,
      model_used: stuTurn.model_used,
      latency_ms: stuTurn.latency_ms,
      response_status: stuTurn.response_status,
      diagnostics_hidden_to_student: stuDiagPills === 0,
      groq_requests_unchanged: groqBeforeStudent === groqAfterStudent,
      turnCounts: stuCounts,
      diagnostics_persisted_in_db: stuTurn.diagnostics_json,
      contentPreview: (stuTurn.content || "").slice(0, 600),
      contentLength: (stuTurn.content || "").length,
    },
  };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  console.log("\n=== PHASE A2 COMPLETE! ===");
} else if (PHASE === "B") {
  // ── TEST J (Post-Server-Restart Persistence Verification) ──────────────────
  const { cookieHeader } = await loginOwnerCookies();
  const dash = await getAdminDashboard(cookieHeader);
  const groq = dash?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
  console.log("=== PHASE B (POST-RESTART TEST J) ===");
  console.log("Persisted mode:", dash?.providerDashboard?.provider_mode, "| Source:", dash?.providerDashboard?.effective_config?.config_source, "| Groq reqs:", groq?.daily_requests, "| Spend:", dash?.providerDashboard?.monetary_expenditure_usd);
  if (dash?.providerDashboard?.provider_mode !== "auto_free_hybrid") {
    throw new Error(`TEST J FAILED: Expected auto_free_hybrid after restart, got ${dash?.providerDashboard?.provider_mode}`);
  }

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  await ctx.addCookies(toPlaywrightCookies(cookieHeader));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.locator("button").filter({ hasText: /AI Providers & Usage/i }).first().click();
  await page.waitForTimeout(600);
  await page.locator("#integral-ai-admin").first().screenshot({ path: resolve(SHOTS, "05-testJ-post-restart-admin.png") });
  await browser.close();

  state.phaseB = {
    persistedMode: dash?.providerDashboard?.provider_mode,
    configSource: dash?.providerDashboard?.effective_config?.config_source,
    groqDailyRequests: groq?.daily_requests ?? 0,
    liveRateLimits: groq?.live_rate_limits || null,
    spendUsd: dash?.providerDashboard?.monetary_expenditure_usd ?? 0,
  };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  console.log("=== PHASE B COMPLETE! ===");
}
