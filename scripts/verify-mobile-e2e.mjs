// Live HTTP verification of Phase 6 mobile companion flows against the running LAN backend.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { database, directory } from "../server/local.mjs";
import { authenticator, passwordHash } from "../server/security.mjs";

const port = Number(process.env.IA_REVIEW_PORT || 5180);
const lanBase = process.env.IA_MOBILE_BASE || `http://127.0.0.1:${port}`;
const webBase = `http://127.0.0.1:${port}`;
const sql = database();
const owner = JSON.parse(await readFile(join(directory, "review-owner.json"), "utf8"));
const code = randomBytes(3).toString("hex");

function makePngBase64() {
  const png = new PNG({ width: 8, height: 8 });
  png.data.fill(180);
  return PNG.sync.write(png).toString("base64");
}

function makePdfBase64() {
  return Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n").toString("base64");
}

async function webPost(action, body, cookie = "") {
  const headers = { "content-type": "application/json", origin: webBase };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${webBase}/api/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const m = setCookie.match(/ia_session=([^;]+)/);
  return { status: res.status, json: await res.json(), cookie: m ? `ia_session=${m[1]}` : "" };
}

async function mobilePost(action, body, token = "") {
  const headers = { "content-type": "application/json", "x-ia-client": "mobile", "cache-control": "no-store" };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${lanBase}/api/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json(), headers: res.headers };
}

async function mobileGet(action, token = "") {
  const headers = { "x-ia-client": "mobile", "cache-control": "no-store" };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${lanBase}/api/${action}`, { method: "GET", headers });
  const ct = res.headers.get("content-type") || "";
  const json = ct.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, headers: res.headers };
}

try {
  // 1. Owner web MFA login
  const [last] = await sql`select last_step from account where login = ${owner.login}`;
  while (Math.floor(Date.now() / 30000) <= Number(last.last_step)) {
    await new Promise((r) => setTimeout(r, 500));
  }
  const pend = await webPost("login", { login: owner.login, password: owner.password });
  assert.equal(pend.status, 200);
  const mfa = await webPost(
    "mfa",
    { code: authenticator(owner.secret, owner.login).generate() },
    pend.cookie,
  );
  assert.equal(mfa.status, 200);
  const ownerCookie = mfa.cookie;

  // 2. Provision two synthetic students
  const pass = "MobileLivePass!2026";
  const hash = await passwordHash(pass);
  const loginA = `IAMOB_A_${code}`.toUpperCase();
  const loginB = `IAMOB_B_${code}`.toUpperCase();
  await sql`
    insert into account(login, email, name, role, password, verified, secret)
    values
      (${loginA}, ${`moba.${code}@example.test`}, 'Mobile Student A', 'student', ${hash}, true, ''),
      (${loginB}, ${`mobb.${code}@example.test`}, 'Mobile Student B', 'student', ${hash}, true, '')
  `;

  // 3. Mobile login over LAN/local URL -> Bearer tokens
  const resA = await mobilePost("login", { login: loginA, password: pass });
  assert.equal(resA.status, 200);
  assert.match(resA.json.token, /^[a-f0-9]{64}$/);
  const tokenA = resA.json.token;

  const resB = await mobilePost("login", { login: loginB, password: pass });
  assert.equal(resB.status, 200);
  const tokenB = resB.json.token;

  // Session restoration via GET /api/me
  const meA = await mobileGet("me", tokenA);
  assert.equal(meA.status, 200);
  assert.equal(meA.json.login, loginA);
  assert.ok((meA.headers.get("cache-control") || "").includes("no-store"));

  // 4. Create course month + lesson + approve Student A
  const [batch] = await sql`insert into batch(name) values(${`MobBatch ${code}`}) returning id`;
  const [course] = await sql`insert into course(batch, name) values(${batch.id}, 'Combined Maths') returning id`;
  const [month] = await sql`
    insert into month(course, name, price, instructions, starts, ends)
    values(${course.id}, ${`Dec ${code}`}, 4500, 'Transfer slip', current_date - 2, current_date + 20)
    returning id
  `;
  const [lesson] = await sql`
    insert into lesson(month, title, body, video_url)
    values(${month.id}, ${`Kinematics Lesson ${code}`}, 'Displacement is signed area.', 'https://youtu.be/dQw4w9WgXcQ')
    returning id
  `;
  assert.equal((await mobilePost("enroll", { month: month.id, image: makePngBase64() }, tokenA)).status, 200);
  const [enr] = await sql`select id from enrollment where month = ${month.id} order by id desc limit 1`;
  assert.equal(
    (await webPost("review", { id: enr.id, status: "approved", note: "Approved" }, ownerCookie)).status,
    200,
  );

  // Student A reads My Classes + approved lesson; Student B is denied (403)
  const stuA = await mobileGet("student-data", tokenA);
  assert.equal(stuA.status, 200);
  assert.ok(stuA.json.lessons.some((l) => l.id === lesson.id));
  assert.equal((await mobileGet(`lesson?id=${lesson.id}`, tokenA)).status, 200);
  assert.equal((await mobileGet(`lesson?id=${lesson.id}`, tokenB)).status, 403);

  // 5. Paper batch + released paper + Student B deep-link denial
  const pb = await webPost(
    "paper-batch",
    { exam_year: 2026, class_name: `MobPapers ${code}`, active_window: "Term 1" },
    ownerCookie,
  );
  assert.equal(pb.status, 200);
  const batchId = Number(pb.json.id);

  assert.equal((await mobilePost("paper-access-request", { paper_batch: batchId }, tokenA)).status, 200);
  const [acc] = await sql`select id from paper_batch_access where paper_batch = ${batchId} order by id desc limit 1`;
  assert.equal(
    (await webPost("paper-access-review", { id: acc.id, status: "approved", note: "Approved" }, ownerCookie)).status,
    200,
  );

  const paper = await webPost(
    "paper-create",
    {
      paper_batch: batchId,
      title: `Mob Paper ${code}`,
      assessment_window: "Term 1",
      max_marks: 100,
      paper_release_at: "2026-01-01T08:00",
      paper_pdf: makePdfBase64(),
      paper_filename: "mob-paper.pdf",
    },
    ownerCookie,
  );
  assert.equal(paper.status, 200);
  const paperId = Number(paper.json.id);

  // Student A opens paper (200 + private no-store); Student B deep-link attempt is denied (403)!
  const pdfA = await mobileGet(`paper-file/${paperId}/paper`, tokenA);
  assert.equal(pdfA.status, 200);
  assert.ok((pdfA.headers.get("cache-control") || "").includes("no-store"));
  const pdfB = await mobileGet(`paper-file/${paperId}/paper`, tokenB);
  assert.equal(pdfB.status, 403);

  // 6. Group announcement + notification recheck after revocation + local-demo $0 tutor
  const grp = await webPost(
    "group-create",
    { paper_batch: batchId, name: `Notices ${code}`, mode: "announcement" },
    ownerCookie,
  );
  assert.equal(grp.status, 200);
  const groupId = Number(grp.json.id);
  assert.equal(
    (await webPost("group-send", { group_id: groupId, body: "Exam starts 8 AM.", pinned: true }, ownerCookie)).status,
    200,
  );
  assert.equal((await mobileGet(`group-messages?group_id=${groupId}`, tokenA)).status, 200);

  // Revoke Student A -> opening notification rechecks membership and gets 403!
  assert.equal(
    (await webPost("paper-access-review", { id: acc.id, status: "revoked", note: "Revoked" }, ownerCookie)).status,
    200,
  );
  assert.equal((await mobileGet(`group-messages?group_id=${groupId}`, tokenA)).status, 403);

  // Local-demo $0 tutor
  const tut = await mobilePost(
    "tutor-ask",
    { context_key: "velocity-challenge", action: "hint", language: "si", prompt: "මට ඉඟියක් දෙන්න." },
    tokenA,
  );
  assert.equal(tut.status, 200);
  assert.equal(tut.json.turn.provider_mode, "local-demo");

  // 7. Logout invalidates Bearer session
  assert.equal((await mobilePost("logout", {}, tokenA)).status, 200);
  assert.equal((await mobileGet("me", tokenA)).status, 401);

  console.log(`Live mobile HTTP verification passed against ${lanBase}!`);
} finally {
  await sql.end();
}
