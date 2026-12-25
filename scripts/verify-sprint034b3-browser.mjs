// Sprint 03.4B.3 — Live Browser Verification Script (Phase A: Pre-Restart, Phase B: Post-Restart + Minor Block)
// Uses REAL Chrome via Playwright on the normal http://127.0.0.1:4173/ UI — ZERO override flags!

import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as OTPAuth from "otpauth";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const PHASE = process.argv[2] || "A";
const BASE = "http://127.0.0.1:4173";
const SHOTS = "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9/screenshots-sprint034b3";
const STATE_FILE = resolve(process.cwd(), "scratch", "sprint034b3-verify-state.json");
mkdirSync(SHOTS, { recursive: true });
mkdirSync(resolve(process.cwd(), "scratch"), { recursive: true });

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
    // Even WITH student external consent enabled, Groq 18+ restriction MUST keep this student local!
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

const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};

if (PHASE === "A") {
  const { cookieHeader } = await loginOwnerCookies();
  const dashBefore = await getAdminDashboard(cookieHeader);
  const groqBefore = dashBefore?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
  console.log("PHASE A — Before test | mode:", dashBefore?.providerDashboard?.provider_mode, "| source:", dashBefore?.providerDashboard?.effective_config?.config_source, "| groq reqs:", groqBefore?.daily_requests);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 }, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.addCookies(toPlaywrightCookies(cookieHeader));
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

  // 1. Open Admin -> AI Providers & Usage and click Test Connection
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.locator("button").filter({ hasText: /AI Providers & Usage/i }).first().click();
  await page.waitForTimeout(600);
  await page.getByTestId("admin-provider-test-conn-btn").click();
  await page.getByTestId("admin-provider-conn-result").waitFor({ state: "visible", timeout: 20000 });
  const connText = await page.getByTestId("admin-provider-conn-result").innerText();
  console.log("Admin Test Connection:", connText.replace(/\s+/g, " "));
  const aiPanel = page.locator("#integral-ai-admin").first();
  await aiPanel.screenshot({ path: resolve(SHOTS, "01-admin-providers-controls-and-test.png") });

  // 2. Open normal Integral AI workspace and submit the EXACT required Sinhala differentiation prompt
  await page.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const newChatBtn = page.locator("button").filter({ hasText: /New chat|නව සංවාදය/i }).first();
  if (await newChatBtn.count()) {
    await newChatBtn.click();
    await page.waitForTimeout(400);
  }
  const exactPrompt = `මට අවකලනය ගැන කිසිම අවබෝධයක් නැහැ.\nමම පළවෙනි වතාවට අවකලනය ඉගෙන ගන්න\nළමයෙක් කියලා හිතලා, එදිනෙදා ජීවිතයේ\nඋදාහරණයක් භාවිතයෙන් අවකලනය කියන්නේ\nමොකක්ද කියලා සරලව පැහැදිලි කරන්න.`;
  const textarea = page.locator("textarea").first();
  await textarea.fill(exactPrompt);
  const sendBtn = page.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last();
  await sendBtn.click();

  // Wait until response completes and diagnostic pill appears!
  await page.getByTestId("integral-ai-diagnostic-pill").last().waitFor({ state: "visible", timeout: 45000 });
  await page.waitForTimeout(600);

  const pillText = await page.getByTestId("integral-ai-diagnostic-pill").last().innerText();
  console.log("Diagnostic Pill (Phase A):", pillText);
  // Expand diagnostics
  await page.getByTestId("integral-ai-diagnostic-pill").last().click();
  await page.getByTestId("integral-ai-diagnostic-details").last().waitFor({ state: "visible", timeout: 5000 });
  const detailsText = await page.getByTestId("integral-ai-diagnostic-details").last().innerText();
  console.log("Diagnostic Details (Phase A):", detailsText.replace(/\s+/g, " "));

  // Test Copy button & verify clipboard preserves content
  await page.getByTestId("integral-ai-copy-btn").last().click();
  await page.waitForTimeout(300);
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  console.log("Copied length:", clipboardText.length);

  // Scroll cleanly & capture screenshot
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("div")) {
      if (d.scrollHeight > d.clientHeight + 60) d.scrollTop = d.scrollHeight;
    }
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(SHOTS, "02-normal-workspace-differentiation-sinhala.png") });

  // Also grab full verbatim turn from DB for exact report
  const sql = database();
  const [latestTurn] = await sql`
    select id, thread_id, provider_mode, model_used, latency_ms, ttft_ms, prompt_tokens, tokens_out, verification_status, diagnostics_json, content
    from tutor_turn where role = 'tutor' order by id desc limit 1
  `;
  await sql.end();

  const dashAfter = await getAdminDashboard(cookieHeader);
  const groqAfter = dashAfter?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
  console.log("PHASE A — After test | groq reqs:", groqAfter?.daily_requests, "| spend:", dashAfter?.providerDashboard?.monetary_expenditure_usd, "| consoleErrors:", consoleErrors.length);

  state.phaseA = {
    modeBefore: dashBefore?.providerDashboard?.provider_mode,
    configSource: dashBefore?.providerDashboard?.effective_config?.config_source,
    groqRequestsBefore: groqBefore?.daily_requests ?? 0,
    groqRequestsAfter: groqAfter?.daily_requests ?? 0,
    spendUsd: dashAfter?.providerDashboard?.monetary_expenditure_usd ?? 0,
    liveRateLimits: groqAfter?.live_rate_limits || null,
    connText,
    pillText,
    detailsText,
    copiedLength: clipboardText.length,
    consoleErrors,
    turn: latestTurn,
  };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  await browser.close();
  console.log("PHASE A COMPLETE!");
} else if (PHASE === "B") {
  const { cookieHeader } = await loginOwnerCookies();
  const dashAfterRestart = await getAdminDashboard(cookieHeader);
  const groqBeforeB = dashAfterRestart?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
  console.log("PHASE B (POST-RESTART) | mode:", dashAfterRestart?.providerDashboard?.provider_mode, "| source:", dashAfterRestart?.providerDashboard?.effective_config?.config_source, "| groq reqs:", groqBeforeB?.daily_requests);
  if (dashAfterRestart?.providerDashboard?.provider_mode !== "auto_free_hybrid") {
    throw new Error(`Persistence FAILED after restart! Got mode=${dashAfterRestart?.providerDashboard?.provider_mode}`);
  }

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  await ctx.addCookies(toPlaywrightCookies(cookieHeader));
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

  // 1. Ask an unseen Sinhala question via normal browser UI after full server restart!
  await page.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const newChatBtn = page.locator("button").filter({ hasText: /New chat|නව සංවාදය/i }).first();
  if (await newChatBtn.count()) {
    await newChatBtn.click();
    await page.waitForTimeout(400);
  }
  const unseenPrompt = "අනුකලනය (integration) කියන්නේ අවකලනයේ ප්‍රතිවිරුද්ධ ක්‍රියාවලිය කියන්නේ ඇයි? එදිනෙදා ජීවිතයේ සරල උදාහරණයකින් පැහැදිලි කරන්න.";
  await page.locator("textarea").first().fill(unseenPrompt);
  await page.locator('button[type="submit"], button[aria-label*="Send"], button[title*="Send"]').last().click();

  await page.getByTestId("integral-ai-diagnostic-pill").last().waitFor({ state: "visible", timeout: 45000 });
  await page.waitForTimeout(500);
  const pillB = await page.getByTestId("integral-ai-diagnostic-pill").last().innerText();
  await page.getByTestId("integral-ai-diagnostic-pill").last().click();
  await page.getByTestId("integral-ai-diagnostic-details").last().waitFor({ state: "visible", timeout: 5000 });
  const detailsB = await page.getByTestId("integral-ai-diagnostic-details").last().innerText();
  console.log("Diagnostic Pill (Phase B unseen post-restart):", pillB);
  console.log("Diagnostic Details (Phase B):", detailsB.replace(/\s+/g, " "));

  await page.evaluate(() => {
    for (const d of document.querySelectorAll("div")) {
      if (d.scrollHeight > d.clientHeight + 60) d.scrollTop = d.scrollHeight;
    }
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(SHOTS, "03-post-restart-unseen-sinhala-groq.png") });

  const sql = database();
  const [unseenTurn] = await sql`
    select id, thread_id, provider_mode, model_used, latency_ms, ttft_ms, prompt_tokens, tokens_out, verification_status, diagnostics_json, content
    from tutor_turn where role = 'tutor' order by id desc limit 1
  `;

  // 2. Capture post-restart Admin AI Providers & Usage screenshot
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.locator("button").filter({ hasText: /AI Providers & Usage/i }).first().click();
  await page.waitForTimeout(600);
  await page.locator("#integral-ai-admin").first().screenshot({ path: resolve(SHOTS, "04-admin-providers-post-restart-usage.png") });
  await ctx.close();

  // 3. Test synthetic under-18 student account via real /api/tutor-stream -> confirm Groq external routing BLOCKED & diagnostics === null!
  const stu = await loginStudentCookies();
  const dashBeforeMinor = await getAdminDashboard(cookieHeader);
  const groqBeforeMinor = dashBeforeMinor?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;

  const resStu = await fetch(`${BASE}/api/tutor-stream`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: stu.cookieHeader, "x-ia-csrf": stu.csrf, origin: BASE },
    body: JSON.stringify({ prompt: "Hi", language: "en", is_temporary: true }),
  });
  const sseText = await resStu.text();
  let minorDone = null;
  for (const line of sseText.split(/\r?\n/)) {
    if (line.startsWith("data:") && line.includes('"turn"')) {
      try {
        const parsed = JSON.parse(line.slice(5).trim());
        if (parsed?.turn) minorDone = parsed.turn;
      } catch {
        // ignore
      }
    }
  }
  const dashAfterMinor = await getAdminDashboard(cookieHeader);
  const groqAfterMinor = dashAfterMinor?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.daily_requests ?? 0;
  const [minorEv] = await sql`
    select provider_id, model, route_reason, created_at from ai_provider_event order by id desc limit 1
  `;
  await sql.end();

  console.log("MINOR CHECK | provider_mode:", minorDone?.provider_mode, "| diagnostics_hidden:", minorDone?.diagnostics === null, "| groq_reqs_unchanged:", groqBeforeMinor === groqAfterMinor, "| event:", JSON.stringify(minorEv));
  if (minorDone?.provider_mode === "groq_free" || groqAfterMinor !== groqBeforeMinor || minorDone?.diagnostics !== null) {
    throw new Error("Minor protection or admin-only diagnostic restriction FAILED!");
  }

  state.phaseB = {
    persistedMode: dashAfterRestart?.providerDashboard?.provider_mode,
    persistedConfigSource: dashAfterRestart?.providerDashboard?.effective_config?.config_source,
    groqRequestsBeforeB: groqBeforeB?.daily_requests ?? 0,
    groqRequestsAfterB: groqAfterMinor,
    liveRateLimits: dashAfterMinor?.providerDashboard?.providers?.find((p) => p.id === "groq_free")?.live_rate_limits || null,
    spendUsd: dashAfterMinor?.providerDashboard?.monetary_expenditure_usd ?? 0,
    pillB,
    detailsB,
    consoleErrors,
    unseenTurn,
    minorCheck: {
      provider_mode: minorDone?.provider_mode,
      model_used: minorDone?.model_used,
      diagnostics_hidden_for_student: minorDone?.diagnostics === null,
      groq_requests_unchanged: groqBeforeMinor === groqAfterMinor,
      last_event: minorEv,
    },
  };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  await browser.close();
  console.log("PHASE B COMPLETE!");
}
