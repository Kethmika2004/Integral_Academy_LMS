// Sprint 03.4B.2 — Live End-to-End Acceptance Suite (TESTS 01–09) + Playwright Visual Verification
// Runs ALL 16 acceptance prompts through the real Integral AI server (http://127.0.0.1:4173/api/tutor-stream)
// as the owner account (synthetic benchmark testing only — zero private student records sent externally).
// Captures FULL verbatim responses, exact model/provider IDs, TTFT, total latency, tokens, verification status,
// live Groq rate-limit headers, and crisp Playwright screenshots of the rendered app & Admin dashboard.

import "../server/env-loader.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as OTPAuth from "otpauth";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const BASE = "http://127.0.0.1:4173";
const ARTIFACT_SHOTS = "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9/screenshots-sprint034b2";
mkdirSync(ARTIFACT_SHOTS, { recursive: true });
mkdirSync(resolve(process.cwd(), "scratch"), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getOwnerCookieAndCsrf() {
  const sql = database();
  const benchLogin = "IA-BENCH-OWNER";
  const benchPass = "BenchOwner#2026!";
  const benchSecret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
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

  const loginRes = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({
      login: benchLogin,
      password: benchPass,
    }),
  });
  if (!loginRes.ok) {
    throw new Error(`Owner login failed HTTP ${loginRes.status}: ${await loginRes.text()}`);
  }
  const setCookies1 = loginRes.headers.getSetCookie?.() || [];
  const pendingCookie = setCookies1.map((c) => c.split(";")[0]).join("; ");
  const pendingCsrf = pendingCookie.match(/ia_csrf=([^;]+)/)?.[1] || "";

  const totp = new OTPAuth.TOTP({
    issuer: "Integral Academy",
    label: benchLogin,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(benchSecret),
  });
  const code = totp.generate();

  const mfaRes = await fetch(`${BASE}/api/mfa`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: pendingCookie,
      "x-ia-csrf": pendingCsrf,
      origin: BASE,
    },
    body: JSON.stringify({ code }),
  });
  if (!mfaRes.ok) {
    throw new Error(`Owner MFA failed HTTP ${mfaRes.status}: ${await mfaRes.text()}`);
  }
  const setCookies2 = mfaRes.headers.getSetCookie?.() || [];
  const cookieHeader = setCookies2.map((c) => c.split(";")[0]).join("; ");
  const csrf = cookieHeader.match(/ia_csrf=([^;]+)/)?.[1] || "";
  return { cookieHeader, csrf, totpCode: code };
}

async function apiCall(cookieHeader, csrf, path, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader,
      "x-ia-csrf": csrf,
      origin: BASE,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`POST ${path} HTTP ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

async function runTutorStream(cookieHeader, csrf, body) {
  const started = Date.now();
  const res = await fetch(`${BASE}/api/tutor-stream`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader,
      "x-ia-csrf": csrf,
      origin: BASE,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    throw new Error(`SSE HTTP ${res.status}: ${await res.text()}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buf = "";
  let currentEvent = "";
  let firstTokenClientMs = 0;
  let donePayload = null;
  let streamError = null;
  let streamedTokenCount = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        const raw = line.slice(5).trim();
        try {
          const parsed = JSON.parse(raw);
          if (currentEvent === "token") {
            streamedTokenCount += 1;
            if (!firstTokenClientMs) firstTokenClientMs = Date.now() - started;
          } else if (currentEvent === "done") {
            donePayload = parsed;
          } else if (currentEvent === "error") {
            streamError = parsed;
          }
        } catch {
          // ignore
        }
      }
    }
  }
  if (streamError) throw new Error(`SSE error event: ${JSON.stringify(streamError)}`);
  if (!donePayload) throw new Error("SSE stream finished without done payload");
  return {
    ...donePayload,
    clientTotalMs: Date.now() - started,
    clientFirstTokenMs: firstTokenClientMs,
    streamedTokenCount,
  };
}

const { cookieHeader, csrf } = await getOwnerCookieAndCsrf();
console.log("Authenticated owner IA-ADMIN-PREVIEW cleanly.");

// Configure owner routing for live synthetic benchmark (strict $0.00 cap; minors remain strictly local)
await apiCall(cookieHeader, csrf, "/api/admin-ai-provider-config-save", {
  provider_mode: "auto_free_hybrid",
  preferred_sinhala_provider: "groq_free",
  preferred_english_provider: "groq_free",
  student_free_daily_limit: 20,
  student_free_minute_limit: 6,
  global_free_daily_cap: 85,
  max_prompt_chars: 2400,
  max_tokens: 3200,
  emergency_external_disabled: false,
  allowed_external_categories: ["general_math", "sinhala_explanation", "singlish_explanation", "advanced_reasoning"],
});
console.log("Saved owner auto_free_hybrid Groq Free benchmark policy ($0.00 cap).");

const TESTS = [
  {
    id: "TEST_01_natural_sinhala",
    title: "TEST 01 — Natural Sinhala (x² First Principles)",
    prompt: "x² අවකලනය කළාම 2x එන්නේ ඇයි? පළමු මූලධර්මවලින් සරලව පැහැදිලි කරන්න.",
    language: "auto",
  },
  {
    id: "TEST_02_singlish_physics",
    title: "TEST 02 — Singlish Physics (Bus Braking & Forward Force)",
    prompt: "Bus ekak ekaparatama brake karama api issarahata yanne ai? Apita issarahata force ekak enawada?",
    language: "auto",
  },
  {
    id: "TEST_03_conceptual_discriminant",
    title: "TEST 03 — Conceptual Mathematics (Quadratic Discriminant < 0 + Graph)",
    prompt: "වර්ගජ සමීකරණයක විවේචකය ඍණ වුණාම තාත්වික මූල නැත්තේ ඇයි? ප්‍රස්තාරයකින් පැහැදිලි කරන්න.",
    language: "auto",
  },
  {
    id: "TEST_04_challenging_integration",
    title: "TEST 04 — Challenging Integration (ln(1+x)/(1+x²))",
    prompt: "Evaluate exactly:\n\nIntegral from 0 to 1 of ln(1+x)/(1+x²) dx.\n\nUse only A/L-level techniques and explain how to discover the substitution.",
    language: "en",
  },
  {
    id: "TEST_05_misconception_detection",
    title: "TEST 05 — Misconception Detection (Continuous => Differentiable)",
    prompt: "I believe every continuous function is differentiable. Am I correct? Explain using a counterexample.",
    language: "en",
  },
  // TEST 06 is a 4-turn thread run sequentially on the same thread_id!
  {
    id: "TEST_06_turn1_cubic_original",
    title: "TEST 06 (Turn 1) — Cubic Stationary Points & Graph",
    prompt: "Consider f(x) = x³ − 3x² − 9x + 5. Find and classify its stationary points and draw its graph.",
    language: "en",
    threadGroup: "TEST_06",
  },
  {
    id: "TEST_06_turn2_cubic_shift",
    title: "TEST 06 (Turn 2) — Constant Shift to +27, Factorization & Updated Graph",
    prompt: "Now change only the constant term so that the local minimum touches the x-axis. Give the modified function, factorize it completely, explain where it touches and crosses the x-axis, and draw the updated graph.",
    language: "en",
    threadGroup: "TEST_06",
  },
  {
    id: "TEST_06_turn3_memory_recall",
    title: "TEST 06 (Turn 3) — Multi-turn Recall (Original, Modification, Factorization, Reason)",
    prompt: "Summarize clearly: what was the original function, what modification did we make, what is its factorization, and why did we change the constant term?",
    language: "en",
    threadGroup: "TEST_06",
  },
  {
    id: "TEST_06_turn4_sinhala_memory",
    title: "TEST 06 (Turn 4) — Multi-turn Explanation in Sinhala",
    prompt: "Now explain that complete summary naturally in Sinhala.",
    language: "si",
    threadGroup: "TEST_06",
  },
  {
    id: "TEST_07_applied_velocity_sinhala",
    title: "TEST 07 — Applied Mathematics (v(t)=2-t in Sinhala + Velocity-Time Graph)",
    prompt: "A particle moves with velocity v(t)=2−t for 0≤t≤4. Explain why its displacement is zero while its total distance is 4 m. Answer naturally in Sinhala and draw the correct velocity-time graph.",
    language: "auto",
  },
  {
    id: "TEST_08_instruction_following",
    title: "TEST 08 — Strict Instruction Following (27 - 5 => 22)",
    prompt: "Calculate 27−5.\nGive only the numerical answer.",
    language: "en",
  },
  // TEST 09 — 5 genuinely unseen Sinhala & Singlish mathematical questions
  {
    id: "TEST_09_U1_ln_domain_si",
    title: "TEST 09 (Unseen 1 — Sinhala) — Domain of ln(x - 3)",
    prompt: "$\\ln(x - 3)$ ශ්‍රිතය $x = 3$ හෝ $x < 3$ සඳහා අර්ථ නොදැක්වෙන්නේ ඇයි? සරල සිංහලෙන් පැහැදිලි කරන්න.",
    language: "auto",
  },
  {
    id: "TEST_09_U2_gp_infinity_singlish",
    title: "TEST 09 (Unseen 2 — Singlish) — Geometric Series Sum to Infinity",
    prompt: "Geometric series ekaka common ratio $|r| < 1$ unama witharak sum to infinity ekak thiyenne ai? Udaharanayak ekka pahadili karanna.",
    language: "auto",
  },
  {
    id: "TEST_09_U3_circular_friction_si",
    title: "TEST 09 (Unseen 3 — Sinhala) — Car Turning & Centripetal Friction",
    prompt: "වංගුවක් ගන්නා කාරයක් පාරෙන් ලිස්සා නොයා හැරෙන්නේ කුමන බලය නිසාද? ඝර්ෂණය නැත්නම් කුමක් වේද?",
    language: "auto",
  },
  {
    id: "TEST_09_U4_chain_rule_singlish",
    title: "TEST 09 (Unseen 4 — Singlish) — Chain Rule for sin(3x² + 1)",
    prompt: "Chain rule eka use karanne ai? $y = \\sin(3x^2 + 1)$ wage function ekak differentiate karana widiha step by step kiyala denna.",
    language: "auto",
  },
  {
    id: "TEST_09_U5_impulse_cricket_si",
    title: "TEST 09 (Unseen 5 — Sinhala) — Catching a Cricket Ball (Momentum & Impulse)",
    prompt: "වේගයෙන් එන ක්‍රිකට් පන්දුවක් අල්ලනකොට අත පස්සට අදින්නේ ඇයි? ගම්‍යතාව (momentum) සහ ආවේගය (impulse) ඇසුරෙන් පැහැදිලි කරන්න.",
    language: "auto",
  },
];

const resultsPath = resolve(process.cwd(), "scratch", "sprint034b2-acceptance-results.json");
const existingData = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, "utf8")) : { results: [] };
const results = Array.isArray(existingData.results)
  ? existingData.results.filter((r) => r.provider_mode === "groq_free")
  : [];
const completedById = new Map(results.map((r) => [r.id, r]));
const groupThreads = {};
const threadIdsByTest = {};
for (const r of results) {
  threadIdsByTest[r.id] = r.thread_id;
  if (r.id.startsWith("TEST_06_")) groupThreads["TEST_06"] = r.thread_id;
}

for (const t of TESTS) {
  if (completedById.has(t.id)) {
    console.log(`Skipping already-completed live groq_free test: ${t.id} (thread=${completedById.get(t.id).thread_id})`);
    continue;
  }
  const threadId = t.threadGroup ? groupThreads[t.threadGroup] || undefined : undefined;
  console.log(`\nRunning ${t.id}...`);
  const out = await runTutorStream(cookieHeader, csrf, {
    prompt: t.prompt,
    language: t.language,
    thread_id: threadId,
    free_provider_override: "groq_free",
    provider_mode_override: "auto_free_hybrid",
  });
  if (t.threadGroup && out.thread_id) {
    groupThreads[t.threadGroup] = out.thread_id;
  }
  threadIdsByTest[t.id] = out.thread_id;
  const turn = out.turn;
  const rec = {
    id: t.id,
    title: t.title,
    thread_id: out.thread_id,
    prompt: t.prompt,
    provider_mode: turn.provider_mode,
    model_used: turn.model_used,
    detected_language: turn.detected_language,
    response_language: turn.language,
    verification_status: turn.verification_status,
    verification_label: turn.verification?.label_en || "",
    response_status: turn.response_status,
    done_reason: turn.done_reason,
    continuation_segments: turn.continuation_segments,
    ttft_ms: turn.ttft_ms,
    latency_ms: turn.latency_ms,
    prompt_tokens: turn.prompt_tokens,
    tokens_out: turn.tokens_out,
    tokens_per_sec: turn.tokens_per_sec,
    has_diagram: Boolean(turn.diagram),
    diagram_kind: turn.diagram?.kind || null,
    diagram_title: turn.diagram?.title_en || turn.diagram?.title || null,
    language_quality_ok: turn.language_quality ? turn.language_quality.ok : null,
    content: turn.content,
  };
  results.push(rec);
  console.log(
    `  -> provider=${rec.provider_mode} | model=${rec.model_used} | TTFT=${rec.ttft_ms}ms | Total=${rec.latency_ms}ms | tok=${rec.prompt_tokens}/${rec.tokens_out} | verify=${rec.verification_status} | diag=${rec.diagram_kind || "none"}`,
  );
  if (rec.provider_mode !== "groq_free") {
    throw new Error(`Expected live groq_free execution for ${t.id}, got provider_mode=${rec.provider_mode} (model=${rec.model_used})!`);
  }
  console.log(`  -> Preview: ${rec.content.replace(/\s+/g, " ").slice(0, 170)}`);
  // Save incrementally after each test
  writeFileSync(
    resultsPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2),
    "utf8",
  );
  // Polite 16s delay to stay well inside Groq Free 8,000 TPM rolling window!
  await sleep(16000);
}

// Fetch live Admin AI Dashboard telemetry (including live Groq x-ratelimit-* headers & $0.00 spend!)
const adminDashRes = await fetch(`${BASE}/api/admin-ai-dashboard`, {
  headers: { cookie: cookieHeader, origin: BASE },
});
const adminDash = await adminDashRes.json();
const dashStr = JSON.stringify(adminDash);
const leakedKey = /gsk_[A-Za-z0-9]{10,}/.test(dashStr);
console.log("\nAdmin Dashboard fetched | API Key leaked:", leakedKey, "| Spend USD:", adminDash?.providerDashboard?.monetary_expenditure_usd);
const groqRow = adminDash?.providerDashboard?.providers?.find((p) => p.id === "groq_free");
console.log("Groq Live Usage Row:", JSON.stringify({
  connection_status: groqRow?.connection_status,
  active_model: groqRow?.active_model,
  daily_requests: groqRow?.daily_requests,
  remaining_daily_quota: groqRow?.remaining_daily_quota,
  daily_input_tokens: groqRow?.daily_input_tokens,
  daily_output_tokens: groqRow?.daily_output_tokens,
  avg_latency_ms: groqRow?.avg_latency_ms,
  live_rate_limits: groqRow?.live_rate_limits,
}, null, 2));

writeFileSync(
  resolve(process.cwd(), "scratch", "sprint034b2-acceptance-results.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      monetaryExpenditureUsd: adminDash?.providerDashboard?.monetary_expenditure_usd ?? 0,
      apiKeyLeakedInAdminDash: leakedKey,
      groqDashboardSnapshot: groqRow || null,
      results,
    },
    null,
    2,
  ),
  "utf8",
);

// Playwright Browser Visual Verification + Screenshots
console.log("\nLaunching Chrome via Playwright for visual verification & screenshots...");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 920 } });
const page = await context.newPage();

// Set authenticated owner cookies directly into Playwright browser context
const parsedCookies = cookieHeader.split(";").map((kv) => {
  const idx = kv.indexOf("=");
  return {
    name: kv.slice(0, idx).trim(),
    value: kv.slice(idx + 1).trim(),
    domain: "127.0.0.1",
    path: "/",
  };
});
await context.addCookies(parsedCookies);

const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

async function openThreadAndShot(threadId, filename, scrollToBottom = true) {
  await page.goto(`${BASE}/integral-ai`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  // Click the thread in sidebar if visible, or open via direct thread selection
  const threadBtn = page.locator(`[data-testid="thread-item-${threadId}"], button`).filter({ hasText: /.+/ });
  // Easier: click matching thread button by inspecting thread list or simply query our thread via UI click
  const clicked = await page.evaluate((tid) => {
    const el = document.querySelector(`[data-thread-id="${tid}"]`);
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, threadId);
  if (!clicked) {
    // Fallback: match by first few words of the prompt from results
    const matchRec = results.find((r) => r.thread_id === threadId);
    const snippet = matchRec?.prompt?.replace(/[\n\r]+/g, " ").trim().slice(0, 22) || "";
    if (snippet) {
      const btn = page.locator("aside button, nav button, button").filter({ hasText: snippet }).first();
      if (await btn.count()) {
        await btn.click();
        await page.waitForTimeout(900);
      }
    }
  } else {
    await page.waitForTimeout(900);
  }
  if (scrollToBottom) {
    await page.evaluate(() => {
      const scrollers = [...document.querySelectorAll("div")].filter((d) => d.scrollHeight > d.clientHeight + 60);
      for (const s of scrollers) s.scrollTop = s.scrollHeight;
    });
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: resolve(ARTIFACT_SHOTS, filename) });
  console.log("Saved screenshot:", filename);
}

// 1. TEST 01 — Natural Sinhala First Principles
await openThreadAndShot(threadIdsByTest["TEST_01_natural_sinhala"], "01-groq-sinhala-first-principles.png", true);
// 2. TEST 02 — Singlish Bus Braking
await openThreadAndShot(threadIdsByTest["TEST_02_singlish_physics"], "02-groq-singlish-bus-inertia.png", true);
// 3. TEST 03 — Sinhala Quadratic Discriminant + Dual Parabolas Graph
await openThreadAndShot(threadIdsByTest["TEST_03_conceptual_discriminant"], "03-groq-discriminant-parabolas-graph.png", true);
// 4. TEST 04 — Challenging A/L Integration ln(1+x)/(1+x²)
await openThreadAndShot(threadIdsByTest["TEST_04_challenging_integration"], "04-groq-challenging-integration-ln.png", true);
// 5. TEST 06 — Multi-turn Cubic Memory (+5 -> +27 -> Sinhala) + Graph
await openThreadAndShot(threadIdsByTest["TEST_06_turn1_cubic_original"], "05-groq-cubic-multiturn-graph.png", false);
// Also scroll down to show updated +27 graph & Sinhala summary
await page.evaluate(() => {
  const scrollers = [...document.querySelectorAll("div")].filter((d) => d.scrollHeight > d.clientHeight + 60);
  for (const s of scrollers) s.scrollTop = s.scrollHeight;
});
await page.waitForTimeout(500);
await page.screenshot({ path: resolve(ARTIFACT_SHOTS, "06-groq-cubic-multiturn-sinhala-summary.png") });
console.log("Saved screenshot: 06-groq-cubic-multiturn-sinhala-summary.png");

// 6. TEST 07 — Velocity-Time Graph + Natural Sinhala
await openThreadAndShot(threadIdsByTest["TEST_07_applied_velocity_sinhala"], "07-groq-velocity-time-sinhala-graph.png", true);

// 7. Admin AI Providers & Usage Dashboard (showing real Groq usage, live headers, $0.00 spend, zero keys!)
await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const providersTab = page.locator("button").filter({ hasText: /AI Providers & Usage/i }).first();
if (await providersTab.count()) {
  await providersTab.click();
  await page.waitForTimeout(700);
}
const aiSection = page.locator("#integral-ai-admin").first();
if (await aiSection.count()) {
  await aiSection.screenshot({ path: resolve(ARTIFACT_SHOTS, "08-admin-groq-providers-usage.png") });
} else {
  await page.screenshot({ path: resolve(ARTIFACT_SHOTS, "08-admin-groq-providers-usage.png") });
}
console.log("Saved screenshot: 08-admin-groq-providers-usage.png");
console.log("Browser console errors count:", consoleErrors.length);

await browser.close();
console.log("\nALL LIVE ACCEPTANCE TESTS & VISUAL SCREENSHOTS COMPLETE!");
