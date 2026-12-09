// Isolated disposable backup & restore drill for Integral Academy.
// Spins up TWO separate disposable EmbeddedPostgres instances in temp directories on dedicated
// ports (55434 & 55435) so the working database (55432) and ~/.integral-academy-local are NEVER touched.
//
// Proves:
//   1. Reviewer opens restored private bank slip (200 image/png, byte-for-byte SHA-256 match)
//   2. Approved student opens restored released paper (200 application/pdf, byte-for-byte SHA-256 match)
//      and profile image (200 image/png, byte-for-byte SHA-256 match)
//   3. Different unapproved student is denied (403)
//   4. Unreleased marking scheme stays locked (403 / upcoming)
//   5. Marks, mark correction history, and approval history match pre-backup state exactly
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { PNG } from "pngjs";
import { authenticator, newSecret, passwordHash } from "../server/security.mjs";

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function makePng(width, height, r, g, b) {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

function makePdf(label) {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [] /Count 0 >>endobj\n% ${label}\ntrailer<< /Root 1 0 R >>\n%%EOF\n`,
    "utf8",
  );
}

async function startDisposablePg(dir, port) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const password = randomBytes(24).toString("hex");
  await writeFile(join(dir, "database.json"), JSON.stringify({ port, password }), { mode: 0o600 });
  const pg = new EmbeddedPostgres({
    databaseDir: join(dir, "pg"),
    user: "academy",
    password,
    port,
    autoRehydrateSymlinks: true,
    persistent: false,
    postgresFlags: ["-h", "127.0.0.1", "-c", "timezone=Asia/Colombo"],
    authMethod: "scram-sha-256",
  });
  await pg.initialise();
  await pg.start();
  return pg;
}

const rootTmp = await mkdtemp(join(tmpdir(), "ia-restore-drill-"));
const srcDir = join(rootTmp, "env-src");
const dstDir = join(rootTmp, "env-dst");
const backupDir = join(rootTmp, "backup-archive");
let pgSrc;
let pgDst;

try {
  console.log("1. Starting isolated disposable source PostgreSQL (port 55434)...");
  pgSrc = await startDisposablePg(srcDir, 55434);

  // Seed source environment in a child process so server/local.mjs binds cleanly to srcDir
  const slipPng = makePng(12, 12, 30, 120, 210);
  const avatarPng = makePng(16, 16, 220, 140, 40);
  const paperPdf = makePdf("DRILL-PAPER-2026-TERM1");
  const schemePdf = makePdf("DRILL-SCHEME-LOCKED-FUTURE");
  const ownerSecret = newSecret();

  const seedPayload = {
    ownerSecret,
    slipBase64: slipPng.toString("base64"),
    avatarBase64: avatarPng.toString("base64"),
    paperBase64: paperPdf.toString("base64"),
    schemeBase64: schemePdf.toString("base64"),
  };
  await writeFile(join(rootTmp, "seed-input.json"), JSON.stringify(seedPayload), { mode: 0o600 });

  const seedOut = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { migrate } from "./server/migrate.mjs";
import { database } from "./server/local.mjs";
import { api, closeDb } from "./server/api.mjs";
import { authenticator, passwordHash } from "./server/security.mjs";

const input = JSON.parse(readFileSync(process.env.SEED_INPUT, "utf8"));
const ORIGIN = "http://127.0.0.1:5180";
await migrate("integral");
const sql = database("integral");

const cookieOf = (res) => {
  const m = (res.headers.get("set-cookie") || "").match(/ia_session=([^;]+)/);
  return m ? "ia_session=" + m[1] : "";
};
const post = async (action, body, cookie = "") => {
  const headers = { "content-type": "application/json", origin: ORIGIN };
  if (cookie) headers.cookie = cookie;
  const res = await api(new Request(ORIGIN + "/api/" + action, { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json(), cookie: cookieOf(res) };
};

try {
  const ownerPass = "DrillOwnerPass!2026";
  const stuPass = "DrillStudentPass!2026";
  await sql\`insert into account(login,email,name,role,password,verified,secret) values('OWNER','owner.drill@example.test','Drill Owner','owner',\${await passwordHash(ownerPass)},true,\${input.ownerSecret})\`;
  await sql\`insert into account(login,email,name,role,password,verified,secret) values
    ('IA-DRILL-A','drilla@example.test','Drill Student A','student',\${await passwordHash(stuPass)},true,''),
    ('IA-DRILL-B','drillb@example.test','Drill Student B','student',\${await passwordHash(stuPass)},true,'')\`;

  const p1 = await post("login", { login: "OWNER", password: ownerPass });
  const mfa = await post("mfa", { code: authenticator(input.ownerSecret, "OWNER").generate() }, p1.cookie);
  assert.equal(mfa.status, 200);
  const ownerCookie = mfa.cookie;

  const stuA = await post("login", { login: "IA-DRILL-A", password: stuPass });
  assert.equal(stuA.status, 200);
  const stuACookie = stuA.cookie;

  // Profile avatar upload for Student A
  assert.equal((await post("profile-image-upload", { kind: "avatar", image: input.avatarBase64, mime: "image/png" }, stuACookie)).status, 200);

  // Batch -> course -> month -> lesson -> enrollment slip -> approval
  assert.equal((await post("batch", { name: "Drill 2026 A/L" }, ownerCookie)).status, 200);
  const [batch] = await sql\`select id from batch order by id desc limit 1\`;
  assert.equal((await post("course", { batch: batch.id, name: "Combined Maths" }, ownerCookie)).status, 200);
  const [course] = await sql\`select id from course order by id desc limit 1\`;
  const starts = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const ends = new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10);
  assert.equal((await post("month", { course: course.id, name: "Drill Month 1", price: 4500, starts, ends, instructions: "Synthetic Transfer" }, ownerCookie)).status, 200);
  const [month] = await sql\`select id from month order by id desc limit 1\`;
  assert.equal((await post("new-lesson", { month: month.id, title: "Drill Kinematics", body: "Signed area notes.", video_url: "https://youtu.be/M7lc1UVf-VE" }, ownerCookie)).status, 200);

  assert.equal((await post("enroll", { month: month.id, image: input.slipBase64 }, stuACookie)).status, 200);
  const [enr] = await sql\`select id from enrollment order by id desc limit 1\`;
  assert.equal((await post("review", { id: enr.id, status: "approved" }, ownerCookie)).status, 200);

  // Paper batch -> approve Student A ONLY -> released paper + FUTURE locked marking scheme
  const pb = await post("paper-batch", { exam_year: 2026, class_name: "Drill Paper Class", active_window: "Term 1" }, ownerCookie);
  assert.equal(pb.status, 200);
  const pbId = Number(pb.json.id);
  assert.equal((await post("paper-access-request", { paper_batch: pbId }, stuACookie)).status, 200);
  const [pba] = await sql\`select id from paper_batch_access order by id desc limit 1\`;
  assert.equal((await post("paper-access-review", { id: pba.id, status: "approved", note: "Verified drill member" }, ownerCookie)).status, 200);

  const paperRes = await post("paper-create", {
    paper_batch: pbId,
    title: "Drill Term 1 Paper",
    assessment_window: "Term 1",
    max_marks: 100,
    paper_release_at: "2026-01-01T08:00",
    paper_pdf: input.paperBase64,
    paper_filename: "drill-paper.pdf",
  }, ownerCookie);
  assert.equal(paperRes.status, 200);
  const paperId = Number(paperRes.json.id);

  const futureRelease = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
  const schemeRes = await post("paper-scheme", {
    id: paperId,
    scheme_release_at: futureRelease,
    scheme_pdf: input.schemeBase64,
    scheme_filename: "drill-scheme.pdf",
  }, ownerCookie);
  assert.equal(schemeRes.status, 200);

  // Initial mark (84) + corrected mark (91 with reason)
  assert.equal((await post("mark-save", { paper: paperId, student_login: "IA-DRILL-A", status: "scored", score: 84, note: "Initial grading", reason: "First pass" }, ownerCookie)).status, 200);
  assert.equal((await post("mark-save", { paper: paperId, student_login: "IA-DRILL-A", status: "scored", score: 91, note: "Rechecked Q4", reason: "Added Q4 integration part (b) marks" }, ownerCookie)).status, 200);

  // Read exact re-encoded PNG bytes from DB for byte-for-byte comparison after restore
  const [savedSlip] = await sql\`select slip from enrollment where id=\${enr.id}\`;
  const [savedAvatar] = await sql\`select avatar_bytes from account where login='IA-DRILL-A'\`;
  const [savedPaper] = await sql\`select paper_pdf from paper where id=\${paperId}\`;

  console.log(JSON.stringify({
    enrollmentId: enr.id,
    paperId,
    paperBatchId: pbId,
    slipSha: (await import("node:crypto")).createHash("sha256").update(savedSlip.slip).digest("hex"),
    avatarSha: (await import("node:crypto")).createHash("sha256").update(savedAvatar.avatar_bytes).digest("hex"),
    paperSha: (await import("node:crypto")).createHash("sha256").update(savedPaper.paper_pdf).digest("hex"),
  }));
} finally {
  await closeDb();
  await sql.end();
}
`,
    ],
    {
      env: { ...process.env, IA_LOCAL_DIR: srcDir, IA_PG_DATABASE: "integral", SEED_INPUT: join(rootTmp, "seed-input.json") },
      encoding: "utf8",
    },
  );
  const seeded = JSON.parse(seedOut.trim().split("\n").pop());
  console.log("2. Seeded synthetic source environment:", seeded);

  console.log("3. Running documented backup command (node scripts/backup.mjs)...");
  const backupStdout = execFileSync(
    process.execPath,
    ["scripts/backup.mjs", "--out", backupDir, "--database", "integral"],
    { env: { ...process.env, IA_LOCAL_DIR: srcDir }, encoding: "utf8" },
  );
  console.log(backupStdout.trim());

  console.log("4. Starting brand-new disposable target PostgreSQL (port 55435)...");
  pgDst = await startDisposablePg(dstDir, 55435);

  console.log("5. Running documented restore command (node scripts/restore.mjs)...");
  const restoreT0 = Date.now();
  const restoreStdout = execFileSync(
    process.execPath,
    ["scripts/restore.mjs", "--from", backupDir, "--database", "integral"],
    { env: { ...process.env, IA_LOCAL_DIR: dstDir }, encoding: "utf8" },
  );
  const restoreElapsedMs = Date.now() - restoreT0;
  console.log(restoreStdout.trim());

  console.log("6. Verifying restored access controls, binary files, locked scheme, marks & approval history...");
  const verifyOut = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { database } from "./server/local.mjs";
import { api, closeDb } from "./server/api.mjs";
import { authenticator } from "./server/security.mjs";

const ORIGIN = "http://127.0.0.1:5180";
const expected = JSON.parse(process.env.EXPECTED);
const ownerSecret = process.env.OWNER_SECRET;
const sql = database("integral");
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

const cookieOf = (res) => {
  const m = (res.headers.get("set-cookie") || "").match(/ia_session=([^;]+)/);
  return m ? "ia_session=" + m[1] : "";
};
const post = async (action, body, cookie = "") => {
  const headers = { "content-type": "application/json", origin: ORIGIN };
  if (cookie) headers.cookie = cookie;
  const res = await api(new Request(ORIGIN + "/api/" + action, { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json(), cookie: cookieOf(res) };
};
const get = async (action, cookie = "") => {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  return await api(new Request(ORIGIN + "/api/" + action, { method: "GET", headers }));
};

try {
  // Advance TOTP window if needed (same owner secret restored from backup)
  const [last] = await sql\`select last_step from account where login='OWNER'\`;
  while (Math.floor(Date.now() / 30000) <= Number(last.last_step)) {
    await new Promise((r) => setTimeout(r, 400));
  }
  const p1 = await post("login", { login: "OWNER", password: "DrillOwnerPass!2026" });
  const mfa = await post("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, p1.cookie);
  assert.equal(mfa.status, 200, "Restored owner MFA login must succeed");
  const ownerCookie = mfa.cookie;

  const stuACookie = (await post("login", { login: "IA-DRILL-A", password: "DrillStudentPass!2026" })).cookie;
  const stuBCookie = (await post("login", { login: "IA-DRILL-B", password: "DrillStudentPass!2026" })).cookie;
  assert.ok(stuACookie && stuBCookie, "Restored student logins must succeed");

  // (a) Reviewer opens existing private bank slip (200 image/png, exact SHA-256)
  const slipRes = await get("slip/" + expected.enrollmentId, ownerCookie);
  assert.equal(slipRes.status, 200);
  assert.equal(slipRes.headers.get("content-type"), "image/png");
  const slipBuf = Buffer.from(await slipRes.arrayBuffer());
  assert.equal(sha(slipBuf), expected.slipSha, "Restored slip bytes must match exact SHA-256");

  // (b) Approved student opens profile image & released paper PDF (exact SHA-256)
  const avRes = await get("profile-image/avatar", stuACookie);
  assert.equal(avRes.status, 200);
  assert.equal(sha(Buffer.from(await avRes.arrayBuffer())), expected.avatarSha, "Restored avatar bytes must match");

  const paperRes = await get("paper-file/" + expected.paperId + "/paper", stuACookie);
  assert.equal(paperRes.status, 200);
  assert.equal(paperRes.headers.get("content-type"), "application/pdf");
  const paperBuf = Buffer.from(await paperRes.arrayBuffer());
  assert.equal(sha(paperBuf), expected.paperSha, "Restored paper PDF bytes must match exact SHA-256");

  // (c) Different unapproved student is denied on the same paper (403)
  const deniedB = await get("paper-file/" + expected.paperId + "/paper", stuBCookie);
  assert.equal(deniedB.status, 403, "Unapproved Student B must be denied (403)");

  // (d) Unreleased marking scheme stays locked even for approved Student A (403 & status=upcoming)
  const lockedScheme = await get("paper-file/" + expected.paperId + "/scheme", stuACookie);
  assert.equal(lockedScheme.status, 403, "Unreleased marking scheme must stay locked (403)");
  const papersA = await (await get("papers-data", stuACookie)).json();
  const restoredPaper = papersA.papers.find((p) => p.id === expected.paperId);
  assert.equal(restoredPaper.paper_status, "available");
  assert.equal(restoredPaper.scheme_status, "upcoming");

  // (e) Marks, mark correction history, and approval history match pre-backup values
  const adminPapers = await (await get("admin-papers-data", ownerCookie)).json();
  const mark = adminPapers.marks.find((m) => m.paper === expected.paperId && m.login === "IA-DRILL-A");
  assert.equal(Number(mark.score), 91, "Restored corrected mark must be 91");
  const markHist = adminPapers.markHistory.filter((h) => h.paper === expected.paperId && h.student_login === "IA-DRILL-A");
  assert.equal(markHist.length, 2, "Both initial and corrected mark history entries must be preserved");
  assert.equal(Number(markHist[0].old_score), 84);
  assert.equal(Number(markHist[0].new_score), 91);
  assert.equal(markHist[0].reason, "Added Q4 integration part (b) marks");

  const adminData = await (await get("admin-data", ownerCookie)).json();
  const enrHist = adminData.history.filter((h) => h.enrollment === expected.enrollmentId);
  assert.ok(enrHist.some((h) => h.action === "approved"), "Enrollment approval history must be preserved");
  assert.ok(adminPapers.accessHistory.some((h) => h.action === "approved" && h.actor === "OWNER"), "Paper batch approval history must be preserved");

  // (f) Confirm sequence advancement allows new writes after restore without ID collisions
  const postRestoreBatch = await post("batch", { name: "Post-Restore 2027 Batch" }, ownerCookie);
  assert.equal(postRestoreBatch.status, 200, "New writes after restore must succeed without sequence collision");

  console.log("VERIFIED_ALL_RESTORE_ASSERTIONS");
} finally {
  await closeDb();
  await sql.end();
}
`,
    ],
    {
      env: {
        ...process.env,
        IA_LOCAL_DIR: dstDir,
        IA_PG_DATABASE: "integral",
        EXPECTED: JSON.stringify(seeded),
        OWNER_SECRET: ownerSecret,
      },
      encoding: "utf8",
    },
  );
  assert.ok(verifyOut.includes("VERIFIED_ALL_RESTORE_ASSERTIONS"));
  console.log(`\nRESTORE DRILL PASSED! Total CLI restore elapsed time: ${restoreElapsedMs} ms (working DB untouched).`);
} finally {
  if (pgDst) await pgDst.stop().catch(() => {});
  if (pgSrc) await pgSrc.stop().catch(() => {});
  await rm(rootTmp, { recursive: true, force: true }).catch(() => {});
}
