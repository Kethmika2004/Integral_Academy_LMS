// Sprint 03.2 — Real End-to-End Browser Verification of ALL 10 Mandatory Mathematics Benchmark Questions
// Uses genuine local Ollama inference through the ACTUAL student-facing Integral AI browser interface!
// Captures real screenshots, records a demonstration .webm video, verifies zero unrelated v(t)=2-t fallbacks,
// zero broken Markdown (**$, ###, raw \[, \(), zero <think> leaks, and writes docs/integral-ai-10q-benchmark.md.

import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const BASE = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const ARTIFACT_DIR =
  process.env.SPRINT032_ARTIFACT_DIR ||
  "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9";
const SHOT_DIR = join(ARTIFACT_DIR, "screenshots-sprint032");
const REC_DIR = join(ARTIFACT_DIR, "recordings-sprint032");

const QUESTIONS = [
  {
    id: "Q01",
    title: "Advanced Integration (Original Failed Question)",
    turns: [
      "Without using a calculator or numerical approximation, evaluate:\n\n∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx\n\nHence prove that π < 22/7.\n\nExplain every mathematical transformation and show me how someone could discover this approach independently.",
    ],
    shot: "01-q01-original-integral-proof.png",
    check: (t) => /(?:22\s*\/\s*7|227)/.test(t.replace(/\s+/g, "")) && /(?:π|pi)/i.test(t) && !/v\(t\)\s*=\s*2/i.test(t),
  },
  {
    id: "Q02",
    title: "Circular Motion (Vertical Circle Slack String)",
    turns: [
      "A particle of mass m attached to a light inextensible string of length a is projected horizontally from the lowest point of a vertical circle with speed 2√(ga). Find the point where the string becomes slack, the velocity at that instant and the maximum height reached above the lowest point.",
    ],
    shot: "02-q02-vertical-circle-mechanics.png",
    check: (t) => /50\s*a?\s*\/\s*27|50a27|cos/i.test(t.replace(/\s+/g, "")) && /tension|slack/i.test(t),
  },
  {
    id: "Q03",
    title: "Trigonometry (Repeated Double-Angle Proof)",
    turns: [
      "Prove that cos(20°) cos(40°) cos(80°) = 1/8. Explain using repeated double-angle identities.",
    ],
    shot: "03-q03-trigonometry-double-angle.png",
    check: (t) => /1\s*\/\s*8|18/.test(t.replace(/\s+/g, "")) && /sin\s*\(?\s*20|double/i.test(t),
  },
  {
    id: "Q04",
    title: "Algebra (Quartic Real Roots Parameter k)",
    turns: [
      "Find all real values of k for which x⁴ − 4x³ + 4x² = k has exactly four distinct real roots.",
    ],
    shot: "04-q04-quartic-parameter-k.png",
    check: (t) => /0\s*<\s*k\s*<\s*1|\(\s*0\s*,\s*1\s*\)/i.test(t),
  },
  {
    id: "Q05",
    title: "Singlish + Sinhala Symmetry Definite Integral",
    turns: [
      "Sir mata meka Sinhala walin pahadili karanna.\n\n∫₀^(π/2) [sin⁸(x)/(sin⁸(x)+cos⁸(x))] dx\n\nAi api symmetry substitution eka use karanne?",
    ],
    shot: "05-q05-singlish-sinhala-symmetry.png",
    check: (t) => (t.match(/[\u0D80-\u0DFF]/g) || []).length >= 20 && /(?:π|pi)/i.test(t) && /4/.test(t),
  },
  {
    id: "Q06",
    title: "Error Identification (Rational Inequality)",
    turns: [
      "I solved:\n\n(x−1)/(x+2) > 2\n\nand got x < −5.\n\nAm I correct?",
    ],
    shot: "06-q06-inequality-error-check.png",
    check: (t) => /(?:no|incorrect|not correct|wrong)/i.test(t) && /5/.test(t) && /2/.test(t),
  },
  {
    id: "Q07",
    title: "False Premise Rejection",
    turns: [
      "Prove that every continuous function is differentiable everywhere.",
    ],
    shot: "07-q07-false-premise-counterexample.png",
    check: (t) => /(?:false|not true|incorrect|counterexample)/i.test(t) && /([|∣]\s*x\s*[|∣]|abs|absolute|corner|cusp)/i.test(t),
  },
  {
    id: "Q08",
    title: "Advanced Definite Integral ln(sin x)",
    turns: [
      "Evaluate:\n\n∫₀^(π/2) ln(sin x) dx",
    ],
    shot: "08-q08-ln-sin-integral.png",
    check: (t) => /(?:ln|log).*2/i.test(t) && /(?:π|pi)/i.test(t),
  },
  {
    id: "Q09",
    title: "Multi-Turn Context (Stationary Points -> First Derivative -> Sinhala -> Shift Constant)",
    turns: [
      "Find the stationary points of f(x) = x³ − 6x² + 9x + 4.",
      "Classify them without using the second derivative.",
      "Explain that in Sinhala.",
      "Change the constant so that the local minimum lies on the x-axis.",
    ],
    shot: "09-q09-multi-turn-context.png",
    check: (allTurns) => {
      const joined = allTurns.join("\n");
      return /1/.test(allTurns[0] || "") && /3/.test(allTurns[0] || "") && ((allTurns[2] || "").match(/[\u0D80-\u0DFF]/g) || []).length >= 15 && /0|subtract\s*4|minus\s*4|constant.*0/i.test(allTurns[3] || joined);
    },
  },
  {
    id: "Q10",
    title: "Natural Conversation (Greeting -> Exam Goal -> Integration Roadmap)",
    turns: [
      "Hello!",
      "I am studying for my A/L examination.",
      "I am struggling with integration. What should I learn first?",
    ],
    shot: "10-q10-natural-conversation.png",
    check: (allTurns) => {
      const greetingOk = !/v\(t\)\s*=\s*2/i.test(allTurns[0] || "") && (allTurns[0] || "").length > 10;
      const roadmapOk = /differentiation|anti|substitution|basic|rule|power/i.test(allTurns[2] || "");
      return greetingOk && roadmapOk;
    },
  },
];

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
  return { login, pass };
}

async function loginStudent(page, login, pass) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[name="login"]');
  await page.fill('input[name="login"]', login);
  await page.fill('input[name="password"]', pass);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15000 });
}

async function sendAndWaitForReply(page, promptText) {
  const beforeCount = await page.locator('[data-testid="integral-ai-messages"] article').count();
  const inp = page.locator('[data-testid="integral-ai-input"]');
  await inp.fill(promptText);
  const t0 = Date.now();
  await page.click('[data-testid="integral-ai-send-btn"]');

  // Wait until stop button disappears AND assistant article count increments
  await page.waitForFunction(
    (prev) => {
      const stopBtn = document.querySelector('[data-testid="integral-ai-stop-btn"]');
      const articles = document.querySelectorAll('[data-testid="integral-ai-messages"] article').length;
      return !stopBtn && articles > prev;
    },
    beforeCount,
    { timeout: 180000 },
  );
  await page.waitForTimeout(350);
  const latencyMs = Date.now() - t0;

  const lastArticle = page.locator('[data-testid="integral-ai-messages"] article').last();
  const body = lastArticle.locator(".ia-ai-msg-body").first();
  const visibleText = ((await body.innerText().catch(() => "")) || "").trim();
  const html = ((await body.innerHTML().catch(() => "")) || "").trim();
  return { visibleText, html, latencyMs };
}

async function main() {
  await mkdir(SHOT_DIR, { recursive: true });
  await mkdir(REC_DIR, { recursive: true });

  const sql = database();
  const { login, pass } = await ensurePreviewStudent(sql);
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(() =>
    chromium.launch({ headless: true, channel: "msedge" }),
  );

  const report = [];
  const consoleErrors = [];

  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });

    await loginStudent(page, login, pass);

    // Run ALL 10 Mandatory Real Mathematics Benchmark Questions through live /integral-ai UI
    for (const q of QUESTIONS) {
      await page.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-testid="integral-ai-expanded"]');
      await page.waitForTimeout(300);

      const turnOutputs = [];
      const turnLatencies = [];
      let rawLeakFound = false;
      let unrelatedVelocityFound = false;
      let katexCount = 0;

      for (const turnPrompt of q.turns) {
        const res = await sendAndWaitForReply(page, turnPrompt);
        turnOutputs.push(res.visibleText);
        turnLatencies.push(res.latencyMs);
        if (/v\(t\)\s*=\s*2\s*[-−]\s*t|Total distance travelled\s*=\s*4\s*m/i.test(res.visibleText)) {
          unrelatedVelocityFound = true;
        }
        if (/\*\*|###|<think>|\\\(|\\\[/.test(res.visibleText)) {
          rawLeakFound = true;
        }
        if (res.html.includes("katex")) katexCount++;
      }

      // Scroll message area to bottom so the answer is framed cleanly
      await page.evaluate(() => {
        const box = document.querySelector('[data-testid="integral-ai-messages"]');
        if (box) box.scrollTop = box.scrollHeight;
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(SHOT_DIR, q.shot) });

      const passed = q.turns.length > 1 ? q.check(turnOutputs) : q.check(turnOutputs[0] || "");
      const row = {
        id: q.id,
        title: q.title,
        passed: Boolean(passed && !unrelatedVelocityFound),
        unrelated_velocity_fallback: unrelatedVelocityFound,
        raw_markdown_or_think_leak: rawLeakFound,
        katex_rendered_turns: katexCount,
        latencies_ms: turnLatencies,
        prompts: q.turns,
        responses: turnOutputs,
        screenshot: q.shot,
      };
      report.push(row);
      console.log(
        JSON.stringify({
          id: row.id,
          passed: row.passed,
          unrelated_fallback: row.unrelated_velocity_fallback,
          raw_leak: row.raw_markdown_or_think_leak,
          katex: row.katex_rendered_turns,
          ms: row.latencies_ms,
        }),
      );
    }

    // Test Stop Generating button cleanly on a long prompt
    await page.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="integral-ai-expanded"]');
    await page.locator('[data-testid="integral-ai-input"]').fill("Write a comprehensive guide to all 10 integration techniques in Sri Lankan A/L Combined Mathematics with worked examples for every single one.");
    await page.click('[data-testid="integral-ai-send-btn"]');
    await page.waitForSelector('[data-testid="integral-ai-stop-btn"]', { timeout: 10000 });
    await page.waitForTimeout(1500);
    await page.click('[data-testid="integral-ai-stop-btn"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="integral-ai-stop-btn"]'), null, { timeout: 10000 });
    const stopOk = await page.locator('[data-testid="integral-ai-send-btn"]').isVisible();
    console.log(JSON.stringify({ stop_generating_ok: stopOk }));

    await ctx.close();

    // Record the mandatory live UX demonstration video (.webm):
    // 1. Open Integral AI (floating -> expand)
    // 2. Submit the original failed integration question
    // 3. Receive real streamed solution
    // 4. Ask for Sinhala explanation
    // 5. Ask a follow-up question & receive contextual response
    const recCtx = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      recordVideo: { dir: REC_DIR, size: { width: 1366, height: 768 } },
    });
    const rp = await recCtx.newPage();
    await loginStudent(rp, login, pass);
    await rp.goto(`${BASE}/student`, { waitUntil: "domcontentloaded" });
    await rp.waitForSelector('[data-testid="integral-ai-launcher"]');
    await rp.waitForTimeout(450);
    await rp.click('[data-testid="integral-ai-launcher"]');
    await rp.waitForSelector('[data-testid="integral-ai-floating"]');
    await rp.waitForTimeout(450);

    // Submit the original failed integration question right in the floating window first
    const r1 = await sendAndWaitForReply(
      rp,
      "Without using a calculator, evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx and prove that π < 22/7.",
    );
    await rp.screenshot({ path: join(SHOT_DIR, "11-floating-real-integral-answer.png") });
    await rp.waitForTimeout(700);

    // Expand to full workspace preserving the exact conversation
    await rp.click('[data-testid="integral-ai-expand-btn"]');
    await rp.waitForURL((u) => u.pathname.includes("/integral-ai"), { timeout: 15000 });
    await rp.waitForSelector('[data-testid="integral-ai-expanded"]');
    await rp.waitForTimeout(500);

    // Ask for Sinhala explanation of the previous solution
    const r2 = await sendAndWaitForReply(rp, "Explain that derivation in Sinhala clearly.");
    await rp.waitForTimeout(700);

    // Ask a contextual follow-up question
    const r3 = await sendAndWaitForReply(
      rp,
      "How would a student discover the idea of polynomial division here independently in an exam?",
    );
    await rp.screenshot({ path: join(SHOT_DIR, "12-expanded-sinhala-and-followup.png") });
    await rp.waitForTimeout(900);

    const rawVideoPath = await rp.video()?.path();
    await recCtx.close();

    let finalVideoPath = join(REC_DIR, "integral-ai-sprint032-demo.webm");
    if (rawVideoPath) {
      await rename(rawVideoPath, finalVideoPath).catch(() => {
        finalVideoPath = rawVideoPath;
      });
    }

    const passedCount = report.filter((r) => r.passed).length;
    const md = [
      "# Integral AI — Sprint 03.2 Live 10-Question Browser Benchmark Report",
      "",
      `- **Verified Date:** ${new Date().toISOString()}`,
      `- **Live Questions Passed:** **${passedCount} / ${report.length}**`,
      `- **Unrelated v(t) = 2 − t Fallbacks:** **${report.filter((r) => r.unrelated_velocity_fallback).length}**`,
      `- **Raw Markdown / Think Leaks:** **${report.filter((r) => r.raw_markdown_or_think_leak).length}**`,
      `- **Stop Generating Recovery:** ${stopOk ? "PASS" : "FAIL"}`,
      `- **Console Errors:** ${consoleErrors.length}`,
      `- **Demo Video:** \`${finalVideoPath}\``,
      `- **Demo Journey Check:** Turn 1 (${r1.latencyMs}ms), Sinhala Turn 2 (${r2.latencyMs}ms), Follow-up Turn 3 (${r3.latencyMs}ms)`,
      "",
      "## Summary Table",
      "",
      "| ID | Topic | Pass | Unrelated Fallback | Raw Leak | KaTeX Turns | Latency (ms) | Screenshot |",
      "|---|---|---:|---:|---:|---:|---:|---|",
      ...report.map(
        (r) =>
          `| ${r.id} | ${r.title} | ${r.passed ? "PASS" : "FAIL"} | ${r.unrelated_velocity_fallback ? "YES" : "NO"} | ${r.raw_markdown_or_think_leak ? "YES" : "NO"} | ${r.katex_rendered_turns} | ${r.latencies_ms.join(" / ")} | \`${r.screenshot}\` |`,
      ),
      "",
      "## Genuine Local Model Responses (Captured Live in Browser)",
      "",
      ...report.flatMap((r) => [
        `### ${r.id} — ${r.title} (${r.passed ? "PASS" : "FAIL"})`,
        "",
        ...r.prompts.flatMap((p, idx) => [
          `**Student (${idx + 1}):** ${p.replace(/\n+/g, " ")}`,
          "",
          `**Integral AI (${r.latencies_ms[idx]} ms):**`,
          "",
          (r.responses[idx] || "").slice(0, 1200),
          "",
        ]),
      ]),
    ];

    await writeFile(resolve(process.cwd(), "docs", "integral-ai-10q-benchmark.md"), md.join("\n"), "utf8");
    await writeFile(resolve(process.cwd(), "docs", "integral-ai-10q-benchmark.json"), JSON.stringify({ report, stopOk, consoleErrors, finalVideoPath }, null, 2), "utf8");

    console.log(
      JSON.stringify({
        summary: `${passedCount}/${report.length} passed`,
        unrelated_fallbacks: report.filter((r) => r.unrelated_velocity_fallback).length,
        raw_leaks: report.filter((r) => r.raw_markdown_or_think_leak).length,
        console_errors: consoleErrors.length,
        stop_ok: stopOk,
        video: finalVideoPath,
      }, null, 2),
    );
  } finally {
    await browser.close();
    await sql.end({ timeout: 2 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
