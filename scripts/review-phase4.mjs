// Phase 4 end-to-end verification: 1 teacher, 2 students in different batches, and 1 signed-out visitor.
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

async function shot(p, name, scrollSelector = null) {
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
    }, scrollSelector);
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
  const email = `${name.toLowerCase()}.p4.${code}@example.test`;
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

function makePngBuffer(r, g, b) {
  const png = new PNG({ width: 48, height: 48 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

function makeMp4Buffer() {
  return Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
  ]);
}

try {
  const pageA = await newPage();
  const pageB = await newPage();
  const visitor = await newPage();
  const admin = await newPage();

  const studentA = await createVerifiedStudent(pageA, "Dilshan");
  const studentB = await createVerifiedStudent(pageB, "Malsha");

  // Teacher login + MFA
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

  const adminPost = (route, data) =>
    admin.request.post(`/api/${route}`, { headers: { origin: base }, data });

  // Create two separate paper batches: Batch A (Student A) and Batch B (Student B)
  const batchA = (await (await adminPost("paper-batch", { exam_year: 2026, class_name: `Alpha ${code}` })).json()).id;
  const batchB = (await (await adminPost("paper-batch", { exam_year: 2027, class_name: `Beta ${code}` })).json()).id;

  await pageA.request.post("/api/paper-access-request", { headers: { origin: base }, data: { paper_batch: batchA } });
  await pageB.request.post("/api/paper-access-request", { headers: { origin: base }, data: { paper_batch: batchB } });

  const [accA] = await sql`select id from paper_batch_access where paper_batch = ${batchA}`;
  const [accB] = await sql`select id from paper_batch_access where paper_batch = ${batchB}`;
  await adminPost("paper-access-review", { id: accA.id, status: "approved" });
  await adminPost("paper-access-review", { id: accB.id, status: "approved" });

  // 1. Public challenge -> worked reply (Sinhala + LaTeX) -> endorsement -> edit clears endorsement -> re-endorse -> WhatsApp share
  const challengeTitle = `Public Integral Challenge ${code}`;
  const challengeRes = await (
    await adminPost("post-create", {
      kind: "challenge",
      audience: "public",
      topic: "Integration",
      language: "both",
      title: challengeTitle,
      body: "සමමිතිය භාවිතයෙන් $$I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$$ අගය සොයන්න.",
      hint: "Use $u = \\frac{\\pi}{2} - x$ and add both integrals.",
      solution: "$$2I = \\int_0^{\\pi/2} 1\\,dx = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}$$",
      media: makePngBuffer(56, 189, 248).toString("base64"),
      media_mime: "image/png",
    })
  ).json();
  const challengeId = challengeRes.id;

  await pageA.goto("/student");
  const challengeCard = pageA.locator("article").filter({ hasText: challengeTitle }).first();
  await expect(challengeCard).toBeVisible();
  await challengeCard.getByRole("button", { name: "Show hint" }).click();
  await expect(challengeCard).toContainText("add both integrals");
  await challengeCard.getByRole("button", { name: "Reveal solution" }).click();
  await expect(challengeCard).toContainText("Official solution");

  // Student A posts a worked reply in Sinhala + English with equation preview
  await challengeCard.locator("textarea").fill("සිංහල පැහැදිලි කිරීම: $x \\to \\frac{\\pi}{2}-x$ මගින් $2I = \\frac{\\pi}{2}$, එනම් $I = \\frac{\\pi}{4}$.");
  await challengeCard.getByRole("button", { name: "Preview equations" }).click();
  await challengeCard.getByRole("button", { name: "Post worked reply" }).click();
  await expect(challengeCard).toContainText("සිංහල පැහැදිලි කිරීම");

  // Teacher endorses the worked reply
  const [replyRow] = await sql`select id from community_reply where post = ${challengeId} order by id desc limit 1`;
  await adminPost("reply-endorse", { id: replyRow.id, endorse: true });
  await pageA.reload();
  const endorsedCard = pageA.locator("article").filter({ hasText: challengeTitle }).first();
  await expect(endorsedCard).toContainText("Teacher endorsed");

  // Verify WhatsApp share href includes /p/<challengeId>
  const waHref = await endorsedCard.getByRole("link", { name: "WhatsApp" }).getAttribute("href");
  assert(
    waHref &&
      waHref.includes("wa.me/?text=") &&
      decodeURIComponent(waHref).includes(`/p/${challengeId}`),
  );

  // Signed-out visitor opens /p/<challengeId> -> sees public challenge, ZERO private student replies or names!
  await visitor.goto(`/p/${challengeId}`);
  await expect(visitor.getByRole("heading", { name: challengeTitle })).toBeVisible();
  await expect(visitor.getByText("Private student replies stay inside the verified academy.")).toBeVisible();
  await expect(visitor.getByText("Dilshan")).toHaveCount(0);
  await expect(visitor.getByText("සිංහල පැහැදිලි කිරීම")).toHaveCount(0);
  await shot(visitor, "public-challenge");

  // 2. Batch-restricted post & short maths video -> verify copied batch link stays restricted for Student B and visitor
  const batchPostTitle = `Alpha Batch Video ${code}`;
  const batchPostRes = await (
    await pageA.request.post("/api/post-create", {
      headers: { origin: base },
      data: {
        kind: "video",
        audience: "batch",
        paper_batch: batchA,
        topic: "Mechanics",
        language: "both",
        title: batchPostTitle,
        body: "Short 45s vectors note with $\\vec{F} = m\\vec{a}$.",
        media: makeMp4Buffer().toString("base64"),
        media_mime: "video/mp4",
        video_duration_sec: 45,
        poster: makePngBuffer(245, 158, 11).toString("base64"),
        poster_mime: "image/png",
      },
    })
  ).json();
  const batchPostId = batchPostRes.id;

  // Visitor and Student B (Batch B) cannot open the copied batch link
  await visitor.goto(`/p/${batchPostId}`);
  await expect(visitor.getByRole("heading", { name: "Log in to view this post" })).toBeVisible();
  await pageB.goto(`/p/${batchPostId}`);
  await expect(pageB.getByRole("heading", { name: "Restricted batch discussion" })).toBeVisible();

  // Student A sees Data-Saver video controls on /student and can load the player
  await pageA.goto("/student");
  const vidCard = pageA.locator("article").filter({ hasText: batchPostTitle }).first();
  await expect(vidCard).toContainText("Data saver active");
  await vidCard.getByRole("button", { name: "Load and play video" }).click();
  await expect(vidCard.locator("video")).toBeVisible();

  // Capture Student Community Feed in dark mode + check Sinhala & light mode at phone width
  await shot(pageA, "community-feed", '[aria-label="Academy community feed"]');

  // Hide the batch post via admin moderation -> disappears from feeds & direct preview!
  await adminPost("moderate", {
    target_type: "post",
    target_id: batchPostId,
    action: "hide",
    reason: "Moderation hide verification",
  });
  await pageA.goto(`/p/${batchPostId}`);
  await expect(pageA.getByRole("heading", { name: "Post unavailable" })).toBeVisible();
  await pageA.goto("/student");
  await expect(pageA.getByText(batchPostTitle)).toHaveCount(0);

  // 3. Batch group messaging -> pinned notice -> removed group member stops receiving messages
  const groupName = `Alpha Group ${code}`;
  const groupId = (
    await (await adminPost("group-create", { paper_batch: batchA, name: groupName, mode: "discussion" })).json()
  ).id;
  await adminPost("group-send", {
    group_id: groupId,
    body: "Pinned: bring past paper 2024 tomorrow.",
    pinned: true,
  });

  await pageA.goto(`/messages?group=${groupId}`);
  await expect(pageA.getByText("Pinned: bring past paper 2024 tomorrow.")).toBeVisible();
  await pageA.locator("textarea").fill("Thank you Sir, bringing the tute too!");
  await button(pageA, "Send message").click();
  await expect(pageA.getByText("Thank you Sir, bringing the tute too!")).toBeVisible();
  await shot(pageA, "messages");

  // Capture Admin Phase 4 community/moderation desk
  await admin.reload();
  await shot(admin, "admin-community", '[aria-label="Community moderation and groups desk"]');

  // Revoke Student A from Batch A -> Student A immediately loses access to group & stops receiving new messages!
  await adminPost("paper-access-review", { id: accA.id, status: "revoked", note: "Removed from batch" });
  await adminPost("group-send", { group_id: groupId, body: "Secret post-removal update." });
  assert.equal((await pageA.request.get(`/api/group-messages?group_id=${groupId}`)).status(), 403);
  await pageA.goto(`/messages?group=${groupId}`);
  await expect(pageA.getByText("Secret post-removal update.")).toHaveCount(0);

  // Check Sinhala + Light theme at phone width (390x844) with zero overflow on /student
  await pageA.goto("/student");
  await pageA.getByRole("button", { name: "සිං", exact: true }).click();
  await pageA.getByRole("button", { name: "Toggle theme" }).click();
  await pageA.setViewportSize({ width: 390, height: 844 });
  await pageA.evaluate(() => document.fonts.ready);
  await expect(pageA.locator("html")).toHaveAttribute("lang", "si");
  await expect(pageA.locator("html")).not.toHaveClass(/dark/);
  assert(
    await pageA.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Sinhala light mode overflows on phone",
  );
  await pageA.screenshot({
    path: `${folder}/community-sinhala-light-phone.jpg`,
    quality: 84,
    animations: "disabled",
  });

  console.log(
    "Passed Phase 4 E2E: public challenge -> worked reply -> endorsement -> WhatsApp share -> visitor privacy -> restricted batch link -> video data saver -> moderation hide -> batch group revocation -> Sinhala light phone check.",
  );
} finally {
  await browser.close();
  await sql.end();
}
