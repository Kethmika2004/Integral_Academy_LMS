// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_enrollment";

const ORIGIN = "http://127.0.0.1:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function post(action: string, body: unknown, cookie = "") {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    origin: ORIGIN,
  };
  if (cookie) headers["cookie"] = cookie;
  const req = new Request(`${ORIGIN}/api/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const res = await api(req);
  const json = await res.json();
  return { status: res.status, json, res, cookie: cookieFrom(res) };
}

async function get(action: string, cookie = "") {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  const req = new Request(`${ORIGIN}/api/${action}`, { method: "GET", headers });
  const res = await api(req);
  const contentType = res.headers.get("content-type") || "";
  const json = contentType.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, res };
}

function makePngBase64(fill = 180) {
  const png = new PNG({ width: 4, height: 4 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

function colomboDate(offsetDays: number) {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}

describe("Phase 2 catalog, private bank slips, review decisions, and entitlement enforcement", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";

  beforeAll(async () => {
    await migrate("integral_test_enrollment");
    sql = database("integral_test_enrollment");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    // Provision owner and log in with MFA
    const ownerSecret = newSecret();
    const ownerPass = "OwnerEnrollmentPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.enroll@example.test', 'Academy owner', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await post("login", { login: "OWNER", password: ownerPass });
    const mfa = await post(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      pending.cookie,
    );
    ownerCookie = mfa.cookie;

    // Provision two verified students
    const studentPass = "StudentEnrollPass!2026";
    const studentHash = await passwordHash(studentPass);
    await sql`
      insert into account(login, email, name, role, password, verified)
      values
        ('IA000001', 'student.a@example.test', 'Student A', 'student', ${studentHash}, true),
        ('IA000002', 'student.b@example.test', 'Student B', 'student', ${studentHash}, true)
    `;
    studentACookie = (await post("login", { login: "IA000001", password: studentPass })).cookie;
    studentBCookie = (await post("login", { login: "IA000002", password: studentPass })).cookie;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("completes catalog setup, private slip authorization, idempotent approval, expiry, and revocation", async () => {
    // Account creation alone grants no lessons or access grants
    const initialData = await get("student-data", studentACookie);
    expect(initialData.status).toBe(200);
    expect(initialData.json.lessons).toEqual([]);
    const [initialGrants] = await sql<{ n: number }[]>`select count(*)::int n from access_grant`;
    expect(initialGrants!.n).toBe(0);

    // Admin creates batch, course, priced month, and lesson
    expect((await post("batch", { name: "A/L 2027" }, ownerCookie)).status).toBe(200);
    const [batch] = await sql<{ id: number }[]>`select id from batch where name = 'A/L 2027'`;
    const batchId = batch!.id;

    expect((await post("course", { batch: batchId, name: "Applied Maths" }, ownerCookie)).status).toBe(200);
    const [course] = await sql<{ id: number }[]>`select id from course where name = 'Applied Maths'`;
    const courseId = course!.id;

    expect(
      (
        await post(
          "month",
          {
            course: courseId,
            name: "January Kinematics",
            price: 3000,
            starts: colomboDate(-5),
            ends: colomboDate(25),
            instructions: "Synthetic transfer to Account 0000-1111.",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    const [month] = await sql<{ id: number }[]>`select id from month where name = 'January Kinematics'`;
    const monthId = month!.id;

    // Invalid YouTube URL is rejected
    const badVideo = await post(
      "new-lesson",
      {
        month: monthId,
        title: "Bad Video Lesson",
        body: "Notes",
        video_url: "https://evil.example.test/watch?v=dQw4w9WgXcQ",
      },
      ownerCookie,
    );
    expect(badVideo.status).toBe(400);
    expect(badVideo.json.error).toBe("video");

    // Valid YouTube link is normalized and saved on the lesson
    expect(
      (
        await post(
          "new-lesson",
          {
            month: monthId,
            title: "Velocity-Time Signed Area",
            body: "Displacement equals the signed area under v(t).",
            video_url: "https://youtu.be/dQw4w9WgXcQ",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    const [lesson] = await sql<{ id: number }[]>`select id from lesson where month = ${monthId}`;
    const lessonId = lesson!.id;

    // Non-PNG bank slips are rejected
    const badSlip = await post(
      "enroll",
      { month: monthId, image: Buffer.from("not-a-png").toString("base64") },
      studentACookie,
    );
    expect(badSlip.status).toBe(400);
    expect(badSlip.json.error).toBe("image");

    // Both students submit valid PNG slips
    expect((await post("enroll", { month: monthId, image: makePngBase64(200) }, studentACookie)).status).toBe(200);
    expect((await post("enroll", { month: monthId, image: makePngBase64(140) }, studentBCookie)).status).toBe(200);

    const [reqA] = await sql<{ id: number }[]>`select id from enrollment where student = (select id from account where login='IA000001') and month = ${monthId}`;
    const [reqB] = await sql<{ id: number }[]>`select id from enrollment where student = (select id from account where login='IA000002') and month = ${monthId}`;
    const reqAId = reqA!.id;
    const reqBId = reqB!.id;

    // Private slip access control: owner student (200), admin (200), other student (403), unauthenticated (401)
    const slipByStudentA = await get(`slip/${reqAId}`, studentACookie);
    expect(slipByStudentA.status).toBe(200);
    expect(slipByStudentA.res.headers.get("content-type")).toBe("image/png");
    expect((await get(`slip/${reqAId}`, ownerCookie)).status).toBe(200);
    expect((await get(`slip/${reqAId}`, studentBCookie)).status).toBe(403);
    expect((await get(`slip/${reqAId}`)).status).toBe(401);

    // Neither student can open the lesson before approval
    expect((await get(`lesson?id=${lessonId}`, studentACookie)).status).toBe(403);
    expect((await get(`lesson?id=${lessonId}`, studentBCookie)).status).toBe(403);

    // Request-information and rejection require a reason
    const noReasonReq = await post(
      "review",
      { id: reqAId, status: "requested", note: "   " },
      ownerCookie,
    );
    expect(noReasonReq.status).toBe(400);
    expect(noReasonReq.json.error).toBe("reason");

    // Admin requests clearer slip from Student A, then Student A replaces it
    expect(
      (
        await post(
          "review",
          { id: reqAId, status: "requested", note: "Upload a clearer bank reference." },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    expect(
      (await post("replace", { id: reqAId, image: makePngBase64(220) }, studentACookie)).status,
    ).toBe(200);

    // Retried / concurrent approvals create exactly one access grant and one approval history event
    const approvals = await Promise.all([
      post("review", { id: reqAId, status: "approved" }, ownerCookie),
      post("review", { id: reqAId, status: "approved" }, ownerCookie),
      post("review", { id: reqAId, status: "approved" }, ownerCookie),
    ]);
    for (const r of approvals) expect(r.status).toBe(200);

    const [grantCount] = await sql<{ n: number }[]>`select count(*)::int n from access_grant where month = ${monthId}`;
    expect(grantCount!.n).toBe(1);
    const [approvedEvents] = await sql<{ n: number }[]>`select count(*)::int n from review_history where enrollment = ${reqAId} and action = 'approved'`;
    expect(approvedEvents!.n).toBe(1);

    // Reviewer & timestamp are recorded on enrollment
    const [reviewedA] = await sql<{ reviewer: string | null; reviewed: string | null; status: string }[]>`
      select reviewer, reviewed, status from enrollment where id = ${reqAId}
    `;
    expect(reviewedA!.status).toBe("approved");
    expect(reviewedA!.reviewer).toBeTruthy();
    expect(reviewedA!.reviewed).toBeTruthy();

    // Admin rejects Student B with a reason -> no access grant
    expect(
      (
        await post(
          "review",
          { id: reqBId, status: "rejected", note: "Unmatched sample slip." },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    // Only approved Student A can open the lesson and receive the YouTube video ID
    const lessonA = await get(`lesson?id=${lessonId}`, studentACookie);
    expect(lessonA.status).toBe(200);
    expect(lessonA.json.body).toContain("signed area");
    expect(lessonA.json.video_id).toBe("dQw4w9WgXcQ");
    expect(lessonA.json.video_url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    const studentAData = await get("student-data", studentACookie);
    expect(studentAData.json.lessons[0].has_video).toBe(true);
    expect((await get(`lesson?id=${lessonId}`, studentBCookie)).status).toBe(403);
    expect((await get("student-data", studentBCookie)).json.lessons).toEqual([]);

    // Expiry enforcement: past end date blocks lesson access
    await sql`update month set ends = ${colomboDate(-1)} where id = ${monthId}`;
    expect((await get(`lesson?id=${lessonId}`, studentACookie)).status).toBe(403);
    expect((await get("student-data", studentACookie)).json.lessons).toEqual([]);

    // Future start date also blocks lesson access
    await sql`update month set starts = ${colomboDate(2)}, ends = ${colomboDate(30)} where id = ${monthId}`;
    expect((await get(`lesson?id=${lessonId}`, studentACookie)).status).toBe(403);

    // Restore active window -> access works again
    await sql`update month set starts = ${colomboDate(-5)}, ends = ${colomboDate(25)} where id = ${monthId}`;
    expect((await get(`lesson?id=${lessonId}`, studentACookie)).status).toBe(200);

    // Revocation requires a reason and immediately blocks lesson access
    expect(
      (await post("review", { id: reqAId, status: "revoked", note: "" }, ownerCookie)).status,
    ).toBe(400);
    expect(
      (
        await post(
          "review",
          { id: reqAId, status: "revoked", note: "Synthetic revocation test." },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    expect((await get(`lesson?id=${lessonId}`, studentACookie)).status).toBe(403);
    expect((await get("student-data", studentACookie)).json.lessons).toEqual([]);
  });
});
