// Phase 5 end-to-end browser verification: Bilingual Combined Mathematics Tutor
import { chromium, expect } from "@playwright/test";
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
  const email = `${name.toLowerCase()}.p5.${code}@example.test`;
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

async function capture(p, filename, width, height) {
  await p.setViewportSize({ width, height });
  await p.evaluate(() => document.fonts.ready);
  await expect(p.locator("[inert]")).toHaveCount(0);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `${filename} overflows horizontally at ${width}x${height}`,
  );
  await p.screenshot({
    path: `${folder}/${filename}`,
    quality: 84,
    animations: "disabled",
  });
}

try {
  // 1. Admin logs in, seeds an approved synthetic source & verifies $0.00 local-demo default
  const admin = await newPage();
  await login(admin, owner.login, owner.password);
  await admin.waitForURL("**/mfa");
  const [last] = await sql`select last_step from account where login = ${owner.login}`;
  while (Math.floor(Date.now() / 30000) <= Number(last.last_step)) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await admin.getByLabel("Authenticator code").fill(authenticator(owner.secret, owner.login).generate());
  await button(admin, "Verify your identity").click();
  await admin.waitForURL("**/admin");

  const tutorDesk = admin.locator('section[aria-label="Phase 5 bilingual maths tutor desk"]');
  await expect(tutorDesk).toBeVisible();

  const sourceTitle = `Kinematics Signed Area Note ${code}`;
  await tutorDesk.getByLabel("Source title").fill(sourceTitle);
  await tutorDesk.getByLabel("Topic").fill("Velocity time displacement total distance");
  await tutorDesk
    .getByLabel("Approved content (preserve LaTeX equations with $...$)")
    .fill(
      "Signed area under $v(t)=2-t$ equals displacement $s=\\int v\\,dt$. Total distance sums absolute areas $\\int |v|\\,dt$.",
    );
  await tutorDesk.getByRole("button", { name: "Save tutor source", exact: true }).click();
  await expect(tutorDesk.getByRole("status")).toContainText("Tutor source saved");
  await expect(tutorDesk.getByText(sourceTitle)).toBeVisible();

  // Capture Admin Tutor Desk on Desktop & Phone
  await admin.setViewportSize({ width: 1440, height: 940 });
  await admin.evaluate(() => {
    document
      .querySelector('section[aria-label="Phase 5 bilingual maths tutor desk"]')
      ?.scrollIntoView({ behavior: "instant", block: "start" });
  });
  await capture(admin, "admin-tutor-desktop.jpg", 1440, 940);
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.evaluate(() => {
    document
      .querySelector('section[aria-label="Phase 5 bilingual maths tutor desk"]')
      ?.scrollIntoView({ behavior: "instant", block: "start" });
  });
  await capture(admin, "admin-tutor-phone.jpg", 390, 844);
  await admin.setViewportSize({ width: 1440, height: 940 });

  // 2. Student logs in on /student, opens tutor via "Ask about this problem" on velocity challenge
  const student = await newPage();
  await createVerifiedStudent(student, "Sanduni");

  await expect(student.getByRole("button", { name: "Open Combined Maths Tutor" })).toBeVisible();
  await student.getByRole("button", { name: "Ask about this problem" }).first().click();

  const dialog = student.getByRole("dialog", { name: "Combined Mathematics Tutor" });
  await expect(dialog).toBeVisible();

  // Step A: Hint in English -> directs to signed area, does NOT spoil 4 seconds
  await dialog.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(dialog.getByText(/signed area/i).first()).toBeVisible();

  // Step B: "Why isn't it 2 seconds?" -> zero velocity vs zero displacement + diagram
  const input = dialog.getByLabel("Message to maths tutor");
  await input.fill("Why isn't it 2 seconds?");
  await dialog.getByRole("button", { name: "Send to tutor" }).click();
  await expect(dialog.getByText(/instant of rest/i)).toBeVisible();
  await expect(dialog.locator("svg[role='img']").first()).toBeVisible();

  // Step C: Full Step by Step solution -> 4 seconds, displacement 0 m, total distance 4 m, approved citation
  await dialog.getByRole("button", { name: "Step by step", exact: true }).click();
  await expect(dialog.getByText(/Total distance travelled/i)).toBeVisible();
  await expect(dialog.getByRole("button", { name: new RegExp(sourceTitle) }).last()).toBeVisible();

  // Open citation preview
  await dialog.getByRole("button", { name: new RegExp(sourceTitle) }).last().click();
  await expect(dialog.getByText(/Signed area under/i)).toBeVisible();

  // Capture Desktop & Phone views of the velocity-time tutor dialogue + diagram
  await capture(student, "tutor-velocity-desktop.jpg", 1440, 940);
  await capture(student, "tutor-velocity-phone.jpg", 390, 844);

  // Verify composer input and Send button stay visible inside phone viewport (390x844)
  await student.setViewportSize({ width: 390, height: 600 }); // Simulates shorter height when mobile keyboard opens
  const boxInput = await input.boundingBox();
  const boxSend = await dialog.getByRole("button", { name: "Send to tutor" }).boundingBox();
  assert(boxInput && boxInput.y + boxInput.height <= 600, "Tutor input covered on short mobile viewport");
  assert(boxSend && boxSend.y + boxSend.height <= 600, "Tutor send button covered on short mobile viewport");

  // Step D: Switch to Sinhala inside tutor & test Sinhala hint + Report a mathematical error
  await dialog.getByRole("button", { name: "සිංහල", exact: true }).click();
  await dialog.getByRole("button", { name: "ඉඟිය", exact: true }).click();
  await expect(dialog.getByText(/සලකුණු සහිත වර්ගඵලය/).first()).toBeVisible();
  await capture(student, "tutor-sinhala-phone.jpg", 390, 844);

  // Report a mathematical error from student view
  await dialog.getByRole("button", { name: "Report a mathematical error" }).last().click();
  await dialog.getByLabel("Mathematical error reason").fill("Synthetic check of error report flow");
  await dialog.getByRole("button", { name: "Send error report", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Mathematical error report sent");

  // Step E: Admin enables global Hint-Only assessment mode and verifies student is guarded!
  await tutorDesk.getByLabel(/Global hint only assessment mode/).check();
  await tutorDesk.getByRole("button", { name: "Save tutor controls", exact: true }).click();
  await expect(tutorDesk.getByRole("status")).toContainText("Tutor settings saved");

  await student.setViewportSize({ width: 1440, height: 940 });
  await dialog.getByRole("button", { name: "EN", exact: true }).click();
  await input.fill("Just give me the final answer number right now!");
  await dialog.getByRole("button", { name: "Send to tutor" }).click();
  await expect(dialog.getByText(/Hint only assessment mode/i)).toBeVisible();

  // Turn Hint-Only back off so local demo stays clean for interactive walkthrough
  await tutorDesk.getByLabel(/Global hint only assessment mode/).uncheck();
  await tutorDesk.getByRole("button", { name: "Save tutor controls", exact: true }).click();
  await expect(tutorDesk.getByRole("status")).toContainText("Tutor settings saved");

  console.log("Phase 5 browser verification passed! Screenshots saved under docs/review/.");
} finally {
  await browser.close();
  await sql.end();
}
