// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_accounts";

const ORIGIN = "http://127.0.0.1:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function post(action: string, body: unknown, cookie = "", origin = ORIGIN) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (origin) headers["origin"] = origin;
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

async function latestInbox(email: string, pattern = "%") {
  const [row] = await sql<{ message: string }[]>`
    select message from inbox
    where recipient = ${email.toLowerCase()} and message like ${pattern}
    order by id desc limit 1
  `;
  return row?.message;
}

describe("Phase 2 accounts, common login, MFA, and recovery", () => {
  beforeAll(async () => {
    await migrate("integral_test_accounts");
    sql = database("integral_test_accounts");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("enforces student-only public signup, verification, resend, recovery, common login, and logout", async () => {
    const email = `nimal.${randomBytes(3).toString("hex")}@example.test`;
    const initialPassword = "StrongStudentPassword!2026";

    // Cross-origin POST is rejected
    const crossOrigin = await post(
      "signup",
      { name: "Nimal", email, password: initialPassword },
      "",
      "http://evil.example.test",
    );
    expect(crossOrigin.status).toBe(403);

    // Public signup ignores client-supplied role and creates an unverified student
    const signup = await post("signup", {
      name: "Nimal Perera",
      email,
      password: initialPassword,
      role: "owner",
    });
    expect(signup.status).toBe(200);

    const [created] = await sql<{ id: string; role: string; verified: boolean; login: string | null }[]>`
      select id, role, verified, login from account where email=${email}
    `;
    expect(created).toBeDefined();
    expect(created!.role).toBe("student");
    expect(created!.verified).toBe(false);
    expect(created!.login).toBeNull();

    // Unverified account receives no recovery messages
    await post("forgot-id", { email });
    await post("forgot-password", { email });
    expect(await latestInbox(email, "Account ID:%")).toBeUndefined();
    expect(await latestInbox(email, "%/reset#%")).toBeUndefined();

    // First verification link exists in local inbox
    const firstLink = await latestInbox(email, "%/verify#%");
    expect(firstLink).toBeTruthy();
    const firstToken = firstLink!.split("#")[1];

    // Wrong password on verify fails without consuming the ticket
    const badVerify = await post("verify", {
      token: firstToken,
      password: "WrongStudentPassword!2026",
    });
    expect(badVerify.status).toBe(400);
    expect(badVerify.json.error).toBe("verifyPassword");

    // Expired ticket fails cleanly, then resend issues a fresh link
    await sql`update ticket set expires = now() - interval '1 minute' where account = ${created!.id}`;
    const expiredVerify = await post("verify", { token: firstToken, password: initialPassword });
    expect(expiredVerify.status).toBe(400);
    expect(expiredVerify.json.error).toBe("expired");

    const resend = await post("resend", { email });
    expect(resend.status).toBe(200);
    const freshLink = await latestInbox(email, "%/verify#%");
    expect(freshLink).toBeTruthy();
    const freshToken = freshLink!.split("#")[1];
    expect(freshToken).not.toBe(firstToken);

    // Verification issues a unique IAxxxxxx student ID and logs it to the test inbox
    const verified = await post("verify", { token: freshToken, password: initialPassword });
    expect(verified.status).toBe(200);
    const studentId = verified.json.login as string;
    expect(studentId).toMatch(/^IA\d{6,}$/);
    expect(await latestInbox(email, "Student ID:%")).toBe(`Student ID: ${studentId}`);

    // Common login ignores client-supplied role and routes student to /student
    const login = await post("login", {
      login: studentId.toLowerCase(),
      password: initialPassword,
      role: "admin",
    });
    expect(login.status).toBe(200);
    expect(login.json.next).toBe("/student");
    expect(login.cookie).toContain("ia_session=");
    expect(login.res.headers.get("set-cookie")).toContain("HttpOnly");
    expect(login.res.headers.get("set-cookie")).toContain("SameSite=Strict");

    // Server verifies student identity and blocks admin APIs
    const me = await get("me", login.cookie);
    expect(me.status).toBe(200);
    expect(me.json.role).toBe("student");
    expect(me.json.login).toBe(studentId);
    expect((await get("admin-data", login.cookie)).status).toBe(403);
    expect((await post("batch", { name: "Blocked" }, login.cookie)).status).toBe(403);
    expect(
      (await post("staff", { name: "Fake", email: "fake@example.test" }, login.cookie)).status,
    ).toBe(403);

    // Forgotten ID delivers the academy-issued ID
    await post("forgot-id", { email });
    expect(await latestInbox(email, "Account ID:%")).toBe(`Account ID: ${studentId}`);

    // Password recovery invalidates existing sessions
    await post("forgot-password", { email });
    const resetLink = await latestInbox(email, "%/reset#%");
    expect(resetLink).toBeTruthy();
    const newPassword = "UpdatedStudentPassword!2026";
    const reset = await post("reset", {
      token: resetLink!.split("#")[1],
      password: newPassword,
    });
    expect(reset.status).toBe(200);
    expect((await get("me", login.cookie)).status).toBe(401);

    // Old password fails, new password succeeds, and logout revokes session
    expect((await post("login", { login: studentId, password: initialPassword })).status).toBe(401);
    const relogin = await post("login", { login: studentId, password: newPassword });
    expect(relogin.status).toBe(200);
    expect(relogin.json.next).toBe("/student");

    const logout = await post("logout", {}, relogin.cookie);
    expect(logout.status).toBe(200);
    expect(logout.json.next).toBe("/login");
    expect((await get("me", relogin.cookie)).status).toBe(401);
  });

  it("requires MFA for owner/staff logins, prevents TOTP replay, and gates staff provisioning", async () => {
    const ownerPassword = "OwnerSecretPassword!2026";
    const ownerSecret = newSecret();
    const hash = await passwordHash(ownerPassword);
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner@example.test', 'Academy owner', 'owner', ${hash}, true, ${ownerSecret})
    `;

    // Owner login creates a pending MFA session that cannot read protected endpoints
    const ownerLogin = await post("login", { login: "OWNER", password: ownerPassword });
    expect(ownerLogin.status).toBe(200);
    expect(ownerLogin.json.next).toBe("/mfa");
    expect((await get("me", ownerLogin.cookie)).status).toBe(401);
    expect((await get("admin-data", ownerLogin.cookie)).status).toBe(401);

    // Invalid TOTP fails
    expect((await post("mfa", { code: "000000" }, ownerLogin.cookie)).status).toBe(401);

    // Valid TOTP activates admin session and redirects to /admin
    const code = authenticator(ownerSecret, "OWNER").generate();
    const mfa = await post("mfa", { code }, ownerLogin.cookie);
    expect(mfa.status).toBe(200);
    expect(mfa.json.next).toBe("/admin");
    expect((await get("admin-data", mfa.cookie)).status).toBe(200);
    expect((await get("student-data", mfa.cookie)).status).toBe(403);

    // Replaying the same TOTP step on a new pending session is rejected
    const secondLogin = await post("login", { login: "OWNER", password: ownerPassword });
    expect(secondLogin.status).toBe(200);
    expect((await post("mfa", { code }, secondLogin.cookie)).status).toBe(401);

    // Owner can provision additional staff; staff must verify email and complete MFA
    const staffEmail = `tutor.${randomBytes(3).toString("hex")}@example.test`;
    const staffRes = await post("staff", { name: "Assistant Tutor", email: staffEmail }, mfa.cookie);
    expect(staffRes.status).toBe(200);
    expect(staffRes.json.login).toMatch(/^STAFF/);

    // Unverified staff cannot log in yet
    expect(
      (await post("login", { login: staffRes.json.login, password: staffRes.json.password }))
        .status,
    ).toBe(401);

    const staffVerifyLink = await latestInbox(staffEmail, "%/verify#%");
    expect(staffVerifyLink).toBeTruthy();
    const staffVerify = await post("verify", {
      token: staffVerifyLink!.split("#")[1],
      password: staffRes.json.password,
    });
    expect(staffVerify.status).toBe(200);
    expect(staffVerify.json.login).toBe(staffRes.json.login);

    const staffLogin = await post("login", {
      login: staffRes.json.login,
      password: staffRes.json.password,
    });
    expect(staffLogin.status).toBe(200);
    expect(staffLogin.json.next).toBe("/mfa");

    const staffCode = authenticator(staffRes.json.secret, staffRes.json.login).generate();
    const staffMfa = await post("mfa", { code: staffCode }, staffLogin.cookie);
    expect(staffMfa.status).toBe(200);
    expect(staffMfa.json.next).toBe("/admin");
    expect((await get("admin-data", staffMfa.cookie)).status).toBe(200);

    // Non-owner staff cannot provision additional staff accounts
    expect(
      (
        await post(
          "staff",
          { name: "Unauthorized Staff", email: "nope@example.test" },
          staffMfa.cookie,
        )
      ).status,
    ).toBe(403);
  });
});
