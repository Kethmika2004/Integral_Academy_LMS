// Repeatable local one-batch pilot rehearsal for Integral Academy.
// Runs against an isolated disposable EmbeddedPostgres instance on port 55436 (never touches the
// working database or normal startup) and exercises the full operator + student lifecycle:
//   1. First-owner setup & TOTP MFA sign-in
//   2. Issuing & recovering a student account (signup -> verify -> Student ID -> forgot-id & reset-password)
//   3. Creating a batch, course, priced class month, and lesson with a YouTube recording
//   4. Student bank slip submission -> Admin approval -> Playing/retrieving the in-lesson recording
//   5. Releasing a paper and its marking scheme at different Colombo times (paper unlocked, scheme locked -> unlocked)
//   6. Recording and correcting a mark with audit reason (mark_history)
//   7. Creating a batch announcement group & sending a pinned batch notice -> student notification check
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const rootTmp = await mkdtemp(join(tmpdir(), "ia-pilot-rehearsal-"));
const envDir = join(rootTmp, "env");
let pg;

try {
  await mkdir(envDir, { recursive: true, mode: 0o700 });
  const password = randomBytes(24).toString("hex");
  await writeFile(join(envDir, "database.json"), JSON.stringify({ port: 55436, password }), { mode: 0o600 });
  pg = new EmbeddedPostgres({
    databaseDir: join(envDir, "pg"),
    user: "academy",
    password,
    port: 55436,
    autoRehydrateSymlinks: true,
    persistent: false,
    postgresFlags: ["-h", "127.0.0.1", "-c", "timezone=Asia/Colombo"],
    authMethod: "scram-sha-256",
  });
  await pg.initialise();
  await pg.start();

  const out = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { migrate } from "./server/migrate.mjs";
import { database } from "./server/local.mjs";
import { api, closeDb } from "./server/api.mjs";
import { authenticator, newSecret, passwordHash } from "./server/security.mjs";

const ORIGIN = "http://127.0.0.1:5180";
await migrate("integral");
const sql = database("integral");

const cookieOf = (res) => {
  const m = (res.headers.get("set-cookie") || "").match(/ia_session=([^;]+)/);
  return m ? "ia_session=" + m[1] : "";
};
const webPost = async (action, body, cookie = "") => {
  const headers = { "content-type": "application/json", origin: ORIGIN };
  if (cookie) headers.cookie = cookie;
  const res = await api(new Request(ORIGIN + "/api/" + action, { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json(), cookie: cookieOf(res) };
};
const mobilePost = async (action, body, token = "") => {
  const headers = { "content-type": "application/json", "x-ia-client": "mobile" };
  if (token) headers.authorization = "Bearer " + token;
  const res = await api(new Request("http://192.168.32.31:5180/api/" + action, { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};
const mobileGet = async (action, token) => {
  const res = await api(new Request("http://192.168.32.31:5180/api/" + action, { method: "GET", headers: { "x-ia-client": "mobile", authorization: "Bearer " + token } }));
  return { status: res.status, json: (res.headers.get("content-type") || "").includes("json") ? await res.json() : null };
};
const makePngBase64 = () => {
  const png = new PNG({ width: 8, height: 8 });
  png.data.fill(200);
  return PNG.sync.write(png).toString("base64");
};
const makePdfBase64 = (tag) => Buffer.from("%PDF-1.4\\n% " + tag + "\\n%%EOF\\n").toString("base64");
const latestInbox = async (email, pat) => {
  const [r] = await sql\`select message from inbox where recipient=\${email} and message like \${pat} order by id desc limit 1\`;
  return r?.message;
};

try {
  // 1. First-owner setup & TOTP MFA
  const ownerSecret = newSecret();
  const ownerPass = "RehearsalOwner!2026";
  await sql\`insert into account(login,email,name,role,password,verified,secret) values('OWNER','owner.rehearsal@example.test','Pilot Teacher','owner',\${await passwordHash(ownerPass)},true,\${ownerSecret})\`;
  const p1 = await webPost("login", { login: "OWNER", password: ownerPass });
  const mfa = await webPost("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, p1.cookie);
  assert.equal(mfa.status, 200);
  const ownerCookie = mfa.cookie;
  console.log("Step 1 OK: First-owner setup & TOTP MFA sign-in");

  // 2. Issuing & recovering a student account
  const stuEmail = "pilot.student1@example.test";
  const stuPass1 = "PilotStudentPass!2026";
  const stuPass2 = "PilotResetPass!!2026";
  assert.equal((await mobilePost("signup", { name: "Pilot Student 1", email: stuEmail, password: stuPass1 })).status, 200);
  const verifyToken = (await latestInbox(stuEmail, "%/verify#%")).split("#")[1];
  const verifyRes = await mobilePost("verify", { token: verifyToken, password: stuPass1 });
  assert.equal(verifyRes.status, 200);
  const stuLogin = verifyRes.json.login;
  assert.equal((await mobilePost("forgot-id", { email: stuEmail })).status, 200);
  assert.ok((await latestInbox(stuEmail, "Account ID:%")).includes(stuLogin));
  assert.equal((await mobilePost("forgot-password", { email: stuEmail })).status, 200);
  const resetToken = (await latestInbox(stuEmail, "%/reset#%")).split("#")[1];
  assert.equal((await mobilePost("reset", { token: resetToken, password: stuPass2 })).status, 200);
  const stuToken = (await mobilePost("login", { login: stuLogin, password: stuPass2 })).json.token;
  assert.match(stuToken, /^[a-f0-9]{64}$/);
  console.log("Step 2 OK: Student issued (" + stuLogin + ") & recovery verified");

  // 3. Create batch, course, priced month, and lesson with YouTube recording
  assert.equal((await webPost("batch", { name: "2026 A/L Pilot Batch" }, ownerCookie)).status, 200);
  const [batch] = await sql\`select id from batch order by id desc limit 1\`;
  assert.equal((await webPost("course", { batch: batch.id, name: "Combined Mathematics" }, ownerCookie)).status, 200);
  const [course] = await sql\`select id from course order by id desc limit 1\`;
  const starts = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const ends = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  assert.equal((await webPost("month", { course: course.id, name: "Month 01 · Kinematics", price: 4500, starts, ends, instructions: "Synthetic Bank Transfer Account 0001" }, ownerCookie)).status, 200);
  const [month] = await sql\`select id from month order by id desc limit 1\`;
  assert.equal((await webPost("new-lesson", { month: month.id, title: "Velocity-Time Signed Area", body: "Signed area equals displacement.", video_url: "https://youtu.be/M7lc1UVf-VE" }, ownerCookie)).status, 200);
  const [lesson] = await sql\`select id from lesson order by id desc limit 1\`;
  console.log("Step 3 OK: Class month & lesson recording created");

  // 4. Student submits slip -> Admin approves -> Student accesses lesson & recording details
  assert.equal((await mobilePost("enroll", { month: month.id, image: makePngBase64() }, stuToken)).status, 200);
  const [enr] = await sql\`select id from enrollment order by id desc limit 1\`;
  assert.equal((await webPost("review", { id: enr.id, status: "approved" }, ownerCookie)).status, 200);
  const lessonRes = await mobileGet("lesson?id=" + lesson.id, stuToken);
  assert.equal(lessonRes.status, 200);
  assert.equal(lessonRes.json.video_id, "M7lc1UVf-VE");
  assert.ok(lessonRes.json.embed_url.includes("https://www.youtube.com/embed/M7lc1UVf-VE"));
  console.log("Step 4 OK: Slip approved & lesson recording details unlocked");

  // 5. Release paper and marking scheme at different times
  const pb = await webPost("paper-batch", { exam_year: 2026, class_name: "Pilot Paper Class", active_window: "Term 1", bundled_month: month.id }, ownerCookie);
  assert.equal(pb.status, 200);
  const pbId = Number(pb.json.id);
  const paper = await webPost("paper-create", {
    paper_batch: pbId,
    title: "Pilot Paper 01",
    assessment_window: "Term 1",
    max_marks: 100,
    paper_release_at: "2026-01-01T08:00",
    paper_pdf: makePdfBase64("PILOT-PAPER-01"),
    paper_filename: "pilot-paper-01.pdf",
  }, ownerCookie);
  const paperId = Number(paper.json.id);
  const futureTime = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16);
  assert.equal((await webPost("paper-scheme", { id: paperId, scheme_release_at: futureTime, scheme_pdf: makePdfBase64("PILOT-SCHEME-01"), scheme_filename: "pilot-scheme-01.pdf" }, ownerCookie)).status, 200);
  assert.equal((await mobileGet("paper-file/" + paperId + "/paper", stuToken)).status, 200);
  assert.equal((await mobileGet("paper-file/" + paperId + "/scheme", stuToken)).status, 403);
  // Advance scheme release time to past -> scheme unlocks
  assert.equal((await webPost("paper-scheme", { id: paperId, scheme_release_at: "2026-01-01T12:00", scheme_pdf: makePdfBase64("PILOT-SCHEME-01"), scheme_filename: "pilot-scheme-01.pdf" }, ownerCookie)).status, 200);
  assert.equal((await mobileGet("paper-file/" + paperId + "/scheme", stuToken)).status, 200);
  console.log("Step 5 OK: Paper & marking scheme staggered release verified");

  // 6. Record & correct a mark with audit reason
  assert.equal((await webPost("mark-save", { paper: paperId, student_login: stuLogin, status: "scored", score: 82, note: "First check", reason: "Initial entry" }, ownerCookie)).status, 200);
  assert.equal((await webPost("mark-save", { paper: paperId, student_login: stuLogin, status: "scored", score: 88, note: "Q3 re-totaled", reason: "Corrected addition error in Q3" }, ownerCookie)).status, 200);
  const [histCount] = await sql\`select count(*)::int n from mark_history where paper=\${paperId}\`;
  assert.equal(histCount.n, 2);
  console.log("Step 6 OK: Mark entry & audited correction verified (82 -> 88)");

  // 7. Send a batch notice & verify student notification delivery
  const grp = await webPost("group-create", { paper_batch: pbId, name: "2026 Pilot Notices", mode: "announcement" }, ownerCookie);
  assert.equal(grp.status, 200);
  const grpId = Number(grp.json.id);
  assert.equal((await webPost("group-send", { group_id: grpId, body: "Paper 01 marking scheme is now released.", pinned: true }, ownerCookie)).status, 200);
  const notifs = await mobileGet("notifications", stuToken);
  assert.equal(notifs.status, 200);
  assert.ok(notifs.json.unread >= 1);
  assert.ok(notifs.json.items.some((n) => n.group_id === grpId));
  console.log("Step 7 OK: Batch notice delivered & unread notification verified");
  console.log("ONE-BATCH PILOT REHEARSAL PASSED!");
} finally {
  await closeDb();
  await sql.end();
}
`,
    ],
    { env: { ...process.env, IA_LOCAL_DIR: envDir, IA_PG_DATABASE: "integral" }, encoding: "utf8" },
  );
  console.log(out.trim());
} finally {
  if (pg) await pg.stop().catch(() => {});
  await rm(rootTmp, { recursive: true, force: true }).catch(() => {});
}
