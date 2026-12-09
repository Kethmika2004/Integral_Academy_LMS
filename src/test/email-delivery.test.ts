// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { startSmtpCapture } from "../../scripts/smtp-capture.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_email";

const WEB_ORIGIN = "http://127.0.0.1:5180";
const LAN_ORIGIN = "http://192.168.32.31:5180";
const PUBLIC_BASE = "https://academy.example.lk";
const SMTP_USER = "academy-smtp-user";
const SMTP_PASS = "SuperSecretSmtpPass!999";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;
let capture: Awaited<ReturnType<typeof startSmtpCapture>>;

const savedEnv: Record<string, string | undefined> = {};
const ENV_KEYS = [
  "IA_MAIL_MODE",
  "IA_PUBLIC_BASE_URL",
  "IA_SMTP_HOST",
  "IA_SMTP_PORT",
  "IA_SMTP_TLS",
  "IA_SMTP_USER",
  "IA_SMTP_PASS",
  "IA_SMTP_FROM",
  "IA_SMTP_MAX_RETRIES",
  "IA_SMTP_RETRY_BASE_MS",
  "IA_SMTP_TIMEOUT_MS",
];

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

describe("SMTP email delivery, bounded retries, outage recovery, admin visibility, and mobile email path", () => {
  let ownerCookie = "";

  beforeAll(async () => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
    capture = await startSmtpCapture({ port: 0, expectedUser: SMTP_USER, expectedPass: SMTP_PASS });

    process.env["IA_MAIL_MODE"] = "smtp";
    process.env["IA_PUBLIC_BASE_URL"] = PUBLIC_BASE;
    process.env["IA_SMTP_HOST"] = capture.host;
    process.env["IA_SMTP_PORT"] = String(capture.port);
    process.env["IA_SMTP_TLS"] = "none"; // Loopback capture only
    process.env["IA_SMTP_USER"] = SMTP_USER;
    process.env["IA_SMTP_PASS"] = SMTP_PASS;
    process.env["IA_SMTP_FROM"] = "Integral Academy <no-reply@academy.example.lk>";
    process.env["IA_SMTP_MAX_RETRIES"] = "3";
    process.env["IA_SMTP_RETRY_BASE_MS"] = "20";
    process.env["IA_SMTP_TIMEOUT_MS"] = "2000";

    await migrate("integral_test_email");
    sql = database("integral_test_email");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table email_job, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "OwnerEmailTestPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.mail@example.test', 'Academy Owner', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pend = await webPost("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await webPost("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pend.cookie)
    ).cookie;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
    await capture?.close();
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it("1. Delivers signup verification, student ID, forgotten ID, and password reset via SMTP with configured public base URL, enforcing expiry and single-use", async () => {
    capture.clear();
    const code = randomBytes(3).toString("hex");
    const email = `smtp.stu.${code}@example.test`;
    const pass1 = "SmtpStudentPass!2026";
    const pass2 = "SmtpStudentReset!2026";

    // Register synthetic student
    const signup = await webPost("signup", { name: "Smtp Student", email, password: pass1 });
    expect(signup.status).toBe(200);
    expect(signup.json).toEqual({ ok: true });

    // Verify captured SMTP verification email uses IA_PUBLIC_BASE_URL
    expect(capture.messages.length).toBe(1);
    const verifyMail = capture.messages[0]!;
    expect(verifyMail.rcptTo).toEqual([email]);
    expect(verifyMail.subject).toContain("Verify your email");
    const verifyLinkMatch = verifyMail.body.match(/https:\/\/academy\.example\.lk\/verify#([a-f0-9]+)/);
    expect(verifyLinkMatch).toBeTruthy();
    const verifyToken = verifyLinkMatch![1]!;
    expect(verifyMail.body).toContain("mobile app");

    // Job was recorded as sent and body redacted after delivery
    const [sentJob] = await sql<{ status: string; attempts: number; body: string }[]>`
      select status, attempts, body from email_job where recipient = ${email} and kind = 'verify' order by id desc limit 1
    `;
    expect(sentJob!.status).toBe("sent");
    expect(sentJob!.attempts).toBe(1);
    expect(sentJob!.body).toBe("");

    // Follow verification link -> receive Student ID + Student ID email via SMTP
    const verified = await webPost("verify", { token: verifyToken, password: pass1 });
    expect(verified.status).toBe(200);
    const studentId = verified.json.login as string;
    expect(studentId).toMatch(/^IA\d{6,}$/);
    expect(capture.messages.length).toBe(2);
    expect(capture.messages[1]!.body).toContain(`Student ID: ${studentId}`);

    // Reusing the same verification link fails (single use!)
    const reusedVerify = await webPost("verify", { token: verifyToken, password: pass1 });
    expect(reusedVerify.status).toBe(400);
    expect(reusedVerify.json.error).toBe("expired");

    // Sign in with issued Student ID
    const login1 = await webPost("login", { login: studentId, password: pass1 });
    expect(login1.status).toBe(200);

    // Forgotten Student ID -> captured email + generic response for unknown email
    expect((await webPost("forgot-id", { email })).status).toBe(200);
    expect(capture.messages.length).toBe(3);
    expect(capture.messages[2]!.body).toContain(`Account ID: ${studentId}`);
    expect((await webPost("forgot-id", { email: "nobody@example.test" })).json).toEqual({ ok: true });
    expect(capture.messages.length).toBe(3);

    // Password reset -> expire first token -> confirm expired token rejected -> request fresh link -> reset -> confirm single-use
    expect((await webPost("forgot-password", { email })).status).toBe(200);
    expect(capture.messages.length).toBe(4);
    const firstResetToken = capture.messages[3]!.body.match(/https:\/\/academy\.example\.lk\/reset#([a-f0-9]+)/)![1]!;
    await sql`update ticket set expires = now() - interval '1 minute' where purpose = 'reset'`;
    const expiredReset = await webPost("reset", { token: firstResetToken, password: pass2 });
    expect(expiredReset.status).toBe(400);
    expect(expiredReset.json.error).toBe("expired");

    // Request fresh reset link
    expect((await webPost("forgot-password", { email })).status).toBe(200);
    expect(capture.messages.length).toBe(5);
    const secondResetToken = capture.messages[4]!.body.match(/https:\/\/academy\.example\.lk\/reset#([a-f0-9]+)/)![1]!;
    expect((await webPost("reset", { token: secondResetToken, password: pass2 })).status).toBe(200);

    // Reusing reset link fails
    expect((await webPost("reset", { token: secondResetToken, password: pass2 })).status).toBe(400);

    // Old password rejected, new password works
    expect((await webPost("login", { login: studentId, password: pass1 })).status).toBe(401);
    expect((await webPost("login", { login: studentId, password: pass2 })).status).toBe(200);
  });

  it("2. Retries transient SMTP errors, surfaces failed jobs safely to admin during outage, keeps logs secret-free, and recovers via resend & admin retry", async () => {
    capture.clear();
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const code = randomBytes(3).toString("hex");

    try {
      // (a) Transient 1-attempt SMTP 421 failure automatically recovers on attempt 2
      const transientEmail = `smtp.retry.${code}@example.test`;
      capture.failNext(1, 421);
      expect(
        (await webPost("signup", { name: "Retry Student", email: transientEmail, password: "RetryStudentPass!2026" }))
          .status,
      ).toBe(200);
      expect(capture.messages.length).toBe(1);
      const [retriedJob] = await sql<{ status: string; attempts: number }[]>`
        select status, attempts from email_job where recipient = ${transientEmail} order by id desc limit 1
      `;
      expect(retriedJob!.status).toBe("sent");
      expect(retriedJob!.attempts).toBe(2);

      // (b) Full SMTP outage during signup -> generic 200 response, failed job visible to admin, NO secrets in logs or admin response!
      capture.setOutage(true);
      const outageEmail = `smtp.outage.${code}@example.test`;
      const outagePass = "OutageStudentPass!2026";
      const signupDuringOutage = await webPost("signup", {
        name: "Outage Student",
        email: outageEmail,
        password: outagePass,
      });
      expect(signupDuringOutage.status).toBe(200);
      expect(signupDuringOutage.json).toEqual({ ok: true });

      // Logs must NOT leak password, SMTP password, or full verification URL/token
      const loggedText = errSpy.mock.calls.map((c) => c.join(" ")).join("\n");
      expect(loggedText).toContain("Email delivery failed");
      expect(loggedText).not.toContain(outagePass);
      expect(loggedText).not.toContain(SMTP_PASS);
      expect(loggedText).not.toContain("/verify#");

      // Authorized admin sees the failed job without any body/token field
      const adminData = await webGet("admin-data", ownerCookie);
      expect(adminData.status).toBe(200);
      expect(adminData.json.mailMode).toBe("smtp");
      const failedJob = adminData.json.emailJobs.find(
        (j: { recipient: string; status: string }) => j.recipient === outageEmail && j.status === "failed",
      );
      expect(failedJob).toBeTruthy();
      expect(failedJob.attempts).toBe(3);
      expect(failedJob.max_attempts).toBe(3);
      expect(failedJob.last_error).toBeTruthy();
      expect(failedJob.body).toBeUndefined();

      // (c) Restore SMTP -> student recovers cleanly through resend flow (and admin retry also works on failed job)
      capture.setOutage(false);
      const resendRes = await webPost("resend", { email: outageEmail });
      expect(resendRes.status).toBe(200);
      const resentMail = capture.messages.find((m) => m.rcptTo.includes(outageEmail));
      expect(resentMail).toBeTruthy();
      const freshToken = resentMail!.body.match(/https:\/\/academy\.example\.lk\/verify#([a-f0-9]+)/)![1]!;

      const verifiedAfterOutage = await webPost("verify", { token: freshToken, password: outagePass });
      expect(verifiedAfterOutage.status).toBe(200);
      const outageLogin = verifiedAfterOutage.json.login as string;
      const loginAfterOutage = await webPost("login", { login: outageLogin, password: outagePass });
      expect(loginAfterOutage.status).toBe(200);

      // Non-admin student cannot call email-retry (403)
      expect((await webPost("email-retry", { id: failedJob.id }, loginAfterOutage.cookie)).status).toBe(403);

      // Admin retry succeeds once SMTP is back online
      const retryRes = await webPost("email-retry", { id: failedJob.id }, ownerCookie);
      expect(retryRes.status).toBe(200);
      expect(retryRes.json.status).toBe("sent");
    } finally {
      capture.setOutage(false);
      errSpy.mockRestore();
    }
  });

  it("3. Supports mobile student opening the captured SMTP email link on the same phone and signing in with Bearer auth", async () => {
    capture.clear();
    const code = randomBytes(3).toString("hex");
    const email = `smtp.mobile.${code}@example.test`;
    const pass = "MobileSmtpPass!2026";

    expect((await mobilePost("signup", { name: "Phone Student", email, password: pass })).status).toBe(200);
    expect(capture.messages.length).toBe(1);
    const mailBody = capture.messages[0]!.body;
    const linkMatch = mailBody.match(/https:\/\/academy\.example\.lk\/verify#([a-f0-9]+)/);
    expect(linkMatch).toBeTruthy();
    const tokenFromEmail = linkMatch![1]!;

    // Student pastes link/token in mobile app (or opens web verify link) -> gets Student ID -> signs in on mobile
    const verifyRes = await mobilePost("verify", { token: tokenFromEmail, password: pass });
    expect(verifyRes.status).toBe(200);
    const mobileStudentId = verifyRes.json.login as string;
    expect(mobileStudentId).toMatch(/^IA\d{6,}$/);

    const loginRes = await mobilePost("login", { login: mobileStudentId, password: pass });
    expect(loginRes.status).toBe(200);
    expect(loginRes.json.token).toMatch(/^[a-f0-9]{64}$/);
    expect(loginRes.res.headers.get("set-cookie")).toBeNull();
  });
});
