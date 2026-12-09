// Server-side configurable email delivery (local inbox or SMTP with bounded retries).
// Never logs passwords, verification/reset tokens, full recovery URLs, or SMTP credentials.
import net from "node:net";
import tls from "node:tls";
import { randomBytes } from "node:crypto";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

function clampInt(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function mailConfig() {
  const mode = String(process.env.IA_MAIL_MODE || "local").trim().toLowerCase() === "smtp" ? "smtp" : "local";
  const host = String(process.env.IA_SMTP_HOST || "").trim();
  const port = clampInt(process.env.IA_SMTP_PORT, 587, 1, 65535);
  const rawTls = String(process.env.IA_SMTP_TLS || (port === 465 ? "smtps" : "starttls"))
    .trim()
    .toLowerCase();
  const tlsMode = ["starttls", "smtps", "none"].includes(rawTls) ? rawTls : "starttls";
  const user = String(process.env.IA_SMTP_USER || "").trim();
  const pass = String(process.env.IA_SMTP_PASS || "");
  const from = String(process.env.IA_SMTP_FROM || "Integral Academy <no-reply@integralacademy.local>").trim();
  const maxRetries = clampInt(process.env.IA_SMTP_MAX_RETRIES, 3, 1, 5);
  const retryBaseMs = clampInt(process.env.IA_SMTP_RETRY_BASE_MS, 250, 10, 10000);
  const timeoutMs = clampInt(process.env.IA_SMTP_TIMEOUT_MS, 5000, 500, 30000);
  return { mode, host, port, tlsMode, user, pass, from, maxRetries, retryBaseMs, timeoutMs };
}

export function resolvePublicBaseUrl(reqUrl) {
  const configured = String(process.env.IA_PUBLIC_BASE_URL || "").trim();
  if (configured) {
    try {
      const u = new URL(configured);
      if (u.protocol === "http:" || u.protocol === "https:") {
        return u.origin + u.pathname.replace(/\/+$/, "");
      }
    } catch {
      // Fall back to request origin if configured value is malformed
    }
  }
  return new URL(reqUrl).origin;
}

function extractEnvelopeAddress(fromHeader) {
  const match = String(fromHeader || "").match(/<([^>\s]+@[^>\s]+)>/);
  if (match) return match[1];
  const bare = String(fromHeader || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bare) ? bare : "no-reply@integralacademy.local";
}

export function sanitizeDeliveryError(err) {
  const code = err?.smtpCode ? `SMTP ${err.smtpCode}` : err?.code ? String(err.code) : "DELIVERY_ERROR";
  const rawMsg = String(err?.message || "Email delivery failed")
    .replace(/#[^\s]+/g, "#[redacted]")
    .replace(/AUTH\s+PLAIN\s+\S+/gi, "AUTH PLAIN [redacted]")
    .replace(/password[=:]\S+/gi, "password=[redacted]")
    .slice(0, 180);
  return `${code}: ${rawMsg}`.slice(0, 220);
}

export function buildAccountEmail({ kind, baseUrl, token, login, staffRole }) {
  const cleanBase = String(baseUrl || "").replace(/\/+$/, "");
  if (kind === "verify" || kind === "staff-verify") {
    const link = `${cleanBase}/verify#${token}`;
    const roleLabel = staffRole ? "staff" : "student";
    return {
      subject: "Integral Academy · Verify your email address",
      body: [
        "Integral Academy — Email Verification",
        "",
        `Complete your ${roleLabel} account verification using the link below (valid for 30 minutes, single use):`,
        link,
        "",
        "On a phone using the Integral Academy mobile app?",
        "Tap the link to verify in your browser, or copy the link above and paste it into Verify email in the app.",
        "",
        "Integral Academy · ඊමේල් තහවුරු කිරීම (මිනිත්තු 30ක් සඳහා පමණි).",
      ].join("\n"),
      legacyInbox: link,
    };
  }
  if (kind === "reset") {
    const link = `${cleanBase}/reset#${token}`;
    return {
      subject: "Integral Academy · Reset your password",
      body: [
        "Integral Academy — Password Reset",
        "",
        "Use the single-use link below within 30 minutes to set a new password:",
        link,
        "",
        "On a phone using the Integral Academy mobile app?",
        "Tap the link in your browser or copy and paste it into Reset password in the app.",
        "",
        "If you did not request a password reset, you can safely ignore this email.",
      ].join("\n"),
      legacyInbox: link,
    };
  }
  if (kind === "forgot-id") {
    const line = `Account ID: ${login}`;
    return {
      subject: "Integral Academy · Your Account ID",
      body: [
        "Integral Academy — Account ID Recovery",
        "",
        line,
        "",
        `Sign in at: ${cleanBase}/login`,
        "Or enter this Account ID inside the Integral Academy mobile app.",
      ].join("\n"),
      legacyInbox: line,
    };
  }
  // kind === "student-id"
  const line = (String(login || "").startsWith("IA") ? "Student ID: " : "Account ID: ") + login;
  return {
    subject: "Integral Academy · Your Account ID is ready",
    body: [
      "Integral Academy — Email Verified",
      "",
      line,
      "",
      `Sign in at: ${cleanBase}/login`,
      "Or sign in with this ID and your password inside the Integral Academy mobile app.",
    ].join("\n"),
    legacyInbox: line,
  };
}

class SmtpError extends Error {
  constructor(message, { code = "SMTP_ERROR", smtpCode = null, retryable = true } = {}) {
    super(message);
    this.code = code;
    this.smtpCode = smtpCode;
    this.retryable = retryable;
  }
}

function createLineReader(socket, timeoutMs) {
  let buffer = "";
  let waiting = null;
  let closed = false;
  let closeErr = null;

  const onData = (chunk) => {
    buffer += chunk.toString("utf8");
    tryResolve();
  };
  const onError = (err) => {
    closeErr = err;
    closed = true;
    tryResolve();
  };
  const onClose = () => {
    closed = true;
    tryResolve();
  };

  socket.on("data", onData);
  socket.on("error", onError);
  socket.on("close", onClose);

  function tryResolve() {
    if (!waiting) return;
    const lines = buffer.split("\r\n");
    // Collect complete SMTP response (last line has space after 3-digit code: "250 OK")
    const collected = [];
    for (let i = 0; i < lines.length - 1; i++) {
      const line = lines[i];
      collected.push(line);
      if (/^\d{3} /.test(line)) {
        buffer = lines.slice(i + 1).join("\r\n");
        const { resolve, timer } = waiting;
        waiting = null;
        clearTimeout(timer);
        resolve({ code: Number(line.slice(0, 3)), text: collected.join("\n") });
        return;
      }
    }
    if (closed) {
      const { reject, timer } = waiting;
      waiting = null;
      clearTimeout(timer);
      reject(
        new SmtpError(closeErr?.message || "SMTP connection closed unexpectedly", {
          code: closeErr?.code || "ECONNRESET",
          retryable: true,
        }),
      );
    }
  }

  function readResponse() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting = null;
        reject(new SmtpError("SMTP response timeout", { code: "ETIMEDOUT", retryable: true }));
      }, timeoutMs);
      waiting = { resolve, reject, timer };
      tryResolve();
    });
  }

  function detach() {
    socket.off("data", onData);
    socket.off("error", onError);
    socket.off("close", onClose);
  }

  return { readResponse, detach };
}

function dotStuff(text) {
  return String(text || "")
    .replace(/\r?\n/g, "\r\n")
    .replace(/(^|\r\n)\./g, "$1..");
}

function sanitizeHeaderValue(v) {
  return String(v || "").replace(/[\r\n]+/g, " ").trim();
}

export async function sendSmtp(cfg, { to, subject, text }) {
  if (!cfg.host) {
    throw new SmtpError("IA_SMTP_HOST is not configured", { code: "SMTP_CONFIG", retryable: false });
  }
  const isLoopback = LOOPBACK_HOSTS.has(cfg.host.toLowerCase());
  if (cfg.tlsMode === "none" && !isLoopback) {
    throw new SmtpError("Plaintext SMTP (IA_SMTP_TLS=none) is restricted to loopback hosts only", {
      code: "SMTP_TLS_REQUIRED",
      retryable: false,
    });
  }

  let socket;
  let reader;
  try {
    socket = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new SmtpError("SMTP connect timeout", { code: "ETIMEDOUT", retryable: true }));
      }, cfg.timeoutMs);
      const onConnect = () => {
        clearTimeout(timer);
        resolve(s);
      };
      const onErr = (err) => {
        clearTimeout(timer);
        reject(
          new SmtpError(err.message || "SMTP connect failed", {
            code: err.code || "ECONNREFUSED",
            retryable: true,
          }),
        );
      };
      const s =
        cfg.tlsMode === "smtps"
          ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }, onConnect)
          : net.connect({ host: cfg.host, port: cfg.port }, onConnect);
      s.once("error", onErr);
    });

    reader = createLineReader(socket, cfg.timeoutMs);

    const expect = async (allowedCodes, cmd) => {
      if (cmd !== undefined) socket.write(cmd + "\r\n");
      const resp = await reader.readResponse();
      if (!allowedCodes.includes(resp.code)) {
        const retryable = resp.code >= 400 && resp.code < 500;
        throw new SmtpError(`Unexpected SMTP status ${resp.code}`, {
          code: retryable ? "SMTP_TEMP" : "SMTP_PERM",
          smtpCode: resp.code,
          retryable,
        });
      }
      return resp;
    };

    await expect([220]);
    const ehloHost = "integralacademy.local";
    await expect([250], `EHLO ${ehloHost}`);

    if (cfg.tlsMode === "starttls") {
      await expect([220], "STARTTLS");
      reader.detach();
      socket = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new SmtpError("STARTTLS handshake timeout", { code: "ETIMEDOUT", retryable: true }));
        }, cfg.timeoutMs);
        const tlsSock = tls.connect({ socket, servername: cfg.host }, () => {
          clearTimeout(timer);
          resolve(tlsSock);
        });
        tlsSock.once("error", (err) => {
          clearTimeout(timer);
          reject(new SmtpError(err.message || "STARTTLS failed", { code: err.code || "TLS_ERROR", retryable: true }));
        });
      });
      reader = createLineReader(socket, cfg.timeoutMs);
      await expect([250], `EHLO ${ehloHost}`);
    }

    if (cfg.user) {
      const authPayload = Buffer.from(`\u0000${cfg.user}\u0000${cfg.pass}`, "utf8").toString("base64");
      await expect([235], `AUTH PLAIN ${authPayload}`);
    }

    const fromAddr = extractEnvelopeAddress(cfg.from);
    const toAddr = sanitizeHeaderValue(to).toLowerCase();
    await expect([250], `MAIL FROM:<${fromAddr}>`);
    await expect([250, 251], `RCPT TO:<${toAddr}>`);
    await expect([354], "DATA");

    const msgId = `<${randomBytes(12).toString("hex")}@integralacademy.local>`;
    const rawMessage = [
      `From: ${sanitizeHeaderValue(cfg.from)}`,
      `To: ${toAddr}`,
      `Subject: =?UTF-8?B?${Buffer.from(sanitizeHeaderValue(subject), "utf8").toString("base64")}?=`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: ${msgId}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      dotStuff(text),
      ".",
    ].join("\r\n");

    await expect([250], rawMessage);
    try {
      await expect([221], "QUIT");
    } catch {
      // Ignore QUIT close race after 250 DATA acceptance
    }
  } finally {
    try {
      reader?.detach();
    } catch {}
    try {
      socket?.destroy();
    } catch {}
  }
}

export async function queueEmailJob(tx, { accountId = null, recipient, kind, subject, body, legacyInbox }) {
  const cfg = mailConfig();
  const cleanRecipient = String(recipient || "").trim().toLowerCase();
  const [row] = await tx`
    insert into email_job(account, recipient, kind, subject, body, transport, status, attempts, max_attempts)
    values(${accountId}, ${cleanRecipient}, ${kind}, ${subject}, ${body}, ${cfg.mode}, 'pending', 0, ${cfg.mode === "smtp" ? cfg.maxRetries : 1})
    returning id, recipient, kind, subject, transport, max_attempts
  `;
  return {
    id: Number(row.id),
    recipient: cleanRecipient,
    kind,
    subject,
    body,
    legacyInbox: legacyInbox || body,
    transport: row.transport,
    maxAttempts: Number(row.max_attempts),
  };
}

export async function deliverEmailJob(sql, job) {
  const cfg = mailConfig();
  if (job.transport === "local" || cfg.mode === "local") {
    await sql.begin(async (tx) => {
      await tx`insert into inbox(recipient, message) values(${job.recipient}, ${job.legacyInbox})`;
      await tx`
        update email_job
        set status='sent', attempts=attempts+1, last_error='', body='', sent_at=now(), updated=now()
        where id=${job.id}
      `;
    });
    return { status: "sent", attempts: 1 };
  }

  let lastError = "";
  let attempts = 0;
  const maxAttempts = Math.max(1, Number(job.maxAttempts || cfg.maxRetries));

  for (let i = 1; i <= maxAttempts; i++) {
    attempts = i;
    try {
      await sendSmtp(cfg, { to: job.recipient, subject: job.subject, text: job.body });
      await sql`
        update email_job
        set status='sent', attempts=${attempts}, last_error='', body='', next_retry_at=null, sent_at=now(), updated=now()
        where id=${job.id}
      `;
      return { status: "sent", attempts };
    } catch (err) {
      lastError = sanitizeDeliveryError(err);
      const retryable = err?.retryable !== false && i < maxAttempts;
      const delayMs = cfg.retryBaseMs * Math.pow(2, i - 1);
      await sql`
        update email_job
        set status=${retryable ? "pending" : "failed"},
            attempts=${attempts},
            last_error=${lastError},
            next_retry_at=${retryable ? new Date(Date.now() + delayMs) : null},
            updated=now()
        where id=${job.id}
      `;
      if (!retryable) break;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  // Safe operational log: job ID, kind, attempts, and sanitized error only (never secrets, tokens, or URLs)
  console.error(`Email delivery failed job=${job.id} kind=${job.kind} attempts=${attempts} reason=${lastError}`);
  return { status: "failed", attempts, lastError };
}

export async function retryFailedEmailJob(sql, jobId) {
  const [job] = await sql`
    select id, recipient, kind, subject, body, transport, status, max_attempts, created
    from email_job
    where id = ${jobId}
  `;
  if (!job) return { ok: false, reason: "missing" };
  if (job.status === "sent") return { ok: true, status: "sent" };
  if (!job.body) return { ok: false, reason: "expired" };

  // Token-bearing emails expire after 30 minutes; redact and refuse stale retry
  const ageMs = Date.now() - new Date(job.created).getTime();
  if (["verify", "reset", "staff-verify"].includes(job.kind) && ageMs > 30 * 60 * 1000) {
    await sql`update email_job set body='', last_error='Token expired; ask student to resend', updated=now() where id=${jobId}`;
    return { ok: false, reason: "expired" };
  }

  const res = await deliverEmailJob(sql, {
    id: Number(job.id),
    recipient: job.recipient,
    kind: job.kind,
    subject: job.subject,
    body: job.body,
    legacyInbox: job.body,
    transport: mailConfig().mode,
    maxAttempts: mailConfig().maxRetries,
  });
  return { ok: res.status === "sent", ...res };
}
