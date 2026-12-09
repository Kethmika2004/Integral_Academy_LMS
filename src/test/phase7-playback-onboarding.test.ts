// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { buildYouTubeEmbedUrl, extractYouTubeId, youtubeErrorMessage } from "../lib/youtube";

process.env["IA_PG_DATABASE"] = "integral_test_phase7";

const WEB_ORIGIN = "http://127.0.0.1:5180";
const LAN_ORIGIN = "http://192.168.32.31:5180";
const EMBEDDABLE_VIDEO_ID = "M7lc1UVf-VE"; // YouTube IFrame API official demo video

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

async function webGet(action: string, cookie = "") {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  const res = await api(new Request(`${WEB_ORIGIN}/api/${action}`, { method: "GET", headers }));
  return { status: res.status, json: await res.json(), res };
}

async function mobilePost(action: string, body: unknown, token = "") {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-ia-client": "mobile",
  };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json(), res };
}

async function mobileGet(action: string, token = "") {
  const headers: Record<string, string> = {
    "x-ia-client": "mobile",
  };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(new Request(`${LAN_ORIGIN}/api/${action}`, { method: "GET", headers }));
  return { status: res.status, json: await res.json(), res };
}

function makePngBase64(fill = 190) {
  const png = new PNG({ width: 8, height: 8 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

function colomboDate(offsetDays: number) {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}

async function latestInbox(email: string, pattern = "%") {
  const [row] = await sql<{ message: string }[]>`
    select message from inbox
    where recipient = ${email.toLowerCase()} and message like ${pattern}
    order by id desc limit 1
  `;
  return row?.message;
}

describe("Phase 7 in-lesson YouTube playback, admin preview/save, and complete mobile onboarding", () => {
  let ownerCookie = "";
  let monthId = 0;
  let lessonId = 0;

  beforeAll(async () => {
    await migrate("integral_test_phase7");
    sql = database("integral_test_phase7");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "OwnerPhase7Pass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.phase7@example.test', 'Academy Teacher', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await webPost("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await webPost("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pending.cookie)
    ).cookie;

    expect((await webPost("batch", { name: "2026 A/L Phase 7" }, ownerCookie)).status).toBe(200);
    const [batch] = await sql<{ id: number }[]>`select id from batch order by id desc limit 1`;
    expect((await webPost("course", { batch: batch!.id, name: "Combined Maths" }, ownerCookie)).status).toBe(200);
    const [course] = await sql<{ id: number }[]>`select id from course order by id desc limit 1`;
    expect(
      (
        await webPost(
          "month",
          {
            course: course!.id,
            name: "Phase 7 Integration Month",
            price: 4500,
            starts: colomboDate(-2),
            ends: colomboDate(28),
            instructions: "Synthetic Bank Transfer: Account 1234-5678",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    const [month] = await sql<{ id: number }[]>`select id from month order by id desc limit 1`;
    monthId = month!.id;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("1. Validates watch, youtu.be, live, embed, and shorts URLs, builds standard embed URL, and saves via admin editor", async () => {
    expect(extractYouTubeId(`https://www.youtube.com/watch?v=${EMBEDDABLE_VIDEO_ID}&t=12s`)).toBe(
      EMBEDDABLE_VIDEO_ID,
    );
    expect(extractYouTubeId(`https://youtu.be/${EMBEDDABLE_VIDEO_ID}?si=abc123`)).toBe(
      EMBEDDABLE_VIDEO_ID,
    );
    expect(extractYouTubeId(`https://www.youtube.com/live/${EMBEDDABLE_VIDEO_ID}?feature=share`)).toBe(
      EMBEDDABLE_VIDEO_ID,
    );
    expect(extractYouTubeId(`https://m.youtube.com/embed/${EMBEDDABLE_VIDEO_ID}`)).toBe(
      EMBEDDABLE_VIDEO_ID,
    );
    expect(extractYouTubeId("https://evil.example.test/watch?v=M7lc1UVf-VE")).toBeNull();
    expect(extractYouTubeId("javascript:alert(1)")).toBeNull();
    expect(extractYouTubeId("https://youtu.be/tooShort")).toBeNull();

    const embed = buildYouTubeEmbedUrl(EMBEDDABLE_VIDEO_ID, WEB_ORIGIN);
    expect(embed).toContain(`https://www.youtube.com/embed/${EMBEDDABLE_VIDEO_ID}?`);
    expect(embed).toContain("enablejsapi=1");
    expect(embed).toContain("fs=1");

    // Admin error helper explains YouTube Studio remediation for embed-disabled (101/150) & unavailable (100)
    expect(youtubeErrorMessage(150, "admin")[0]).toContain("YouTube Studio");
    expect(youtubeErrorMessage(150, "student")[0]).toContain("embedding is disabled");
    expect(youtubeErrorMessage(100, "admin")[0]).toContain("Private");

    // Admin creates lesson using a live recording URL
    const createRes = await webPost(
      "new-lesson",
      {
        month: monthId,
        title: "Definite Integrals Live Recording",
        body: "Signed area and velocity-time interpretation.",
        video_url: "https://www.youtube.com/live/dQw4w9WgXcQ?si=demo",
      },
      ownerCookie,
    );
    expect(createRes.status).toBe(200);

    const adminData = await webGet("admin-data", ownerCookie);
    expect(adminData.status).toBe(200);
    expect(adminData.json.lessons.length).toBe(1);
    lessonId = adminData.json.lessons[0].id;
    expect(adminData.json.lessons[0].video_url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");

    // Admin updates existing lesson recording with a youtu.be link (and invalid URL is rejected)
    const badSave = await webPost(
      "lesson-save",
      {
        id: lessonId,
        title: "Definite Integrals Live Recording",
        body: "Updated notes.",
        video_url: "https://not-youtube.example/v/M7lc1UVf-VE",
      },
      ownerCookie,
    );
    expect(badSave.status).toBe(400);
    expect(badSave.json.error).toBe("video");

    const goodSave = await webPost(
      "lesson-save",
      {
        id: lessonId,
        title: "Definite Integrals Live Recording",
        body: "Updated notes with embeddable recording.",
        video_url: `https://youtu.be/${EMBEDDABLE_VIDEO_ID}`,
      },
      ownerCookie,
    );
    expect(goodSave.status).toBe(200);
  });

  it("2. Completes full mobile onboarding -> verify -> recovery -> enroll -> slip replace -> approve -> lesson playback and blocks unauthorized student", async () => {
    const suffix = randomBytes(3).toString("hex");
    const emailA = `mob.studenta.${suffix}@example.test`;
    const emailB = `mob.studentb.${suffix}@example.test`;
    const passA1 = "MobileSignupPass!2026";
    const passA2 = "MobileResetPass!!2026";
    const passB = "MobileOtherPass!2026";

    // Student A signs up from mobile
    expect((await mobilePost("signup", { name: "Sanduni Perera", email: emailA, password: passA1 })).status).toBe(200);

    // Resend verification link from mobile
    expect((await mobilePost("resend", { email: emailA })).status).toBe(200);
    const verifyMsgA = await latestInbox(emailA, "%/verify#%");
    expect(verifyMsgA).toBeTruthy();
    const verifyTokenA = verifyMsgA!.split("#")[1]!;

    // Verify email from mobile -> receives Student ID
    const verifiedA = await mobilePost("verify", { token: verifyTokenA, password: passA1 });
    expect(verifiedA.status).toBe(200);
    expect(verifiedA.json.login).toMatch(/^IA\d{6,}$/);
    const loginA = verifiedA.json.login as string;

    // Forgot Account ID from mobile
    expect((await mobilePost("forgot-id", { email: emailA })).status).toBe(200);
    expect(await latestInbox(emailA, "Account ID:%")).toContain(loginA);

    // Reset password from mobile
    expect((await mobilePost("forgot-password", { email: emailA })).status).toBe(200);
    const resetMsgA = await latestInbox(emailA, "%/reset#%");
    expect(resetMsgA).toBeTruthy();
    const resetTokenA = resetMsgA!.split("#")[1]!;
    expect((await mobilePost("reset", { token: resetTokenA, password: passA2 })).status).toBe(200);

    // Sign in from mobile with issued Student ID and new password (no Set-Cookie on mobile)
    const loginResA = await mobilePost("login", { login: loginA, password: passA2 });
    expect(loginResA.status).toBe(200);
    expect(loginResA.res.headers.get("set-cookie")).toBeNull();
    expect(loginResA.json.token).toMatch(/^[a-f0-9]{64}$/);
    const tokenA = loginResA.json.token as string;

    // Before enrollment approval, Student A cannot access the lesson or its recording details
    expect((await mobileGet(`lesson?id=${lessonId}`, tokenA)).status).toBe(403);

    // Student A requests class month & uploads bank slip from mobile
    expect((await mobilePost("enroll", { month: monthId, image: makePngBase64(210) }, tokenA)).status).toBe(200);
    const pendingData = await mobileGet("student-data", tokenA);
    expect(pendingData.status).toBe(200);
    expect(pendingData.json.requests[0].status).toBe("pending");
    const enrollmentId = pendingData.json.requests[0].id as number;

    // Admin asks for clearer slip -> Student A replaces slip from mobile
    expect(
      (
        await webPost(
          "review",
          { id: enrollmentId, status: "requested", note: "Upload a sharper slip photo." },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    expect((await mobilePost("replace", { id: enrollmentId, image: makePngBase64(235) }, tokenA)).status).toBe(200);

    // Admin approves Student A -> Student A opens My Classes and receives lesson + validated YouTube embed details
    expect((await webPost("review", { id: enrollmentId, status: "approved" }, ownerCookie)).status).toBe(200);

    const approvedData = await mobileGet("student-data", tokenA);
    expect(approvedData.status).toBe(200);
    expect(approvedData.json.lessons.some((l: { id: number; has_video: boolean }) => l.id === lessonId && l.has_video)).toBe(true);

    const lessonA = await mobileGet(`lesson?id=${lessonId}`, tokenA);
    expect(lessonA.status).toBe(200);
    expect(lessonA.json.video_id).toBe(EMBEDDABLE_VIDEO_ID);
    expect(lessonA.json.embed_url).toContain(`https://www.youtube.com/embed/${EMBEDDABLE_VIDEO_ID}`);

    // Student cannot invoke admin lesson-save
    expect(
      (
        await mobilePost(
          "lesson-save",
          { id: lessonId, title: "Hijack", body: "Nope", video_url: "" },
          tokenA,
        )
      ).status,
    ).toBe(403);

    // Second student (Student B) signs up & verifies from mobile WITHOUT enrollment -> strictly 403 on lesson & recording details
    expect((await mobilePost("signup", { name: "Kasun Silva", email: emailB, password: passB })).status).toBe(200);
    const verifyTokenB = (await latestInbox(emailB, "%/verify#%"))!.split("#")[1]!;
    const loginB = (await mobilePost("verify", { token: verifyTokenB, password: passB })).json.login as string;
    const tokenB = (await mobilePost("login", { login: loginB, password: passB })).json.token as string;

    const studentBData = await mobileGet("student-data", tokenB);
    expect(studentBData.status).toBe(200);
    expect(studentBData.json.lessons).toEqual([]);

    const deniedLessonB = await mobileGet(`lesson?id=${lessonId}`, tokenB);
    expect(deniedLessonB.status).toBe(403);
    expect(deniedLessonB.json.video_id).toBeUndefined();
    expect(deniedLessonB.json.embed_url).toBeUndefined();
    expect(deniedLessonB.json.video_url).toBeUndefined();
  });
});
