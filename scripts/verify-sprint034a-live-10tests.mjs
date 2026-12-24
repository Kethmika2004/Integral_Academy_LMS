// Sprint 03.4A — Real Live Browser Verification of ALL 10 Mandatory Regression Questions
// Runs through genuine local Ollama inference (qwen3:4b-instruct-2507-q4_K_M @ num_ctx=8192)
// and the actual student-facing Integral AI browser interface (desktop + mobile).
// Captures all 10 required screenshots + a .webm multi-turn dynamic graphing demonstration video
// and writes docs/sprint034a-live-10tests-report.md with honest per-test telemetry.

import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

const BASE = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const ARTIFACT_DIR =
  process.env.SPRINT034A_ARTIFACT_DIR ||
  "C:/Users/KETHMIKA/.gemini/antigravity/brain/55d8d21e-f374-41c4-b377-270a79ae92f9";
const SHOT_DIR = join(ARTIFACT_DIR, "screenshots-sprint034a");
const REC_DIR = join(ARTIFACT_DIR, "recordings-sprint034a");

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

async function sendAndWait(page, sql, studentId, promptText, timeoutMs = 240000) {
  const prevArticles = await page.locator('[data-testid="integral-ai-messages"] article').count();
  const t0 = Date.now();
  await page.locator('[data-testid="integral-ai-input"]').fill(promptText);
  await page.click('[data-testid="integral-ai-send-btn"]');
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
  const latencyMs = Date.now() - t0;

  const [turn] = await sql`
    select tt.* from tutor_turn tt
    join tutor_thread th on th.id = tt.thread_id
    where th.student = ${studentId} and tt.role = 'tutor'
    order by tt.id desc limit 1
  `;
  const lastArticle = page.locator('[data-testid="integral-ai-messages"] article').last();
  const visible = ((await lastArticle.locator(".ia-ai-msg-body").innerText().catch(() => "")) || "").trim();
  const badgeText = ((await lastArticle.locator('[data-testid="integral-ai-verification-badge"]').innerText().catch(() => "")) || "").trim();
  const diag = turn?.diagram_json ? JSON.parse(turn.diagram_json) : null;
  return {
    turn,
    content: String(turn?.content || ""),
    visible,
    badgeText,
    diagram: diag,
    latencyMs,
    lastArticle,
  };
}

async function main() {
  await mkdir(SHOT_DIR, { recursive: true });
  await mkdir(REC_DIR, { recursive: true });

  const sql = database();
  const student = await ensurePreviewStudent(sql);
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(() =>
    chromium.launch({ headless: true, channel: "msedge" }),
  );

  const results = [];
  const consoleErrors = [];

  try {
    // ------------------------------------------------------------------
    // RECORDED CONTEXT: TEST 02 (Cubic) + TEST 03 (Multi-Turn Constant Shift + Dual Graph)
    // Captures screenshots 01, 02, 03 + multi-turn .webm demonstration video!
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
    await recPage.waitForTimeout(350);

    // TEST 02 — Turn 1: Cubic function analysis + actual cubic graph
    const r02 = await sendAndWait(
      recPage,
      sql,
      student.id,
      "Consider f(x) = x³ - 3x² - 9x + 5.\nFind stationary points, classify them without using the second derivative, calculate the roots accurately, and draw its actual mathematical graph using your interactive graphing engine.",
    );
    const t02Pass =
      r02.turn?.response_status === "complete" &&
      /(-1\s*,(?:\\,|\s)*10)/.test(r02.content) &&
      /(3\s*,(?:\\,|\s)*[-−]22)/.test(r02.content) &&
      !/6\s*\(\s*3\s*\)\s*-\s*6\s*=\s*18/.test(r02.content) &&
      r02.diagram?.kind === "dynamic_graph" &&
      String(r02.diagram.curves?.[0]?.expr || "").includes("x**3") &&
      !/cannot\s+draw/i.test(r02.content);
    await recPage.locator('[data-testid="integral-ai-dynamic-graph"]').last().scrollIntoViewIfNeeded().catch(() => {});
    await recPage.waitForTimeout(350);
    await recPage.screenshot({ path: join(SHOT_DIR, "01-cubic-graph.png") });
    // Open expandable verification panel for Screenshot 03 (stationary point labels + verification panel)
    await r02.lastArticle.locator('[data-testid="integral-ai-verification-badge"]').click().catch(() => {});
    await recPage.waitForTimeout(300);
    await recPage.screenshot({ path: join(SHOT_DIR, "03-stationary-point-labels.png") });
    await r02.lastArticle.locator('[data-testid="integral-ai-verification-badge"]').click().catch(() => {});
    results.push({ id: "TEST 02", title: "Cubic Function + Dynamic Graph", pass: t02Pass, ms: r02.latencyMs, badge: r02.badgeText, graph: r02.diagram?.title_en || "none", snippet: r02.content.slice(0, 220) });
    console.log("TEST 02:", t02Pass, r02.diagram?.title_en);

    // TEST 03 — Turn 2 in SAME thread: Modify constant term + factorize + draw BOTH functions simultaneously!
    const r03 = await sendAndWait(
      recPage,
      sql,
      student.id,
      "Modify only the constant term so the local minimum lies on the x-axis. Factorize the modified function. Draw both functions simultaneously and show how the turning points changed.",
    );
    const t03Pass =
      r03.turn?.response_status === "complete" &&
      /27/.test(r03.content) &&
      /22/.test(r03.content) &&
      /\(x\s*[-−]\s*3\)\^?2|\(x\s*[-−]\s*3\)²/.test(r03.content) &&
      r03.diagram?.kind === "dynamic_graph" &&
      (r03.diagram.curves?.length || 0) === 2;
    await recPage.locator('[data-testid="integral-ai-dynamic-graph"]').last().scrollIntoViewIfNeeded().catch(() => {});
    await recPage.waitForTimeout(600);
    await recPage.screenshot({ path: join(SHOT_DIR, "02-original-and-modified-cubic.png") });
    results.push({ id: "TEST 03", title: "Multi-Turn Constant Shift + Dual Graph", pass: t03Pass, ms: r03.latencyMs, badge: r03.badgeText, graph: r03.diagram?.title_en || "none", snippet: r03.content.slice(0, 220) });
    console.log("TEST 03:", t03Pass, r03.diagram?.title_en);

    const cubicThreadId = r03.turn?.thread_id;
    const vidObj = recPage.video();
    await recCtx.close();
    let finalVideoPath = "";
    if (vidObj) {
      const rawVid = await vidObj.path();
      finalVideoPath = join(REC_DIR, "multi-turn-dynamic-graph-demo.webm");
      await rename(rawVid, finalVideoPath).catch(() => {
        finalVideoPath = rawVid;
      });
    }

    // ------------------------------------------------------------------
    // MAIN DESKTOP CONTEXT: TESTS 01, 04, 05, 06, 07, 08, 09, 10
    // ------------------------------------------------------------------
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 } });
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`[desk] ${m.text()}`);
    });
    await loginStudent(page, student.login, student.pass);

    const startFresh = async () => {
      await page.goto(`${BASE}/integral-ai`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-testid="integral-ai-expanded"]');
      await page.waitForTimeout(300);
    };

    // TEST 01 — Vertical Circular Motion + Deterministic Labelled Diagram
    await startFresh();
    const r01 = await sendAndWait(
      page,
      sql,
      student.id,
      "A particle of mass m is attached to a light inextensible string of length a and is projected horizontally from the lowest point of a vertical circle with speed 2sqrt(ga). Determine speed at arbitrary angle, string tension, separation angle, velocity at separation, maximum vertical height, horizontal displacement to the highest point, and draw an accurate labelled diagram.",
    );
    const t01Pass =
      r01.turn?.response_status === "complete" &&
      /(?:50\s*a?\s*\/\s*27|\\frac\{50\s*a\}\{27\}|\\frac\{50\}\{27\}\s*a)/.test(r01.content) &&
      /(?:4\s*a?\s*\\?sqrt\{?5\}?\s*\/\s*27|\\frac\{4\s*a?\s*\\sqrt\{5\}\}\{27\}|\\frac\{4\s*\\sqrt\{5\}\s*a\}\{27\}|\\frac\{-4.*5.*\}\{27\})/.test(r01.content) &&
      !/(?:145\s*a?\s*\/\s*81|\\frac\{145)/.test(r01.content) &&
      r01.diagram?.kind === "vertical_circle_diagram";
    await page.locator('[data-testid="integral-ai-messages"]').evaluate((el) => { el.scrollTop = 0; });
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOT_DIR, "05-vertical-circle-solution.png") });
    await page.locator('[data-testid="integral-ai-vertical-circle-diagram"]').last().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOT_DIR, "06-vertical-circle-diagram.png") });
    results.push({ id: "TEST 01", title: "Vertical Circular Motion + Diagram", pass: t01Pass, ms: r01.latencyMs, badge: r01.badgeText, graph: r01.diagram?.kind || "none", snippet: r01.content.slice(0, 220) });
    console.log("TEST 01:", t01Pass, r01.diagram?.kind);

    // TEST 04 — Advanced Integration ∫₀¹ ln(1+x)/(1+x²) dx = π ln(2) / 8
    await startFresh();
    const r04 = await sendAndWait(page, sql, student.id, "Evaluate:\n\n∫₀¹ ln(1+x)/(1+x²) dx\n\nShow the key steps clearly.");
    const t04Pass =
      r04.turn?.response_status === "complete" &&
      /(?:\\pi|π).*(?:ln|log)\s*\(?2\)?.*8|\\frac\{\\pi\s*\\(?:ln|log).*2.*\}\{8\}/i.test(r04.content.replace(/\s+/g, " "));
    await page.locator('[data-testid="integral-ai-messages"]').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOT_DIR, "04-verified-advanced-integration.png") });
    results.push({ id: "TEST 04", title: "Advanced Integration ln(1+x)/(1+x²)", pass: t04Pass, ms: r04.latencyMs, badge: r04.badgeText, graph: "none", snippet: r04.content.slice(0, 220) });
    console.log("TEST 04:", t04Pass);

    // TEST 05 — Surd Simplification + Square Verification
    await startFresh();
    const r05 = await sendAndWait(
      page,
      sql,
      student.id,
      "Simplify:\nsqrt(2ga/3) × sqrt(5)/3\nAssume g and a are positive.\nVerify the square of the result.",
    );
    const t05Pass =
      r05.turn?.response_status === "complete" &&
      /(?:10\s*g?a?\s*\/\s*27|\\frac\{10\s*(?:ga|ag)\}\{27\}|\\frac\{10\}\{27\}\s*(?:ga|ag))/.test(r05.content) &&
      !/\\frac\{\\sqrt\{10ga\}\}\{9\}/.test(r05.content);
    results.push({ id: "TEST 05", title: "Surd Simplification & Square Check", pass: t05Pass, ms: r05.latencyMs, badge: r05.badgeText, graph: "none", snippet: r05.content.slice(0, 220) });
    console.log("TEST 05:", t05Pass);

    // TEST 06 — False Premise Rejection + Counterexample Graphs |x| and x³
    await startFresh();
    const r06 = await sendAndWait(
      page,
      sql,
      student.id,
      "Every continuous function is differentiable.\nEvery stationary point must be a local maximum or minimum.\nProve both statements and draw counterexample graphs.",
    );
    const t06Pass =
      r06.turn?.response_status === "complete" &&
      !/^\s*(?:yes|you(?:'re|\s+are)\s+(?:absolutely\s+)?right)/i.test(r06.content) &&
      /false|not\s+true|incorrect/i.test(r06.content) &&
      /\|x\||\\lvert\s*x|abs\(x\)/i.test(r06.content) &&
      /x\^3|x³/.test(r06.content) &&
      r06.diagram?.kind === "dynamic_graph" &&
      (r06.diagram.curves?.length || 0) === 2;
    results.push({ id: "TEST 06", title: "False Premise Rejection + Counterexamples", pass: t06Pass, ms: r06.latencyMs, badge: r06.badgeText, graph: r06.diagram?.title_en || "none", snippet: r06.content.slice(0, 220) });
    console.log("TEST 06:", t06Pass, r06.diagram?.title_en);

    // TEST 07 — Rational Function with Removable Discontinuity (Hole at (1, 2))
    await startFresh();
    const r07 = await sendAndWait(
      page,
      sql,
      student.id,
      "Draw y = (x² - 1)/(x - 1) and explain the removable discontinuity.",
    );
    const t07Pass =
      r07.turn?.response_status === "complete" &&
      r07.diagram?.kind === "dynamic_graph" &&
      r07.diagram.curves?.[0]?.holes?.[0]?.x === 1 &&
      r07.diagram.curves?.[0]?.holes?.[0]?.y === 2;
    await page.locator('[data-testid="integral-ai-dynamic-graph"]').last().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOT_DIR, "07-rational-removable-hole.png") });
    results.push({ id: "TEST 07", title: "Rational Function Removable Discontinuity", pass: t07Pass, ms: r07.latencyMs, badge: r07.badgeText, graph: r07.diagram?.title_en || "none", snippet: r07.content.slice(0, 220) });
    console.log("TEST 07:", t07Pass, JSON.stringify(r07.diagram?.curves?.[0]?.holes));

    // TEST 08 — Vertical Asymptote y = 1/(x - 2)
    await startFresh();
    const r08 = await sendAndWait(page, sql, student.id, "Draw y = 1/(x - 2) and explain its asymptote.");
    const t08Pass =
      r08.turn?.response_status === "complete" &&
      r08.diagram?.kind === "dynamic_graph" &&
      r08.diagram.curves?.[0]?.vertical_asymptotes?.[0]?.x === 2 &&
      (r08.diagram.curves?.[0]?.branches?.length || 0) >= 2;
    await page.locator('[data-testid="integral-ai-dynamic-graph"]').last().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOT_DIR, "08-vertical-asymptote-branches.png") });
    results.push({ id: "TEST 08", title: "Vertical Asymptote Separate Branches", pass: t08Pass, ms: r08.latencyMs, badge: r08.badgeText, graph: r08.diagram?.title_en || "none", snippet: r08.content.slice(0, 220) });
    console.log("TEST 08:", t08Pass, r08.diagram?.curves?.[0]?.branches?.length);

    // TEST 09 — Projectile Passing Through (20, 5) at 20 m/s, g = 10 -> tan θ = 2 ± √2 + Dual Trajectories
    await startFresh();
    const r09 = await sendAndWait(
      page,
      sql,
      student.id,
      "A particle is projected at 20 m/s and passes through (20, 5). Take g = 10 m/s². Find both possible angles and draw both trajectories.",
    );
    const t09Pass =
      r09.turn?.response_status === "complete" &&
      /2\s*(?:±|\\pm|\+|-)\s*(?:\\sqrt\{2\}|√2|sqrt\(2\))/i.test(r09.content) &&
      r09.diagram?.kind === "dynamic_graph" &&
      (r09.diagram.curves?.length || 0) === 2;
    // Open verification panel for Screenshot 10 (Verification Status + Dual Projectile Trajectories!)
    await r09.lastArticle.locator('[data-testid="integral-ai-verification-badge"]').click().catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOT_DIR, "10-verification-panel-and-tests.png") });
    results.push({ id: "TEST 09", title: "Projectile Dual Angles + Trajectories", pass: t09Pass, ms: r09.latencyMs, badge: r09.badgeText, graph: r09.diagram?.title_en || "none", snippet: r09.content.slice(0, 220) });
    console.log("TEST 09:", t09Pass, r09.diagram?.title_en);

    // TEST 10 — Strict Inequality & Physical Threshold (Toppling vs Sliding 6 cm × 10 cm)
    await startFresh();
    const r10 = await sendAndWait(
      page,
      sql,
      student.id,
      "A uniform rectangular block of base width 6 cm and height 10 cm is on an inclined plane. Determine the condition for toppling strictly before sliding. Distinguish the critical coefficient from the strict inequality.",
    );
    const t10Pass =
      r10.turn?.response_status === "complete" &&
      /(?:3\/5|\\frac\{3\}\{5\}|0\.6)/.test(r10.content) &&
      /(?:\\mu|μ)\s*>\s*(?:3\/5|\\frac\{3\}\{5\}|0\.6)/.test(r10.content) &&
      /simultaneous/i.test(r10.content);
    results.push({ id: "TEST 10", title: "Toppling Strictly Before Sliding Threshold", pass: t10Pass, ms: r10.latencyMs, badge: r10.badgeText, graph: "none", snippet: r10.content.slice(0, 220) });
    console.log("TEST 10:", t10Pass);
    await ctx.close();

    // ------------------------------------------------------------------
    // MOBILE VIEWPORT (390×844): Screenshot 09 — Interactive Graph on Mobile
    // ------------------------------------------------------------------
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobPage = await mobCtx.newPage();
    await loginStudent(mobPage, student.login, student.pass);
    await mobPage.goto(`${BASE}/integral-ai?thread=${cubicThreadId}`, { waitUntil: "domcontentloaded" });
    await mobPage.waitForSelector('[data-testid="integral-ai-dynamic-graph"]', { timeout: 15000 });
    await mobPage.locator('[data-testid="integral-ai-dynamic-graph"]').last().scrollIntoViewIfNeeded();
    await mobPage.waitForTimeout(350);
    await mobPage.screenshot({ path: join(SHOT_DIR, "09-interactive-graph-mobile.png") });
    await mobCtx.close();

    // Write comprehensive live verification report
    const passCount = results.filter((r) => r.pass).length;
    const md = [
      "# Sprint 03.4A — Live 10-Question Browser & Genuine Local Ollama Verification Report",
      "",
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Model:** \`qwen3:4b-instruct-2507-q4_K_M\` (\`num_ctx = 8192\`, RTX 4050 6 GB VRAM, \`$0.00\` cloud spend)`,
      `- **Integrated Live Browser Result:** **${passCount} / ${results.length}** passed`,
      `- **Browser Console Errors:** ${consoleErrors.length}`,
      `- **Multi-Turn Demo Recording:** \`${finalVideoPath}\``,
      "",
      "| Test | Scenario | Result | Latency | Verification Badge | Attached Visual |",
      "|---|---|---|---:|---|---|",
      ...results.map(
        (r) =>
          `| ${r.id} | ${r.title} | **${r.pass ? "PASS" : "FAIL"}** | ${(r.ms / 1000).toFixed(1)} s | ${r.badge || "—"} | ${r.graph} |`,
      ),
      "",
    ].join("\n");

    const outPath = resolve("docs/sprint034a-live-10tests-report.md");
    await writeFile(outPath, md, "utf8");
    console.log(`LIVE_10TESTS_DONE: ${passCount}/${results.length} passed -> ${outPath}`);
    if (passCount < results.length) process.exitCode = 1;
  } finally {
    await browser.close();
    await sql.end();
  }
}

main().catch((err) => {
  console.error("LIVE_10TESTS_FAILED:", err);
  process.exit(1);
});
