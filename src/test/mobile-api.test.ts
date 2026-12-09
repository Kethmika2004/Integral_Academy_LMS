// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_mobile";

const WEB_ORIGIN = "http://127.0.0.1:5180";
const LAN_ORIGIN = "http://192.168.1.42:5180";
const EMULATOR_ORIGIN = "http://10.0.2.2:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function webPost(action: string, body: unknown, cookie = "") {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    origin: WEB_ORIGIN,
  };
  if (cookie) headers["cookie"] = cookie;
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json(), res, cookie: cookieFrom(res) };
}

async function mobilePost(action: string, body: unknown, token = "", base = LAN_ORIGIN) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-ia-client": "mobile",
  };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(
    new Request(`${base}/api/${action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json(), res };
}

async function mobileGet(action: string, token = "", base = LAN_ORIGIN) {
  const headers: Record<string, string> = {
    "x-ia-client": "mobile",
  };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(new Request(`${base}/api/${action}`, { method: "GET", headers }));
  const ct = res.headers.get("content-type") || "";
  const json = ct.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, res };
}

function makePdfBase64() {
  return Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n").toString("base64");
}

function makePngBase64() {
  const png = new PNG({ width: 8, height: 8 });
  png.data.fill(200);
  return PNG.sync.write(png).toString("base64");
}

describe("Phase 6 mobile companion API contracts, private LAN access, deep-link security, and notification recheck", () => {
  let ownerCookie = "";
  let studentAToken = "";
  let studentBToken = "";
  let monthId = 0;
  let lessonId = 0;
  let batchId = 0;
  let paperId = 0;
  let studentAAccessId = 0;
  let groupId = 0;

  beforeAll(async () => {
    await migrate("integral_test_mobile");
    sql = database("integral_test_mobile");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table tutor_error_report, tutor_usage, tutor_turn, tutor_thread, tutor_source_history, tutor_source, push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    // Seed owner & log in over web MFA
    const ownerSecret = newSecret();
    const ownerPass = "OwnerMobilePass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.mobile@example.test', 'Academy Teacher', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await webPost("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await webPost("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pending.cookie)
    ).cookie;

    // Seed Student A & Student B
    const pass = "StudentMobilePass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values
        ('IA-2026-6001', 'studenta.mob@example.test', 'Kavisha Perera', 'student', ${await passwordHash(pass)}, true, ''),
        ('IA-2026-6002', 'studentb.mob@example.test', 'Hasitha Fernando', 'student', ${await passwordHash(pass)}, true, '')
    `;

    // Mobile Bearer login over private LAN IP & Android emulator IP
    const loginA = await mobilePost("login", { login: "IA-2026-6001", password: pass }, "", LAN_ORIGIN);
    expect(loginA.status).toBe(200);
    expect(loginA.json.token).toMatch(/^[a-f0-9]{64}$/);
    studentAToken = loginA.json.token;

    const loginB = await mobilePost(
      "login",
      { login: "IA-2026-6002", password: pass },
      "",
      EMULATOR_ORIGIN,
    );
    expect(loginB.status).toBe(200);
    studentBToken = loginB.json.token;

    // Seed course month + approved lesson for Student A
    const [batch] = await sql<{ id: number }[]>`insert into batch(name) values('2026 A/L') returning id`;
    const [course] = await sql<{ id: number }[]>`
      insert into course(batch, name) values(${batch!.id}, 'Combined Maths') returning id
    `;
    const [month] = await sql<{ id: number }[]>`
      insert into month(course, name, price, instructions, starts, ends)
      values(${course!.id}, 'December 2026', 4500, 'Bank transfer slip', current_date - 5, current_date + 25)
      returning id
    `;
    monthId = month!.id;
    const [lesson] = await sql<{ id: number }[]>`
      insert into lesson(month, title, body, video_url)
      values(${monthId}, 'Velocity Time Graphs', 'Signed area equals displacement.', 'https://youtu.be/dQw4w9WgXcQ')
      returning id
    `;
    lessonId = lesson!.id;

    // Enroll and approve Student A for the course month
    const enrollA = await mobilePost(
      "enroll",
      { month: monthId, image: makePngBase64() },
      studentAToken,
    );
    expect(enrollA.status).toBe(200);
    const [enrRow] = await sql<{ id: number }[]>`select id from enrollment order by id desc limit 1`;
    expect(
      (await webPost("review", { id: enrRow!.id, status: "approved", note: "Verified slip" }, ownerCookie)).status,
    ).toBe(200);

    // Seed paper batch, approve Student A ONLY, upload released paper, and create batch announcement group
    const pbRes = await webPost(
      "paper-batch",
      { exam_year: 2026, class_name: "Mobile Paper Class", active_window: "Term 1" },
      ownerCookie,
    );
    batchId = Number(pbRes.json.id);

    const accReq = await mobilePost("paper-access-request", { paper_batch: batchId }, studentAToken);
    expect(accReq.status).toBe(200);
    const [accRow] = await sql<{ id: number }[]>`
      select id from paper_batch_access where paper_batch = ${batchId} order by id desc limit 1
    `;
    studentAAccessId = accRow!.id;
    expect(
      (await webPost("paper-access-review", { id: studentAAccessId, status: "approved", note: "Approved" }, ownerCookie))
        .status,
    ).toBe(200);

    const paperRes = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Applied Paper 01",
        assessment_window: "Term 1",
        max_marks: 100,
        paper_release_at: "2026-01-01T08:00",
        paper_pdf: makePdfBase64(),
        paper_filename: "applied-01.pdf",
      },
      ownerCookie,
    );
    expect(paperRes.status).toBe(200);
    paperId = Number(paperRes.json.id);

    const grpRes = await webPost(
      "group-create",
      { paper_batch: batchId, name: "2026 Paper Class Notices", mode: "announcement" },
      ownerCookie,
    );
    expect(grpRes.status).toBe(200);
    groupId = Number(grpRes.json.id);

    expect(
      (await webPost("group-send", { group_id: groupId, body: "Paper 01 released at 8 AM.", pinned: true }, ownerCookie))
        .status,
    ).toBe(200);
  });

  afterAll(async () => {
    await closeDb();
    await sql.end();
  });

  it("1. Completes first mobile journey (restore session -> My Classes -> approved lesson -> released paper) and blocks Student B copied deep link", async () => {
    // Session restoration via Bearer token
    const meA = await mobileGet("me", studentAToken);
    expect(meA.status).toBe(200);
    expect(meA.json.login).toBe("IA-2026-6001");
    expect(meA.res.headers.get("cache-control")).toContain("no-store");

    // My Classes & approved lesson
    const stuData = await mobileGet("student-data", studentAToken);
    expect(stuData.status).toBe(200);
    expect(stuData.json.lessons.some((l: { id: number }) => l.id === lessonId)).toBe(true);

    const lessonRes = await mobileGet(`lesson?id=${lessonId}`, studentAToken);
    expect(lessonRes.status).toBe(200);
    expect(lessonRes.json.title).toBe("Velocity Time Graphs");

    // Student B cannot read Student A's approved lesson
    const lessonB = await mobileGet(`lesson?id=${lessonId}`, studentBToken);
    expect(lessonB.status).toBe(403);

    // Student A opens released paper with strict no-store headers
    const paperA = await mobileGet(`paper-file/${paperId}/paper`, studentAToken);
    expect(paperA.status).toBe(200);
    expect(paperA.res.headers.get("content-type")).toContain("application/pdf");
    expect(paperA.res.headers.get("cache-control")).toContain("no-store");

    // Student B tries to open Student A's copied deep link -> strictly 403 denied!
    const paperB = await mobileGet(`paper-file/${paperId}/paper`, studentBToken);
    expect(paperB.status).toBe(403);
  });

  it("2. Connects feed, Top 3 strip, profile, local-demo $0 tutor, and rechecks notification group membership after revocation", async () => {
    expect((await mobileGet("feed?sort=latest", studentAToken)).status).toBe(200);
    expect((await mobileGet("leaderboard", studentAToken)).status).toBe(200);
    expect((await mobileGet("profile-data", studentAToken)).status).toBe(200);

    // Local-demo $0 tutor works over Bearer auth
    const tutorRes = await mobilePost(
      "tutor-ask",
      { context_key: "velocity-challenge", action: "hint", language: "si", prompt: "මට ඉඟියක් දෙන්න." },
      studentAToken,
    );
    expect(tutorRes.status).toBe(200);
    expect(tutorRes.json.turn.provider_mode).toBe("local-demo");
    expect(tutorRes.json.turn.content).toContain("විශාලත්වයෙන් සමාන");

    // Student A sees group notification and can open the group before revocation
    const notifBefore = await mobileGet("notifications", studentAToken);
    expect(notifBefore.status).toBe(200);
    expect(notifBefore.json.items.some((n: { group_id: number | null }) => n.group_id === groupId)).toBe(true);
    const msgsBefore = await mobileGet(`group-messages?group_id=${groupId}`, studentAToken);
    expect(msgsBefore.status).toBe(200);

    // Admin revokes Student A's paper batch access -> opening that notification rechecks membership and returns 403!
    expect(
      (await webPost("paper-access-review", { id: studentAAccessId, status: "revoked", note: "Revoked" }, ownerCookie))
        .status,
    ).toBe(200);
    const msgsAfter = await mobileGet(`group-messages?group_id=${groupId}`, studentAToken);
    expect(msgsAfter.status).toBe(403);
    const notifAfter = await mobileGet("notifications", studentAToken);
    expect(notifAfter.json.items.some((n: { group_id: number | null }) => n.group_id === groupId)).toBe(false);
  });

  it("3. Rejects public external hosts, rejects cookie CSRF without Origin, avoids mobile Set-Cookie, purges stale Android cookies, and invalidates Bearer session on logout", async () => {
    // Public internet host blocked
    const publicAttempt = await mobileGet("brand", "", "https://evil.example.com");
    expect(publicAttempt.status).toBe(403);

    // Browser-style cookie CSRF without Origin (and without mobile client header) is still rejected
    const csrfAttempt = await api(
      new Request(`${LAN_ORIGIN}/api/logout`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: ownerCookie,
        },
        body: "{}",
      }),
    );
    expect(csrfAttempt.status).toBe(403);

    // Native mobile requests must NOT authenticate from browser cookies alone
    const cookieOnlyMobileMe = await api(
      new Request(`${LAN_ORIGIN}/api/me`, {
        method: "GET",
        headers: {
          "x-ia-client": "mobile",
          cookie: ownerCookie,
        },
      }),
    );
    expect(cookieOnlyMobileMe.status).toBe(401);

    // Stale Android OkHttp ia_session cookie on mobile logout + next login succeeds and is actively purged (Max-Age=0)
    const staleLogoutRes = await api(
      new Request(`${LAN_ORIGIN}/api/logout`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ia-client": "mobile",
          authorization: `Bearer ${studentAToken}`,
          cookie: ownerCookie,
        },
        body: "{}",
      }),
    );
    expect(staleLogoutRes.status).toBe(200);
    expect(staleLogoutRes.headers.get("set-cookie")).toContain("ia_session=;");
    expect(staleLogoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
    const meAfterLogout = await mobileGet("me", studentAToken);
    expect(meAfterLogout.status).toBe(401);

    // Fresh mobile login with stale cookie succeeds, returns Bearer token, and purges stale cookie (never sets new ia_session cookie)
    const reloginWithStaleCookie = await api(
      new Request(`${LAN_ORIGIN}/api/login`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ia-client": "mobile",
          cookie: ownerCookie,
        },
        body: JSON.stringify({ login: "IA-2026-6001", password: "StudentMobilePass!2026" }),
      }),
    );
    expect(reloginWithStaleCookie.status).toBe(200);
    expect(reloginWithStaleCookie.headers.get("set-cookie")).toContain("Max-Age=0");
    const reloginJson = (await reloginWithStaleCookie.json()) as { token: string };
    expect(reloginJson.token).toMatch(/^[a-f0-9]{64}$/);
    expect((await mobileGet("feed?sort=latest", reloginJson.token)).status).toBe(200);

    // Clean mobile login without stale cookie sets NO Set-Cookie header at all
    const cleanMobileLogin = await mobilePost(
      "login",
      { login: "IA-2026-6001", password: "StudentMobilePass!2026" },
      "",
      LAN_ORIGIN,
    );
    expect(cleanMobileLogin.status).toBe(200);
    expect(cleanMobileLogin.res.headers.get("set-cookie")).toBeNull();
  });
});
