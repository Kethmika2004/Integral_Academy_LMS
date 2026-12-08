// Run against the loopback Phase 2 review server and its private synthetic database.
import { chromium, expect } from "@playwright/test";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { database, directory } from "../server/local.mjs";
import { authenticator } from "../server/security.mjs";
const base = "http://127.0.0.1:" + Number(process.env.IA_REVIEW_PORT || 5180);
const sql = database(),
  owner = JSON.parse(await readFile(join(directory, "review-owner.json"), "utf8"));
const code = randomBytes(3).toString("hex"),
  folder = "docs/review";
const browser = await chromium.launch({ channel: "chrome" });
await mkdir(folder, { recursive: true });
const newPage = async () => {
  const page = await (
    await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 940 } })
  ).newPage();
  page.setDefaultTimeout(30000);
  page.on("response", (r) => {
    if (r.status() >= 400) console.log("HTTP", r.status(), new URL(r.url()).pathname);
  });
  return page;
};
const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true }).first();
async function shot(p, name) {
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
    await p.evaluate(() => {
      document.activeElement?.blur?.();
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await p.screenshot({
      path: folder + "/" + name + "-" + device + ".jpg",
      quality: 82,
      animations: "disabled",
    });
  }
  await p.setViewportSize({ width: 1440, height: 940 });
}
async function mail(email, pattern) {
  const [row] =
    await sql`select message from inbox where recipient=${email} and message like ${pattern} order by id desc limit 1`;
  assert(row, "Missing test email");
  return row.message;
}
async function login(p, id, password) {
  await p.goto("/login");
  await p.getByLabel("Account ID").fill(id);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Log in").click();
}
async function student(p, name, first) {
  const email = name.toLowerCase() + "." + code + "@example.test",
    password = randomBytes(16).toString("hex");
  await p.goto("/");
  if (first) {
    await p.waitForTimeout(1800);
    await shot(p, "homepage");
  }
  await link(p, "Log in").click();
  await p.getByLabel("Account ID").waitFor();
  if (first) await shot(p, "login");
  await link(p, "Create account").click();
  await p.getByLabel("Display name").waitFor();
  if (first) await shot(p, "signup");
  await p.getByLabel("Display name").fill(name);
  await p.getByLabel("Email", { exact: true }).fill(email);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Create account").click();
  await expect(p.getByRole("status").filter({ hasText: "local test inbox" })).toBeVisible();
  console.log("Signup mail received");
  if (first) {
    const expired = await mail(email, "%/verify#%");
    await sql`update ticket set expires=now()-interval '1 minute' where account=(select id from account where email=${email})`;
    await p.goto(expired);
    await p.getByLabel("Password", { exact: true }).fill(password);
    await button(p, "Verify email").click();
    await expect(p.getByRole("alert")).toContainText("expired");
    await link(p, "Resume verification").click();
    await p.getByLabel("Email", { exact: true }).fill(email);
    await button(p, "Resend verification link").click();
    await expect(p.getByRole("status").filter({ hasText: "local test inbox" })).toBeVisible();
  }
  await p.goto(await mail(email, "%/verify#%"));
  await p.getByLabel("Password", { exact: true }).fill(password);
  await button(p, "Verify email").click();
  await expect(p.getByText(/Your student ID is/)).toBeVisible();
  console.log("Verified student");
  const id = (await mail(email, "Student ID:%")).split(": ")[1];
  await login(p, id, password);
  await p.waitForURL("**/student");
  await expect(p.getByRole("heading", { name: "Student feed" })).toBeVisible();
  if (first) await shot(p, "student");
  return { id, email, password };
}
async function api(p, route, body) {
  return body === undefined
    ? p.request.get("/api/" + route)
    : p.request.post("/api/" + route, { headers: { origin: base }, data: body });
}
const png = new PNG({ width: 4, height: 4 });
png.data.fill(195);
const slip = { name: "synthetic.png", mimeType: "image/png", buffer: PNG.sync.write(png) };
async function submit(p, action, monthName) {
  await p.goto("/enrollments");
  const card = p
    .locator("article")
    .filter({ has: p.getByRole("heading", { name: monthName, exact: true }) });
  await card.locator("input[type=file]").setInputFiles(slip);
  await card.getByRole("button", { name: action, exact: true }).click();
  await expect(card.getByRole("status")).toContainText("Pending");
}
try {
  const a = await newPage(),
    b = await newPage(),
    admin = await newPage();
  const first = await student(a, "River", true),
    second = await student(b, "Lake", false);
  console.log("Passed signup, expired link, resend, verification and both student logins");
  await button(a, "Log out").click();
  await a.waitForURL("**/login");
  assert.equal((await api(a, "me")).status(), 401);
  await link(a, "Forgot password?").click();
  await a.getByLabel("Email", { exact: true }).fill(first.email);
  await a.locator("select").selectOption("forgot-id");
  await button(a, "Account recovery").click();
  await expect(a.getByText(/instructions are in/)).toBeVisible();
  assert((await mail(first.email, "Account ID:%")).endsWith(first.id));
  await a.goto("/recover");
  await a.getByLabel("Email", { exact: true }).fill(first.email);
  await button(a, "Account recovery").click();
  await expect(a.getByText(/instructions are in/)).toBeVisible();
  await a.goto(await mail(first.email, "%/reset#%"));
  first.password = randomBytes(16).toString("hex");
  await a.getByLabel("New password").fill(first.password);
  await button(a, "Reset password").click();
  await expect(a.getByText(/Password updated/)).toBeVisible();
  await login(a, first.id, first.password);
  await a.waitForURL("**/student");
  await a.goto("/admin");
  await a.waitForURL("**/student");
  await a.goto("/mfa");
  await a.waitForURL("**/student");
  assert.equal((await api(a, "admin-data")).status(), 403);
  assert.equal((await api(a, "batch", { name: "denied" })).status(), 403);
  await admin.goto("/mfa");
  await admin.waitForURL("**/login");
  await admin.goto("/");
  await link(admin, "Log in").click();
  await login(admin, owner.login, owner.password);
  await admin.waitForURL("**/mfa");
  assert.equal((await api(admin, "admin-data")).status(), 401);
  const [last] = await sql`select last_step from account where login='OWNER'`;
  while (Math.floor(Date.now() / 30000) <= Number(last.last_step))
    await new Promise((resolve) => setTimeout(resolve, 500));
  await admin
    .getByLabel("Authenticator code")
    .fill(authenticator(owner.secret, "OWNER").generate());
  await button(admin, "Verify your identity").click();
  await admin.waitForURL("**/admin");
  await expect(admin.getByRole("heading", { name: "Enrollment review" })).toBeVisible();
  console.log("Passed recovery, logout, student role restrictions and admin MFA");
  const batch = "A/L 2027 " + code,
    course = "Applied Mathematics " + code,
    month = "Mechanics month " + code,
    title = "Displacement " + code;
  await admin.getByText("Course catalog", { exact: true }).click();
  const form = (name) => admin.locator("form").filter({ has: button(admin, name) });
  await form("Create batch").getByLabel("Batch", { exact: true }).fill(batch);
  await button(admin, "Create batch").click();
  await expect(form("Create course").getByRole("option", { name: batch })).toHaveCount(1);
  await form("Create course").getByLabel("Batch").selectOption({ label: batch });
  await form("Create course").getByLabel("Course", { exact: true }).fill(course);
  await button(admin, "Create course").click();
  await expect(form("Create month").getByRole("option", { name: course })).toHaveCount(1);
  const m = form("Create month");
  await m.getByLabel("Course", { exact: true }).selectOption({ label: course });
  await m.getByLabel("Priced month").fill(month);
  await m.getByLabel("Price in LKR").fill("2500");
  const date = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  await m.getByLabel("Access starts").fill(date(-10));
  await m.getByLabel("Access ends").fill(date(30));
  await m.getByLabel("Payment instructions").fill("Synthetic transfer for local review only.");
  await button(admin, "Create month").click();
  const l = form("Create lesson");
  await expect(l.getByRole("option", { name: month })).toHaveCount(1);
  await l.getByLabel("Priced month").selectOption({ label: month });
  await l.getByLabel("Lesson", { exact: true }).fill(title);
  await l.getByLabel("YouTube recording link (optional)").fill("https://youtu.be/dQw4w9WgXcQ");
  await l
    .getByLabel("Lesson content")
    .fill("Displacement equals the signed area under the velocity graph.");
  await Promise.all([
    admin.waitForResponse((r) => r.url().endsWith("/api/new-lesson") && r.status() === 200),
    button(admin, "Create lesson").click(),
  ]);
  const [lesson] = await sql`select l.id,l.month from lesson l where title=${title}`;
  await submit(a, "Submit enrollment", month);
  await submit(b, "Submit enrollment", month);
  await admin.reload();
  const card = (person) =>
    admin
      .locator("article")
      .filter({ has: admin.getByRole("heading", { name: new RegExp(person.id) }) });
  await card(first).locator("select").selectOption("requested");
  await card(first).getByRole("textbox").fill("Please replace the sample slip.");
  await card(first).getByRole("button", { name: "Record decision" }).click();
  await expect(card(first).locator("strong")).toHaveText("Information requested");
  await submit(a, "Replace slip", month);
  await admin.reload();
  const slipUrl = await card(first)
    .getByRole("link", { name: "Open private slip" })
    .getAttribute("href");
  assert.equal((await admin.request.get(slipUrl)).status(), 200);
  assert.equal((await a.request.get(slipUrl)).status(), 200);
  assert.equal((await b.request.get(slipUrl)).status(), 403);
  await card(first).getByRole("button", { name: "Record decision" }).click();
  await expect(card(first).locator("strong")).toHaveText("Approved");
  const reqId = Number(slipUrl.split("/").pop());
  for (const response of await Promise.all(
    [1, 2].map(() => api(admin, "review", { id: reqId, status: "approved" })),
  ))
    assert.equal(response.status(), 200);
  const [count] = await sql`select count(*) n from access_grant where month=${lesson.month}`;
  assert.equal(Number(count.n), 1);
  const [events] =
    await sql`select count(*) n from review_history where enrollment=${reqId} and action='approved'`;
  assert.equal(Number(events.n), 1);
  await card(second).locator("select").selectOption("rejected");
  await card(second).getByRole("textbox").fill("Sample transaction did not match.");
  await card(second).getByRole("button", { name: "Record decision" }).click();
  await expect(card(second).locator("strong")).toHaveText("Rejected");
  await shot(admin, "admin");
  await a.goto("/classes");
  await expect(a.getByText("YouTube recording")).toBeVisible();
  await button(a, title).click();
  await expect(
    a.getByText("Displacement equals the signed area under the velocity graph."),
  ).toBeVisible();
  await expect(
    a.locator('iframe[src*="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]'),
  ).toBeVisible();
  assert.equal((await api(b, "lesson?id=" + lesson.id)).status(), 403);
  await sql`update month set ends=${date(-1)} where id=${lesson.month}`;
  assert.equal((await api(a, "lesson?id=" + lesson.id)).status(), 403);
  await sql`update month set ends=${date(30)} where id=${lesson.month}`;
  // Revoke a separate sample month so the first account keeps an approved lesson for the teacher’s review.
  const [{ course: courseId }] = await sql`select course from month where id=${lesson.month}`;
  const extra = "Revocation check " + code;
  assert.equal(
    (
      await api(admin, "month", {
        course: courseId,
        name: extra,
        price: 0,
        starts: date(-1),
        ends: date(2),
        instructions: "Synthetic sample",
      })
    ).status(),
    200,
  );
  const [extraMonth] = await sql`select id from month where course=${courseId} and name=${extra}`;
  assert.equal(
    (
      await api(admin, "new-lesson", { month: extraMonth.id, title: extra, body: "Private sample" })
    ).status(),
    200,
  );
  await submit(a, "Submit enrollment", extra);
  const [extraRequest] = await sql`select id from enrollment where month=${extraMonth.id}`;
  const approve = () => api(admin, "review", { id: extraRequest.id, status: "approved" });
  for (const r of await Promise.all([approve(), approve()])) assert.equal(r.status(), 200);
  const [extraLesson] = await sql`select id from lesson where month=${extraMonth.id}`;
  assert.equal((await api(a, "lesson?id=" + extraLesson.id)).status(), 200);
  assert.equal(
    (
      await api(admin, "review", {
        id: extraRequest.id,
        status: "revoked",
        note: "Synthetic revocation check",
      })
    ).status(),
    200,
  );
  assert.equal((await api(a, "lesson?id=" + extraLesson.id)).status(), 403);
  await a.getByRole("button", { name: "සිං", exact: true }).click();
  await a.getByRole("button", { name: "Toggle theme" }).click();
  await a.setViewportSize({ width: 390, height: 844 });
  await a.reload();
  await expect(a.locator("html")).toHaveAttribute("lang", "si");
  await expect(a.locator("html")).not.toHaveClass(/dark/);
  await a.getByRole("button", { name: "ඉවත් වන්න" }).click();
  await a.waitForURL("**/login");
  await a.getByLabel("ගිණුම් අංකය").focus();
  await expect(a.getByLabel("ගිණුම් අංකය")).toBeFocused();
  assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await writeFile(
    join(directory, "review-students.json"),
    JSON.stringify([first, second], null, 2),
    { mode: 0o600 },
  );
  console.log(
    "Passed catalog, private slips, replacement, rejection, approval retries, scoped lesson access, expiry, revocation and Sinhala mobile preferences.",
  );
} finally {
  await browser.close();
  await sql.end();
}
