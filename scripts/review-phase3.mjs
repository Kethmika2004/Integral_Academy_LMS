// Phase 3 end-to-end verification against the local preview server (http://127.0.0.1:5180).
import { chromium, expect } from "@playwright/test";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { database, directory } from "../server/local.mjs";
import { authenticator } from "../server/security.mjs";

const base = "http://127.0.0.1:" + Number(process.env.IA_REVIEW_PORT || 5180);
const sql = database();
const owner = JSON.parse(await readFile(join(directory, "review-owner.json"), "utf8"));
const code = randomBytes(3).toString("hex");
const folder = "docs/review";
await mkdir(folder, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });

const newPage = async () => {
  const page = await (
    await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 940 } })
  ).newPage();
  page.setDefaultTimeout(30000);
  return page;
};

const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true }).first();

async function shot(p, name, scrollToSelector = null) {
  for (const [device, width, height] of [
    ["desktop", 1440, 940],
    ["phone", 390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await expect(p.locator("[inert]")).toHaveCount(0);
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + " overflows on " + device,
    );
    await p.evaluate((sel) => {
      document.activeElement?.blur?.();
      if (sel) {
        const el = document.querySelector(sel);
        if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    }, scrollToSelector);
    await p.screenshot({
      path: `${folder}/${name}-${device}.jpg`,
      quality: 84,
      animations: "disabled",
    });
  }
  await p.setViewportSize({ width: 1440, height: 940 });
}

async function mail(email, pattern) {
  const [row] = await sql`
    select message from inbox
    where recipient = ${email} and message like ${pattern}
    order by id desc limit 1
  `;
  assert(row, "Missing test email for " + email);
  return row.message;
}

async function login(p, id, password) {
  await p.goto("/login");
  await p.getByLabel("Account ID").fill(id);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Log in").click();
}

async function createVerifiedStudent(p, name) {
  const email = `${name.toLowerCase()}.p3.${code}@example.test`;
  const password = randomBytes(16).toString("hex");
  await p.goto("/signup");
  await p.getByLabel("Display name").fill(name);
  await p.getByLabel("Email", { exact: true }).fill(email);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Create account").click();
  await expect(p.getByRole("status")).toContainText("local test inbox");
  await p.goto(await mail(email, "%/verify#%"));
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Verify email").click();
  await expect(p.getByText(/Your student ID is/)).toBeVisible();
  const id = (await mail(email, "Student ID:%")).split(": ")[1];
  await login(p, id, password);
  await p.waitForURL("**/student");
  return { id, email, password, name };
}

function makePdfFile(filename, label) {
  return {
    name: filename,
    mimeType: "application/pdf",
    buffer: Buffer.from(
      `%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% ${label}\n%%EOF\n`,
      "ascii",
    ),
  };
}

function makePngFile(filename, r, g, b) {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return { name: filename, mimeType: "image/png", buffer: PNG.sync.write(png) };
}

function toColomboInput(offsetMinutes) {
  const d = new Date(Date.now() + (330 + offsetMinutes) * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

try {
  const pageA = await newPage();
  const pageB = await newPage();
  const admin = await newPage();

  const studentA = await createVerifiedStudent(pageA, "Kavindi");
  const studentB = await createVerifiedStudent(pageB, "Tharindu");

  // Owner login + MFA
  await login(admin, owner.login, owner.password);
  await admin.waitForURL("**/mfa");
  const [last] = await sql`select last_step from account where login = 'OWNER'`;
  while (Math.floor(Date.now() / 30000) <= Number(last.last_step)) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await admin
    .getByLabel("Authenticator code")
    .fill(authenticator(owner.secret, "OWNER").generate());
  await button(admin, "Verify your identity").click();
  await admin.waitForURL("**/admin");

  // 0. Give Student B ordinary monthly course access ONLY (separate from paper batch)
  const date = (offsetDays) =>
    new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
  const courseBatchName = `Course Batch ${code}`;
  const courseName = `Course ${code}`;
  const courseMonthName = `Course Month ${code}`;
  const adminApi = (route, body) =>
    admin.request.post(`/api/${route}`, { headers: { origin: base }, data: body });
  assert.equal((await adminApi("batch", { name: courseBatchName })).status(), 200);
  const [cb] = await sql`select id from batch where name = ${courseBatchName}`;
  assert.equal((await adminApi("course", { batch: cb.id, name: courseName })).status(), 200);
  const [cr] = await sql`select id from course where name = ${courseName}`;
  assert.equal(
    (
      await adminApi("month", {
        course: cr.id,
        name: courseMonthName,
        price: 2500,
        starts: date(-5),
        ends: date(25),
        instructions: "Synthetic transfer",
      })
    ).status(),
    200,
  );
  const [cm] = await sql`select id from month where name = ${courseMonthName}`;
  assert.equal(
    (
      await adminApi("new-lesson", {
        month: cm.id,
        title: `Course Lesson ${code}`,
        body: "Ordinary course access only.",
      })
    ).status(),
    200,
  );
  const [cl] = await sql`select id from lesson where month = ${cm.id}`;
  const slipBuf = makePngFile("slip.png", 180, 200, 220).buffer.toString("base64");
  assert.equal(
    (
      await pageB.request.post("/api/enroll", {
        headers: { origin: base },
        data: { month: cm.id, image: slipBuf },
      })
    ).status(),
    200,
  );
  const [enrB] = await sql`select id from enrollment where month = ${cm.id}`;
  assert.equal(
    (await adminApi("review", { id: enrB.id, status: "approved" })).status(),
    200,
  );
  assert.equal((await pageB.request.get(`/api/lesson?id=${cl.id}`)).status(), 200);
  assert.equal((await pageA.request.get(`/api/lesson?id=${cl.id}`)).status(), 403);

  // 1. Admin creates a separate Paper Batch
  await admin.reload();
  const className = `Paper Class ${code}`;
  const batchTitle = `2027 ${className}`;
  const batchForm = admin.locator("form").filter({ has: button(admin, "Create paper batch") });
  await batchForm.getByLabel("Exam year").fill("2027");
  await batchForm.getByLabel("Class name").fill(className);
  await batchForm.getByLabel("Minimum papers for Top 3").fill("1");
  await batchForm.getByLabel("Minimum cohort size for batch average").fill("2");
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/paper-batch") && r.status() === 200),
    button(admin, "Create paper batch").click(),
  ]);

  // Both students request access from /papers
  for (const p of [pageA, pageB]) {
    await p.goto("/papers");
    const card = p
      .locator("article")
      .filter({ has: p.getByRole("heading", { name: batchTitle, exact: true }) });
    await card.getByRole("button", { name: "Request batch access", exact: true }).click();
    await expect(card.getByRole("status")).toContainText("Pending");
  }

  // Admin approves Student A only, rejects Student B with reason
  await admin.reload();
  const desk = admin.getByLabel("Papers, marks and profiles desk");
  const reqCard = (student) =>
    desk.locator("div.rounded-2xl").filter({ hasText: `${student.name} · ${student.id}` }).first();

  await reqCard(studentA).getByRole("button", { name: "Save paper batch decision" }).click();
  await expect(reqCard(studentA).locator("strong").first()).toHaveText("Approved");

  await reqCard(studentB).locator("select").selectOption("rejected");
  await reqCard(studentB).getByRole("textbox").fill("Enrollment pending verification.");
  await reqCard(studentB).getByRole("button", { name: "Save paper batch decision" }).click();
  await expect(reqCard(studentB).locator("strong").first()).toHaveText("Rejected");

  // 2. Admin uploads Paper 1 (released now) + Marking Scheme (scheduled +120 min in Asia/Colombo)
  const paperTitle = `Pure Maths Paper ${code}`;
  const uploadForm = admin.locator("form").filter({ has: button(admin, "Upload paper") });
  await uploadForm.getByLabel("Paper batch").selectOption({ label: batchTitle });
  await uploadForm.getByLabel("Paper title").fill(paperTitle);
  await uploadForm.getByLabel("Paper PDF (private, up to 8 MB)").setInputFiles(makePdfFile("paper.pdf", paperTitle));
  await uploadForm.getByLabel("Paper release date and time (Asia/Colombo)").fill(toColomboInput(-10));
  await uploadForm.getByLabel("Marking scheme PDF (optional)").setInputFiles(makePdfFile("scheme.pdf", "scheme"));
  await uploadForm.getByLabel("Marking scheme release date and time (Asia/Colombo)").fill(toColomboInput(120));
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/paper-create") && r.status() === 200),
    button(admin, "Upload paper").click(),
  ]);

  const [paperRow] = await sql`select id from paper where title = ${paperTitle}`;
  const paperUrl = `/api/paper-file/${paperRow.id}/paper`;
  const schemeUrl = `/api/paper-file/${paperRow.id}/scheme`;

  // Verify Student A can open Paper, B cannot open copied link, and NEITHER can open Marking Scheme early
  await pageA.goto("/papers");
  const paperCardA = pageA.locator("article").filter({ has: pageA.getByRole("heading", { name: paperTitle, exact: true }) });
  await expect(paperCardA).toContainText("Available");
  await expect(paperCardA).toContainText("Upcoming");
  assert.equal((await pageA.request.get(paperUrl)).status(), 200);
  assert.equal((await pageB.request.get(paperUrl)).status(), 403);
  assert.equal((await pageA.request.get(schemeUrl)).status(), 403);
  assert.equal((await pageB.request.get(schemeUrl)).status(), 403);

  await pageB.goto("/papers");
  const paperCardB = pageB.locator("article").filter({ has: pageB.getByRole("heading", { name: paperTitle, exact: true }) });
  await expect(paperCardB).toContainText("Awaiting batch approval");

  // Release the marking scheme now -> Student A immediately gains access, B still blocked
  await admin.reload();
  const adminPaperCard = admin
    .getByLabel("Papers, marks and profiles desk")
    .locator("div.rounded-2xl")
    .filter({ hasText: paperTitle })
    .first();
  await adminPaperCard.getByText("Manage marking scheme release", { exact: true }).click();
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/paper-scheme") && r.status() === 200),
    adminPaperCard.getByRole("button", { name: "Release marking scheme now" }).click(),
  ]);
  assert.equal((await pageA.request.get(schemeUrl)).status(), 200);
  assert.equal((await pageB.request.get(schemeUrl)).status(), 403);

  await pageA.reload();
  await expect(paperCardA.getByRole("link", { name: "Open marking scheme PDF" })).toBeVisible();
  await shot(pageA, "papers");

  // 3. CSV Preview containing a zero, an absence, and a duplicate before saving
  const csvForm = admin.locator("form").filter({ has: button(admin, "Preview CSV") });
  await csvForm.getByLabel("Paper for CSV import").selectOption({ value: String(paperRow.id) });
  await csvForm.getByLabel("CSV rows").fill(
    `student_id,status,score,note\n${studentA.id},scored,0,Zero score test\n${studentB.id},absent,,Absent test\n${studentA.id},scored,74,Duplicate row`,
  );
  await button(admin, "Preview CSV").click();
  await expect(admin.getByText(/1 valid · 2 invalid · 2 duplicates/)).toBeVisible();
  await expect(admin.getByText(/Duplicate student ID in CSV/).first()).toBeVisible();

  // Fix CSV to clean rows (Student A scored 74, Student B absent) and commit
  await csvForm.getByLabel("CSV rows").fill(
    `student_id,status,score,note\n${studentA.id},scored,74,Solid first attempt\n${studentB.id},absent,,Absent on test day`,
  );
  await button(admin, "Preview CSV").click();
  await expect(admin.getByText(/2 valid · 0 invalid · 0 duplicates/)).toBeVisible();
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/marks-csv-commit") && r.status() === 200),
    button(admin, "Confirm and save CSV marks").click(),
  ]);

  // Correct Student A's mark from 74 -> 92 with reason
  const manualForm = admin.locator("form").filter({ has: button(admin, "Save mark") });
  await manualForm.getByLabel("Paper", { exact: true }).selectOption({ value: String(paperRow.id) });
  await manualForm.getByLabel("Student", { exact: true }).selectOption({ value: studentA.id });
  await manualForm.getByLabel("Score (0 is valid)").fill("92");
  await manualForm.getByLabel("Correction reason (required when editing an existing mark)").fill("Rechecked Q5 integration step");
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/mark-save") && r.status() === 200),
    button(admin, "Save mark").click(),
  ]);

  // 4. Student A uploads avatar + cover image, opts in to Top 3 with alias, and verifies chart + mark update
  await pageA.goto("/profile");
  await pageA
    .getByLabel("Profile picture (PNG or JPEG, up to 2 MB)")
    .setInputFiles(makePngFile("avatar.png", 56, 189, 248));
  await button(pageA, "Upload profile picture").click();
  await expect(pageA.getByText("Profile picture updated.")).toBeVisible();

  await pageA
    .getByLabel("Cover image (PNG or JPEG, up to 2 MB)")
    .setInputFiles(makePngFile("cover.png", 30, 64, 175));
  await button(pageA, "Upload cover image").click();
  await expect(pageA.getByText("Cover image updated.")).toBeVisible();

  await pageA.getByLabel("Opt in to appear on the Top 3 strip").check();
  await pageA.getByLabel("Leaderboard alias (optional)").fill("IntegralAce");
  await button(pageA, "Save leaderboard settings").click();
  await expect(pageA.getByText("Leaderboard preferences saved.")).toBeVisible();

  await expect(pageA.getByText("92 / 100 (92%)")).toBeVisible();
  await shot(pageA, "profile");

  // Verify Student B cannot see Student A's individual mark on /profile
  await pageB.goto("/profile");
  await expect(pageB.getByText("Absent", { exact: true })).toBeVisible();
  await expect(pageB.getByText("92 / 100")).toHaveCount(0);

  // Admin reviews ranking rule and enables Top 3 strip for the batch
  await admin.reload();
  const batchCard = admin
    .getByLabel("Papers, marks and profiles desk")
    .locator("div.rounded-2xl")
    .filter({ hasText: batchTitle })
    .first();
  await batchCard.getByText("Top 3 ranking rule and batch settings").click();
  await expect(batchCard).toContainText("IntegralAce (92.0%)");
  await batchCard.getByLabel("Enable Top 3 strip for students after reviewing the rule").check();
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/paper-batch-settings") && r.status() === 200),
    batchCard.getByRole("button", { name: "Save batch rules" }).click(),
  ]);
  await shot(admin, "admin-phase3", '[aria-label="Papers, marks and profiles desk"]');

  // Student A sees Top 3 strip updated on /student
  await pageA.goto("/student");
  await expect(pageA.getByLabel("Top 3 strip")).toContainText("IntegralAce");
  await expect(pageA.getByLabel("Top 3 strip")).toContainText("92.0%");
  await shot(pageA, "student-top3");

  // Exercise leaderboard opt-out -> Student A opts out and disappears from Top 3 strip
  await pageA.goto("/profile");
  await pageA.getByLabel("Opt in to appear on the Top 3 strip").uncheck();
  await button(pageA, "Save leaderboard settings").click();
  await expect(pageA.getByText("Leaderboard preferences saved.")).toBeVisible();
  await pageA.goto("/student");
  await expect(pageA.getByLabel("Top 3 strip")).not.toContainText("IntegralAce");

  // Revoke Student A's paper batch access -> verify fresh downloads of BOTH paper and scheme are denied (403)
  await admin.reload();
  const revokeCard = admin
    .getByLabel("Papers, marks and profiles desk")
    .locator("div.rounded-2xl")
    .filter({ hasText: `${studentA.name} · ${studentA.id}` })
    .first();
  await revokeCard.getByRole("textbox").fill("Handover revocation check.");
  await revokeCard.getByRole("button", { name: "Save paper batch decision" }).click();
  await expect(revokeCard.locator("strong").first()).toHaveText("Revoked");
  assert.equal((await pageA.request.get(paperUrl)).status(), 403);
  assert.equal((await pageA.request.get(schemeUrl)).status(), 403);

  console.log(
    "Passed Phase 3 E2E: separate course vs paper batch access, private PDFs, Colombo release gating, scheme release, revocation, CSV preview (zero/absent/duplicate) & import, mark correction audit, profile images & chart, privacy isolation, Top 3 strip, and opt-out.",
  );
} finally {
  await browser.close();
  await sql.end();
}
