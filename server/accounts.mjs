import { random, digest, passwordHash, matches, newSecret, authenticator } from "./security.mjs";
import {
  buildAccountEmail,
  deliverEmailJob,
  queueEmailJob,
  resolvePublicBaseUrl,
} from "./mailer.mjs";
import { cleanupPushForLogout } from "./push-worker.mjs";
export class Problem extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
export function requireValue(condition, status = 400, code = "invalid") {
  if (!condition) throw new Problem(status, code);
}
export const text = (v, max = 160) => {
  requireValue(typeof v === "string" && v.trim().length > 0 && v.trim().length <= max);
  return v.trim();
};
const emailValue = (v) => {
  const email = text(v, 254).toLowerCase();
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  return email;
};
const passwordValue = (v) => {
  requireValue(typeof v === "string" && v.length >= 12 && v.length <= 128, 400, "password");
  return v;
};
export function cookieHash(req) {
  const isMobile = req.headers.get("x-ia-client") === "mobile";
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.match(/^Bearer\s+([a-f0-9]{64})$/i)?.[1];
  if (bearer) return digest(bearer);
  if (isMobile) return digest("");
  return digest(
    (req.headers.get("cookie") || "").match(/(?:^|;\s*)ia_session=([a-f0-9]{64})(?:;|$)/)?.[1] ||
      "",
  );
}
export async function viewer(sql, req, active = true) {
  const [a] =
    await sql`select a.id,a.login,a.role,a.name,a.username,a.batch_label,a.exam_year,(a.avatar_bytes is not null) as has_avatar,s.created_at as session_started_at from account a join session s on s.account=a.id where s.hash=${cookieHash(req)} and s.active=${active} and s.expires>now() and a.verified`;
  return a;
}
async function session(tx, a, active, includeToken = false, userAgent = "") {
  const raw = random();
  const ua = String(userAgent || "").slice(0, 240);
  await tx`insert into session(hash,account,active,expires,created_at,user_agent) values(${digest(raw)},${a.id},${active},now()+${active ? "8 hours" : "5 minutes"}::interval,now(),${ua})`;
  return {
    body: {
      next: active ? (a.role === "student" ? "/student" : "/admin") : "/mfa",
      ...(includeToken ? { token: raw, account: { id: a.id, login: a.login, role: a.role, name: a.name } } : {}),
    },
    ...(includeToken ? {} : { cookie: raw, seconds: active ? 28800 : 300 }),
  };
}
async function sendTicket(tx, a, purpose, baseUrl, staffRole = false) {
  const token = random();
  await tx`delete from ticket where account=${a.id} and purpose=${purpose}`;
  await tx`insert into ticket values(${digest(token)},${a.id},${purpose},now()+interval '30 minutes')`;
  const kind = purpose === "verify" ? (staffRole ? "staff-verify" : "verify") : "reset";
  const msg = buildAccountEmail({ kind, baseUrl, token, staffRole });
  return await queueEmailJob(tx, {
    accountId: a.id,
    recipient: a.email,
    kind,
    subject: msg.subject,
    body: msg.body,
    legacyInbox: msg.legacyInbox,
  });
}
async function consume(tx, token, purpose) {
  const [r] =
    await tx`delete from ticket where hash=${digest(text(token, 128))} and purpose=${purpose} and expires>now() returning account`;
  requireValue(r, 400, "expired");
  return r.account;
}
const generic = { body: { ok: true } };
const dummy = "0123456789abcdef0123456789abcdef:" + "0".repeat(128);
export async function accountAction(sql, action, b, req) {
  const baseUrl = resolvePublicBaseUrl(req.url);
  if (["signup", "resend", "forgot-id", "forgot-password"].includes(action)) {
    const email = emailValue(b.email);
    let job = null;
    if (action === "signup") {
      const name = text(b.name),
        hash = await passwordHash(passwordValue(b.password));
      job = await sql.begin(async (tx) => {
        const [a] =
          await tx`insert into account(email,name,password) values(${email},${name},${hash}) on conflict do nothing returning id,email`;
        if (a) return await sendTicket(tx, a, "verify", baseUrl);
        return null;
      });
    } else
      job = await sql.begin(async (tx) => {
        const [a] = await tx`select * from account where email=${email} for update`;
        if (!a) return null;
        if (action === "resend" && !a.verified) return await sendTicket(tx, a, "verify", baseUrl);
        if (action === "forgot-password" && a.verified) return await sendTicket(tx, a, "reset", baseUrl);
        if (action === "forgot-id" && a.verified) {
          const msg = buildAccountEmail({ kind: "forgot-id", baseUrl, login: a.login });
          return await queueEmailJob(tx, {
            accountId: a.id,
            recipient: email,
            kind: "forgot-id",
            subject: msg.subject,
            body: msg.body,
            legacyInbox: msg.legacyInbox,
          });
        }
        return null;
      });
    if (job) await deliverEmailJob(sql, job);
    return generic;
  }
  if (action === "verify" || action === "reset") {
    const outcome = await sql.begin(async (tx) => {
      const id = await consume(tx, b.token, action);
      if (action === "verify") {
        const [a] =
          await tx`update account set verified=true,login=coalesce(login,'IA'||lpad(id::text,greatest(6,length(id::text)), '0')) where id=${id} and not verified returning id,login,email,password`;
        requireValue(
          a && (await matches(passwordValue(b.password), a.password)),
          400,
          "verifyPassword",
        );
        const msg = buildAccountEmail({ kind: "student-id", baseUrl, login: a.login });
        const job = await queueEmailJob(tx, {
          accountId: a.id,
          recipient: a.email,
          kind: "student-id",
          subject: msg.subject,
          body: msg.body,
          legacyInbox: msg.legacyInbox,
        });
        return { response: { body: { login: a.login } }, job };
      }
      const hash = await passwordHash(passwordValue(b.password));
      await tx`update account set password=${hash} where id=${id}`;
      await tx`delete from session where account=${id}`;
      return { response: generic, job: null };
    });
    if (outcome.job) await deliverEmailJob(sql, outcome.job);
    return outcome.response;
  }
  if (action === "login") {
    const login = text(b.login, 80).toUpperCase();
    const isMobile = req.headers.get("x-ia-client") === "mobile";
    requireValue(typeof b.password === "string" && b.password.length <= 128);
    return sql.begin(async (tx) => {
      const [a] = await tx`select * from account where login=${login} for update`;
      const ok = await matches(b.password, a?.password || dummy);
      requireValue(ok && a?.verified, 401, "credentials");
      await tx`delete from session where hash=${cookieHash(req)}`;
      return session(tx, a, a.role === "student", isMobile, req.headers.get("user-agent") || "");
    });
  }
  if (action === "mfa")
    return sql.begin(async (tx) => {
      const isMobile = req.headers.get("x-ia-client") === "mobile";
      const pending = await viewer(tx, req, false);
      requireValue(pending, 401, "credentials");
      const [a] = await tx`select * from account where id=${pending.id} for update`;
      const token = text(b.code, 6);
      const delta = authenticator(a.secret, a.login).validate({ token, window: 1 });
      const step = Math.floor(Date.now() / 30000) + (delta ?? 0);
      requireValue(delta !== null && step > Number(a.last_step), 401, "mfa");
      const used =
        await tx`delete from session where hash=${cookieHash(req)} and not active and expires>now() returning account`;
      requireValue(used.length === 1, 401, "credentials");
      await tx`update account set last_step=${step} where id=${a.id}`;
      return session(tx, a, true, isMobile, req.headers.get("user-agent") || "");
    });
  if (action === "logout") {
    const isMobile = req.headers.get("x-ia-client") === "mobile";
    const hash = cookieHash(req);
    const current = await viewer(sql, req, true);
    const deviceId = typeof b?.device_id === "string" ? b.device_id.trim().slice(0, 120) : "";
    const endpoint = typeof b?.endpoint === "string" ? b.endpoint.trim().slice(0, 500) : "";
    await cleanupPushForLogout(sql, {
      accountId: current?.id ?? null,
      sessionHash: hash,
      deviceId,
      endpoint,
    });
    await sql`delete from session where hash=${hash}`;
    return isMobile
      ? { body: { next: "/login" } }
      : { body: { next: "/login" }, cookie: "", seconds: 0 };
  }
  if (action === "staff") {
    const user = await viewer(sql, req);
    requireValue(user?.role === "owner", 403, "denied");
    const email = emailValue(b.email),
      name = text(b.name),
      password = random().slice(0, 24),
      secret = newSecret(),
      login = "STAFF" + random().slice(0, 10).toUpperCase();
    const hash = await passwordHash(password);
    const staffJob = await sql.begin(async (tx) => {
      const [staff] =
        await tx`insert into account(email,name,role,login,password,verified,secret) values(${email},${name},'admin',${login},${hash},false,${secret}) returning id,email`;
      return await sendTicket(tx, staff, "verify", baseUrl, true);
    });
    if (staffJob) await deliverEmailJob(sql, staffJob);
    return { body: { login, password, secret } };
  }
  throw new Problem(404, "missing");
}
