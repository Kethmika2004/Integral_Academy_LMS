import { random, digest, passwordHash, matches, newSecret, authenticator } from "./security.mjs";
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
    await sql`select a.id,a.login,a.role,a.name from account a join session s on s.account=a.id where s.hash=${cookieHash(req)} and s.active=${active} and s.expires>now() and a.verified`;
  return a;
}
async function session(tx, a, active, includeToken = false) {
  const raw = random();
  await tx`insert into session values(${digest(raw)},${a.id},${active},now()+${active ? "8 hours" : "5 minutes"}::interval)`;
  return {
    body: {
      next: active ? (a.role === "student" ? "/student" : "/admin") : "/mfa",
      ...(includeToken ? { token: raw, account: { id: a.id, login: a.login, role: a.role, name: a.name } } : {}),
    },
    ...(includeToken ? {} : { cookie: raw, seconds: active ? 28800 : 300 }),
  };
}
async function mail(tx, email, message) {
  await tx`insert into inbox(recipient,message) values(${email},${message})`;
}
async function sendTicket(tx, a, purpose, origin) {
  const token = random();
  await tx`delete from ticket where account=${a.id} and purpose=${purpose}`;
  await tx`insert into ticket values(${digest(token)},${a.id},${purpose},now()+interval '30 minutes')`;
  await mail(tx, a.email, origin + "/" + (purpose === "verify" ? "verify" : "reset") + "#" + token);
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
  const origin = new URL(req.url).origin;
  if (["signup", "resend", "forgot-id", "forgot-password"].includes(action)) {
    const email = emailValue(b.email);
    if (action === "signup") {
      const name = text(b.name),
        hash = await passwordHash(passwordValue(b.password));
      await sql.begin(async (tx) => {
        const [a] =
          await tx`insert into account(email,name,password) values(${email},${name},${hash}) on conflict do nothing returning id,email`;
        if (a) await sendTicket(tx, a, "verify", origin);
      });
    } else
      await sql.begin(async (tx) => {
        const [a] = await tx`select * from account where email=${email} for update`;
        if (!a) return;
        if (action === "resend" && !a.verified) await sendTicket(tx, a, "verify", origin);
        if (action === "forgot-password" && a.verified) await sendTicket(tx, a, "reset", origin);
        if (action === "forgot-id" && a.verified) await mail(tx, email, "Account ID: " + a.login);
      });
    return generic;
  }
  if (action === "verify" || action === "reset") {
    return sql.begin(async (tx) => {
      const id = await consume(tx, b.token, action);
      if (action === "verify") {
        const [a] =
          await tx`update account set verified=true,login=coalesce(login,'IA'||lpad(id::text,greatest(6,length(id::text)), '0')) where id=${id} and not verified returning login,email,password`;
        requireValue(
          a && (await matches(passwordValue(b.password), a.password)),
          400,
          "verifyPassword",
        );
        await mail(
          tx,
          a.email,
          (a.login.startsWith("IA") ? "Student ID: " : "Account ID: ") + a.login,
        );
        return { body: { login: a.login } };
      }
      const hash = await passwordHash(passwordValue(b.password));
      await tx`update account set password=${hash} where id=${id}`;
      await tx`delete from session where account=${id}`;
      return generic;
    });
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
      return session(tx, a, a.role === "student", isMobile);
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
      return session(tx, a, true, isMobile);
    });
  if (action === "logout") {
    const isMobile = req.headers.get("x-ia-client") === "mobile";
    await sql`delete from session where hash=${cookieHash(req)}`;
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
    await sql.begin(async (tx) => {
      const [staff] =
        await tx`insert into account(email,name,role,login,password,verified,secret) values(${email},${name},'admin',${login},${hash},false,${secret}) returning id,email`;
      await sendTicket(tx, staff, "verify", origin);
    });
    return { body: { login, password, secret } };
  }
  throw new Problem(404, "missing");
}
