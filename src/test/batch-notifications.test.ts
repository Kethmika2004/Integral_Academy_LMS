// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createECDH, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import {
  createLocalSimulatedPushAdapter,
  enqueueBatchNoticeDeliveries,
  pollExpoPushReceipts,
  processPushDeliveryQueue,
} from "../../server/push-worker.mjs";
import { createConfiguredPushAdapter, generateVapidKeys } from "../../server/push-adapters.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_batch_notifs";

const WEB_ORIGIN = "http://127.0.0.1:5180";
const LAN_ORIGIN = "http://192.168.32.31:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function webPost(action: string, body: unknown, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        origin: WEB_ORIGIN,
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function webGet(action: string, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: cookie ? { cookie } : {},
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function mobilePost(action: string, body: unknown, token = "") {
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ia-client": "mobile",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function mobileGet(action: string, token = "") {
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

describe("Batch announcement notification delivery — worker, retries, deduplication, expiry, revocation, and shared-phone isolation", () => {
  let ownerCookie = "";
  let cookieA1 = "";
  let tokenA1 = "";
  let tokenA2Muted = "";
  let tokenA3NoPush = "";
  let tokenA4Revoked = "";
  let tokenB1 = "";
  let batchA = 0;
  let batchB = 0;
  let groupA = 0;
  let groupB = 0;
  let accessIdA4 = 0;

  beforeAll(async () => {
    await migrate("integral_test_batch_notifs");
    sql = database("integral_test_batch_notifs");
    await sql.unsafe(`
      TRUNCATE account, batch, paper_batch, email_job, attempt RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("NotifPass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified)
      values
        ('owner', 'OWNER', 'Chief Lecturer', 'owner-n@local.test', ${passHash}, ${ownerSecret}, true),
        ('student', 'IA-NOTIF-A1', 'Amaya Batch A', 'a1@local.test', ${passHash}, null, true),
        ('student', 'IA-NOTIF-A2', 'Bimal Muted', 'a2@local.test', ${passHash}, null, true),
        ('student', 'IA-NOTIF-A3', 'Chathuri NoPush', 'a3@local.test', ${passHash}, null, true),
        ('student', 'IA-NOTIF-A4', 'Dilshan Revoked', 'a4@local.test', ${passHash}, null, true),
        ('student', 'IA-NOTIF-B1', 'Eshan Batch B', 'b1@local.test', ${passHash}, null, true)
    `;

    const ownerPend = await webPost("login", { login: "OWNER", password: "NotifPass2026!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    cookieA1 = cookieFrom(
      (await webPost("login", { login: "IA-NOTIF-A1", password: "NotifPass2026!" })).res,
    );
    tokenA1 = String((await mobilePost("login", { login: "IA-NOTIF-A1", password: "NotifPass2026!" })).json.token);
    tokenA2Muted = String((await mobilePost("login", { login: "IA-NOTIF-A2", password: "NotifPass2026!" })).json.token);
    tokenA3NoPush = String((await mobilePost("login", { login: "IA-NOTIF-A3", password: "NotifPass2026!" })).json.token);
    tokenA4Revoked = String((await mobilePost("login", { login: "IA-NOTIF-A4", password: "NotifPass2026!" })).json.token);
    tokenB1 = String((await mobilePost("login", { login: "IA-NOTIF-B1", password: "NotifPass2026!" })).json.token);

    // Create Batch A & Batch B and their announcement groups
    batchA = Number(
      (await webPost("paper-batch", { exam_year: 2026, class_name: "Batch A Pure" }, ownerCookie)).json.id,
    );
    batchB = Number(
      (await webPost("paper-batch", { exam_year: 2026, class_name: "Batch B Applied" }, ownerCookie)).json.id,
    );
    groupA = Number(
      (
        await webPost(
          "group-create",
          { paper_batch: batchA, name: "Batch A Announcements", mode: "announcement" },
          ownerCookie,
        )
      ).json.id,
    );
    groupB = Number(
      (
        await webPost(
          "group-create",
          { paper_batch: batchB, name: "Batch B Announcements", mode: "announcement" },
          ownerCookie,
        )
      ).json.id,
    );

    const [ownerRow] = await sql`select id from account where login = 'OWNER'`;
    for (const login of ["IA-NOTIF-A1", "IA-NOTIF-A2", "IA-NOTIF-A3", "IA-NOTIF-A4"]) {
      const [st] = await sql`select id from account where login = ${login}`;
      const [acc] = await sql`
        insert into paper_batch_access(student, paper_batch, status, reviewer, reviewed)
        values(${st?.["id"]}, ${batchA}, 'approved', ${ownerRow?.["id"]}, now())
        returning id
      `;
      if (login === "IA-NOTIF-A4") accessIdA4 = Number(acc?.["id"]);
    }
    const [stB1] = await sql`select id from account where login = 'IA-NOTIF-B1'`;
    await sql`
      insert into paper_batch_access(student, paper_batch, status, reviewer, reviewed)
      values(${stB1?.["id"]}, ${batchB}, 'approved', ${ownerRow?.["id"]}, now())
    `;
  });

  afterAll(async () => {
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Delivers neutral pinned notice to opted-in Batch A member, excludes Batch B, muted, and pre-delivery revoked members, and preserves in-app notice when push is declined", async () => {
    // A1 registers BOTH Web and Android push; A2 (muted) & A4 (will be revoked) & B1 register push; A3 declines push!
    expect(
      (
        await webPost(
          "push-subscribe",
          {
            endpoint: "https://push.local.test/web/a1-browser-secret-token",
            p256dh: "SECRET_P256DH_A1",
            auth: "SECRET_AUTH_A1",
            platform: "web",
            device_id: "WEB-A1",
          },
          cookieA1,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mobilePost(
          "push-subscribe",
          {
            endpoint: "expo-local://android/a1-phone",
            platform: "android",
            device_id: "ANDROID-A1",
          },
          tokenA1,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mobilePost(
          "push-subscribe",
          { endpoint: "expo-local://android/a2-muted", platform: "android", device_id: "ANDROID-A2" },
          tokenA2Muted,
        )
      ).status,
    ).toBe(200);
    expect(
      (await mobilePost("group-mute", { group_id: groupA, muted: true }, tokenA2Muted)).status,
    ).toBe(200);
    expect(
      (
        await mobilePost(
          "push-subscribe",
          { endpoint: "expo-local://ios/a4-revoked", platform: "ios", device_id: "IOS-A4" },
          tokenA4Revoked,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await mobilePost(
          "push-subscribe",
          { endpoint: "expo-local://android/b1-other", platform: "android", device_id: "ANDROID-B1" },
          tokenB1,
        )
      ).status,
    ).toBe(200);

    // Admin publishes a pinned notice to Batch A containing sensitive exam details
    const sensitiveText = "CONFIDENTIAL Batch A Exam Room 4B — bring past paper #9 at 08:30 AM.";
    const sendRes = await webPost(
      "group-send",
      { group_id: groupA, body: sensitiveText, pinned: true },
      ownerCookie,
    );
    expect(sendRes.status).toBe(200);
    const noticeId = Number(sendRes.json.id);
    expect(sendRes.json.link).toBe(`/messages?group=${groupA}&notice=${noticeId}`);

    // Revoke A4's Batch A membership BEFORE the delivery worker dispatches!
    const revokeRes = await webPost(
      "paper-access-review",
      { id: accessIdA4, status: "revoked", note: "Transferred to another batch" },
      ownerCookie,
    );
    expect(revokeRes.status).toBe(200);

    // Run local delivery worker capturing all dispatched Web & Mobile payloads
    const sent: {
      jobId: number;
      platform: string;
      endpoint: string;
      title: string;
      body: string;
      data: { groupId: number; messageId: number; url: string };
    }[] = [];
    const stats = await processPushDeliveryQueue(sql, {
      adapter: createLocalSimulatedPushAdapter(sent),
      ignoreBackoff: true,
    });

    // Only A1's 2 devices (web + android) receive push; A4's queued job is cancelled!
    expect(stats.delivered).toBe(2);
    expect(stats.cancelled).toBe(1);
    expect(sent.map((s) => s.platform).sort()).toEqual(["android", "web"]);

    // Lock-screen payloads MUST be neutral (no sensitive notice text!) and point to the exact notice
    for (const p of sent) {
      expect(p.title).toBe("Integral Academy");
      expect(p.body).not.toContain("CONFIDENTIAL");
      expect(p.body).not.toContain("Room 4B");
      expect(p.data.groupId).toBe(groupA);
      expect(p.data.messageId).toBe(noticeId);
      expect(p.data.url).toBe(`/messages?group=${groupA}&notice=${noticeId}`);
    }

    // Opted-in A1 opens the exact notice via rechecked group-messages endpoint -> 200
    const openedA1 = await mobileGet(`group-messages?group_id=${groupA}&notice=${noticeId}`, tokenA1);
    expect(openedA1.status).toBe(200);
    expect(openedA1.json.highlighted_notice_id).toBe(noticeId);
    expect(openedA1.json.pinned.some((p: { id: number; body: string }) => p.id === noticeId && p.body === sensitiveText)).toBe(true);

    // A3 (declined push permission) has NO push deliveries, yet STILL receives the in-app notice in the bell!
    const bellA3 = await mobileGet("notifications", tokenA3NoPush);
    expect(bellA3.status).toBe(200);
    expect(bellA3.json.push_registered).toBe(false);
    expect(bellA3.json.items.some((n: { message_id: number }) => n.message_id === noticeId)).toBe(true);

    // A2 (muted) receives 0 in-app notices and 0 pushes
    const bellA2 = await mobileGet("notifications", tokenA2Muted);
    expect(bellA2.json.items.some((n: { message_id: number }) => n.message_id === noticeId)).toBe(false);

    // B1 (Batch B) receives 0 in-app notices and gets 403 when opening Batch A notice
    const bellB1 = await mobileGet("notifications", tokenB1);
    expect(bellB1.json.items.some((n: { message_id: number }) => n.message_id === noticeId)).toBe(false);
    expect((await mobileGet(`group-messages?group_id=${groupA}&notice=${noticeId}`, tokenB1)).status).toBe(403);

    // A4 (revoked) sees 0 Batch A notices in bell and gets 403 when trying to open the deep link
    const bellA4 = await mobileGet("notifications", tokenA4Revoked);
    expect(bellA4.json.items.some((n: { message_id: number }) => n.message_id === noticeId)).toBe(false);
    expect((await mobileGet(`group-messages?group_id=${groupA}&notice=${noticeId}`, tokenA4Revoked)).status).toBe(403);

    // Admin delivery status masks endpoints and never leaks p256dh/auth secrets
    const statusRes = await webGet("push-delivery-status", ownerCookie);
    expect(statusRes.status).toBe(200);
    const rawJson = JSON.stringify(statusRes.json);
    expect(rawJson).not.toContain("SECRET_P256DH_A1");
    expect(rawJson).not.toContain("SECRET_AUTH_A1");
    expect(rawJson).not.toContain("a1-browser-secret-token");
  });

  it("2. Prevents duplicate jobs, retries an offline device until online, and deactivates expired subscriptions", async () => {
    // Register an endpoint that will simulate an expired 410 subscription on A1
    const expSubRes = await mobilePost(
      "push-subscribe",
      { endpoint: "expo-local://ios/a1-expired-token", platform: "ios", device_id: "IOS-A1-OLD" },
      tokenA1,
    );
    expect(expSubRes.status).toBe(200);

    // Admin sends a second pinned notice to Batch A
    const send2 = await webPost(
      "group-send",
      { group_id: groupA, body: "Pinned reminder: bring formula booklet.", pinned: true },
      ownerCookie,
    );
    expect(send2.status).toBe(200);
    const msg2 = Number(send2.json.id);

    // Duplicate enqueue guard: attempting to re-enqueue the exact same notice produces 0 new rows!
    const [a1Row] = await sql`select id from account where login = 'IA-NOTIF-A1'`;
    const dupCheck = await enqueueBatchNoticeDeliveries(sql, {
      groupId: groupA,
      messageId: msg2,
      pinned: true,
      notificationsByRecipient: new Map([[String(a1Row?.["id"]), null]]),
    });
    expect(dupCheck.enqueued).toBe(0);
    expect(dupCheck.skippedDuplicates).toBeGreaterThanOrEqual(3);

    // Worker pass 1: android device is OFFLINE (transient retry), ios token is EXPIRED (410), web succeeds!
    const deliveredEndpoints: string[] = [];
    let androidOffline = true;
    const mixedAdapter = {
      async send(job: { endpoint: string; platform: string }) {
        if (job.endpoint.includes("a1-expired-token")) {
          return { status: "expired" as const, error: "410_gone_device_not_registered" };
        }
        if (job.platform === "android" && androidOffline) {
          return { status: "retry" as const, error: "device_offline_timeout" };
        }
        deliveredEndpoints.push(job.endpoint);
        return { status: "ok" as const };
      },
    };

    const pass1 = await processPushDeliveryQueue(sql, {
      adapter: mixedAdapter,
      ignoreBackoff: true,
      retryBaseMs: 50,
    });
    expect(pass1.delivered).toBe(1); // web delivered
    expect(pass1.retried).toBe(1); // android offline -> scheduled for retry
    expect(pass1.expired).toBe(1); // ios expired -> deactivated

    // Verify expired subscription was automatically marked inactive
    const [expRow] = await sql`
      select active, last_error from push_subscription where endpoint = 'expo-local://ios/a1-expired-token'
    `;
    expect(expRow?.["active"]).toBe(false);
    expect(expRow?.["last_error"]).toContain("410_gone");

    // Device comes back online -> retry pass delivers android once (attempts = 2)
    androidOffline = false;
    const pass2 = await processPushDeliveryQueue(sql, {
      adapter: mixedAdapter,
      ignoreBackoff: true,
    });
    expect(pass2.delivered).toBe(1);
    expect(deliveredEndpoints).toContain("expo-local://android/a1-phone");

    const [androidJob] = await sql`
      select status, attempts from push_delivery_job
      where message_id = ${msg2} and platform = 'android'
    `;
    expect(androidJob?.["status"]).toBe("provider_accepted");
    expect(Number(androidJob?.["attempts"])).toBe(2);

    // Subsequent pinned notice must NOT enqueue anything for the deactivated expired iOS token
    const send3 = await webPost(
      "group-send",
      { group_id: groupA, body: "Third pinned notice after expiry cleanup.", pinned: true },
      ownerCookie,
    );
    const jobs3 = await sql`
      select endpoint from push_delivery_job where message_id = ${send3.json.id}
    `;
    expect(jobs3.some((j) => j["endpoint"] === "expo-local://ios/a1-expired-token")).toBe(false);
    // Drain queue cleanly
    await processPushDeliveryQueue(sql, { adapter: createLocalSimulatedPushAdapter([]), ignoreBackoff: true });
  });

  it("3. Cleans up push registration on logout and isolates two students sharing one physical phone", async () => {
    const sharedDeviceId = "SHARED-PHONE-01";
    const sharedEndpoint = "expo-local://android/shared-phone-01";

    // Student A1 logs in freshly on the shared phone and registers it
    const a1PhoneLogin = await mobilePost("login", { login: "IA-NOTIF-A1", password: "NotifPass2026!" });
    const a1PhoneTok = String(a1PhoneLogin.json.token);
    expect(
      (
        await mobilePost(
          "push-subscribe",
          { endpoint: sharedEndpoint, platform: "android", device_id: sharedDeviceId },
          a1PhoneTok,
        )
      ).status,
    ).toBe(200);

    // Part A: Student A1 logs out -> session & device push registration cleaned up automatically
    expect((await mobilePost("logout", { device_id: sharedDeviceId }, a1PhoneTok)).status).toBe(200);
    const [afterLogoutSub] = await sql`
      select active from push_subscription where endpoint = ${sharedEndpoint}
    `;
    expect(afterLogoutSub?.["active"]).toBe(false);

    // Batch A notice published after A1 logged out does NOT target the logged-out shared phone
    const afterLogoutSend = await webPost(
      "group-send",
      { group_id: groupA, body: "Notice while shared phone logged out.", pinned: true },
      ownerCookie,
    );
    const jobsAfterLogout = await sql`
      select endpoint from push_delivery_job where message_id = ${afterLogoutSend.json.id}
    `;
    expect(jobsAfterLogout.some((j) => j["endpoint"] === sharedEndpoint)).toBe(false);
    await processPushDeliveryQueue(sql, { adapter: createLocalSimulatedPushAdapter([]), ignoreBackoff: true });

    // Part B: Direct account switch on shared phone without prior logout!
    // Student A1 registers shared phone -> Batch A notice queued -> BEFORE delivery, Student B1 registers same phone!
    const a1Again = String(
      (await mobilePost("login", { login: "IA-NOTIF-A1", password: "NotifPass2026!" })).json.token,
    );
    expect(
      (
        await mobilePost(
          "push-subscribe",
          { endpoint: sharedEndpoint, platform: "android", device_id: sharedDeviceId },
          a1Again,
        )
      ).status,
    ).toBe(200);

    const queuedForA1 = await webPost(
      "group-send",
      { group_id: groupA, body: "Batch A private notice queued right before phone handoff.", pinned: true },
      ownerCookie,
    );
    const msgBeforeSwitch = Number(queuedForA1.json.id);

    // Student B1 signs in on the SAME shared phone and registers it (even with a new push token for same device_id)
    expect(
      (
        await mobilePost(
          "push-subscribe",
          {
            endpoint: "expo-local://android/shared-phone-01-b1",
            platform: "android",
            device_id: sharedDeviceId,
          },
          tokenB1,
        )
      ).status,
    ).toBe(200);

    // Run worker -> A1's pending job on sharedDeviceId MUST be cancelled, ZERO Batch A pushes to shared phone!
    const handoffSent: { endpoint: string; data: { groupId: number } }[] = [];
    await processPushDeliveryQueue(sql, {
      adapter: createLocalSimulatedPushAdapter(handoffSent),
      ignoreBackoff: true,
    });
    expect(handoffSent.some((s) => s.endpoint === sharedEndpoint || s.endpoint === "expo-local://android/shared-phone-01-b1")).toBe(false);

    const [cancelledA1Job] = await sql`
      select status, last_error from push_delivery_job
      where message_id = ${msgBeforeSwitch} and endpoint = ${sharedEndpoint}
    `;
    expect(cancelledA1Job?.["status"]).toBe("cancelled");

    // Now admin publishes a Batch B pinned notice -> Student B1 receives it on the shared phone!
    const sendB = await webPost(
      "group-send",
      { group_id: groupB, body: "Batch B Mechanics seminar starts at 6 PM.", pinned: true },
      ownerCookie,
    );
    expect(sendB.status).toBe(200);
    const bSent: { endpoint: string; data: { groupId: number; messageId: number } }[] = [];
    await processPushDeliveryQueue(sql, {
      adapter: createLocalSimulatedPushAdapter(bSent),
      ignoreBackoff: true,
    });
    expect(
      bSent.some(
        (s) =>
          s.endpoint === "expo-local://android/shared-phone-01-b1" &&
          s.data.groupId === groupB &&
          s.data.messageId === Number(sendB.json.id),
      ),
    ).toBe(true);
  });

  it("4. Exercises production Web Push (VAPID) and Expo Push v2 adapters against local HTTP fixtures with separated queued/provider_accepted/receipt_ok/observed/expired/failed states", async () => {
    // 1. Start local HTTP fixture server emulating BOTH Web Push endpoints AND Expo Push v2 (/send + /getReceipts)
    const webRequests: { path: string; auth: string; encoding: string; bodyLen: number }[] = [];
    const expoSendBodies: { to: string; title: string; body: string; data: { groupId: number; messageId: number } }[] = [];
    let transientCalls = 0;

    const fixture = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.from(c));
      const rawBody = Buffer.concat(chunks);
      const path = req.url || "/";

      if (path.startsWith("/webpush/")) {
        webRequests.push({
          path,
          auth: String(req.headers["authorization"] || ""),
          encoding: String(req.headers["content-encoding"] || ""),
          bodyLen: rawBody.length,
        });
        if (path === "/webpush/gone") {
          res.writeHead(410);
          res.end("Gone");
          return;
        }
        if (path === "/webpush/transient") {
          transientCalls += 1;
          res.writeHead(transientCalls === 1 ? 503 : 201);
          res.end(transientCalls === 1 ? "Service Unavailable" : "Created");
          return;
        }
        res.writeHead(201);
        res.end("Created");
        return;
      }

      if (path === "/--/api/v2/push/send") {
        const body = JSON.parse(rawBody.toString("utf8"));
        expoSendBodies.push(body);
        const tok = String(body.to || "");
        if (tok.includes("RateLimitExhaust")) {
          res.writeHead(429, { "content-type": "application/json" });
          res.end(JSON.stringify({ errors: [{ code: "RATE_LIMIT" }] }));
          return;
        }
        if (tok.includes("ReceiptDead")) {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ data: { status: "ok", id: "ticket-dead-2" } }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ data: { status: "ok", id: "ticket-ok-1" } }));
        return;
      }

      if (path === "/--/api/v2/push/getReceipts") {
        const body = JSON.parse(rawBody.toString("utf8"));
        const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
        const data: Record<string, unknown> = {};
        for (const id of ids) {
          if (id === "ticket-ok-1") data[id] = { status: "ok" };
          if (id === "ticket-dead-2") {
            data[id] = {
              status: "error",
              message: "Device not registered",
              details: { error: "DeviceNotRegistered" },
            };
          }
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ data }));
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => fixture.listen(0, "127.0.0.1", () => resolve()));
    const { port } = fixture.address() as AddressInfo;
    const baseFixtureUrl = `http://127.0.0.1:${port}`;

    try {
      // Clear A1's earlier local subscriptions so this classroom scenario has exact controlled subscriptions
      const [a1Row] = await sql`select id from account where login = 'IA-NOTIF-A1'`;
      await sql`update push_subscription set active = false where account = ${a1Row?.["id"]}`;

      // Generate real VAPID keys and real browser ECDH P-256 subscription keys
      const vapid = generateVapidKeys();
      const makeBrowserKeys = () => {
        const ecdh = createECDH("prime256v1");
        ecdh.generateKeys();
        return {
          p256dh: ecdh.getPublicKey().toString("base64url"),
          auth: randomBytes(16).toString("base64url"),
        };
      };
      const kOk = makeBrowserKeys();
      const kTransient = makeBrowserKeys();
      const kGone = makeBrowserKeys();

      // Register 3 Web Push subscriptions + 3 Expo Push tokens on Batch A opted-in student A1
      expect(
        (
          await webPost(
            "push-subscribe",
            { endpoint: `${baseFixtureUrl}/webpush/ok`, ...kOk, platform: "web", device_id: "W-OK" },
            cookieA1,
          )
        ).status,
      ).toBe(200);
      expect(
        (
          await webPost(
            "push-subscribe",
            { endpoint: `${baseFixtureUrl}/webpush/transient`, ...kTransient, platform: "web", device_id: "W-RETRY" },
            cookieA1,
          )
        ).status,
      ).toBe(200);
      expect(
        (
          await webPost(
            "push-subscribe",
            { endpoint: `${baseFixtureUrl}/webpush/gone`, ...kGone, platform: "web", device_id: "W-GONE" },
            cookieA1,
          )
        ).status,
      ).toBe(200);

      expect(
        (
          await mobilePost(
            "push-subscribe",
            { endpoint: "ExponentPushToken[BatchAOptedInValid]", platform: "android", device_id: "M-OK" },
            tokenA1,
          )
        ).status,
      ).toBe(200);
      expect(
        (
          await mobilePost(
            "push-subscribe",
            { endpoint: "ExponentPushToken[BatchAReceiptDead]", platform: "ios", device_id: "M-DEAD" },
            tokenA1,
          )
        ).status,
      ).toBe(200);
      expect(
        (
          await mobilePost(
            "push-subscribe",
            { endpoint: "ExponentPushToken[BatchARateLimitExhaust]", platform: "android", device_id: "M-FAIL" },
            tokenA1,
          )
        ).status,
      ).toBe(200);

      // Realistic classroom case: Teacher pins a timetable change for Batch A!
      const timetableNotice = "Timetable change: Saturday Mechanics class moved from 8:00 AM to 2:00 PM.";
      const sendRes = await webPost(
        "group-send",
        { group_id: groupA, body: timetableNotice, pinned: true },
        ownerCookie,
      );
      expect(sendRes.status).toBe(200);
      const timetableMsgId = Number(sendRes.json.id);

      // Verify newly created jobs start strictly as `queued`
      const queuedRows = await sql`
        select status from push_delivery_job where message_id = ${timetableMsgId}
      `;
      expect(queuedRows.length).toBe(6);
      expect(queuedRows.every((r) => r["status"] === "queued")).toBe(true);

      // Verify muted A2, revoked A4, Batch B B1 have 0 jobs; declined-push A3 has 0 push jobs but HAS in-app notice
      const bellA3 = await mobileGet("notifications", tokenA3NoPush);
      expect(bellA3.json.items.some((n: { message_id: number }) => n.message_id === timetableMsgId)).toBe(true);
      expect((await mobileGet(`group-messages?group_id=${groupA}&notice=${timetableMsgId}`, tokenA4Revoked)).status).toBe(403);
      expect((await mobileGet(`group-messages?group_id=${groupA}&notice=${timetableMsgId}`, tokenB1)).status).toBe(403);

      // Create real live router adapter pointed ONLY at local 127.0.0.1 fixtures
      const liveAdapter = createConfiguredPushAdapter({
        IA_PUSH_MODE: "live",
        IA_VAPID_PUBLIC_KEY: vapid.publicKey,
        IA_VAPID_PRIVATE_KEY: vapid.privateKey,
        IA_VAPID_SUBJECT: "mailto:owner@integral.local.test",
        IA_EXPO_PUSH_URL: baseFixtureUrl,
        IA_EXPO_ACCESS_TOKEN: "SECRET_EXPO_TOKEN_NEVER_LEAK",
      });

      // Pass 1: Web ok -> provider_accepted, Web transient 503 -> retry, Web 410 -> expired;
      // Expo ok -> provider_accepted (ticket-ok-1), Expo dead -> provider_accepted (ticket-dead-2), Expo 429 -> retry
      const run1 = await processPushDeliveryQueue(sql, { adapter: liveAdapter, ignoreBackoff: true, retryBaseMs: 10 });
      expect(run1.accepted).toBe(3); // web/ok + expo ok + expo receipt-dead
      expect(run1.retried).toBe(2); // web/transient + expo 429
      expect(run1.expired).toBe(1); // web/gone 410

      // Verify real VAPID Authorization header & RFC 8291 aes128gcm encryption were actually sent!
      const okWebReq = webRequests.find((r) => r.path === "/webpush/ok");
      expect(okWebReq?.auth).toMatch(/^vapid /i);
      expect(okWebReq?.encoding).toBe("aes128gcm");
      expect((okWebReq?.bodyLen || 0) > 20).toBe(true);

      // Verify Expo payloads carried neutral lock-screen text (NEVER timetable details!)
      expect(expoSendBodies.length).toBeGreaterThanOrEqual(2);
      for (const eb of expoSendBodies) {
        expect(eb.title).toBe("Integral Academy");
        expect(eb.body).not.toContain("2:00 PM");
        expect(eb.data.groupId).toBe(groupA);
        expect(eb.data.messageId).toBe(timetableMsgId);
      }

      // Pass 2 & 3: web/transient succeeds on retry #2; expo 429 exhausts max_attempts=3 -> failed!
      const run2 = await processPushDeliveryQueue(sql, { adapter: liveAdapter, ignoreBackoff: true, retryBaseMs: 10 });
      expect(run2.accepted).toBe(1); // web/transient succeeded
      expect(run2.retried).toBe(1); // expo 429 attempt 2/3

      const run3 = await processPushDeliveryQueue(sql, { adapter: liveAdapter, ignoreBackoff: true, retryBaseMs: 10 });
      expect(run3.failed).toBe(1); // expo 429 attempt 3/3 -> permanently failed!

      // Poll Expo receipts -> ticket-ok-1 becomes `receipt_ok`, ticket-dead-2 becomes `expired` & deactivates subscription!
      const recStats = await pollExpoPushReceipts(sql, { adapter: liveAdapter });
      expect(recStats.checked).toBe(2);
      expect(recStats.receipt_ok).toBe(1);
      expect(recStats.expired).toBe(1);

      const [deadSub] = await sql`
        select active, last_error from push_subscription where endpoint = 'ExponentPushToken[BatchAReceiptDead]'
      `;
      expect(deadSub?.["active"]).toBe(false);
      expect(deadSub?.["last_error"]).toBe("DeviceNotRegistered");

      // Student A1 opens the timetable notice -> POST /api/push-ack transitions accepted/receipt_ok jobs -> `observed`!
      const ackRes = await mobilePost("push-ack", { message_id: timetableMsgId }, tokenA1);
      expect(ackRes.status).toBe(200);
      expect(ackRes.json.observed).toBe(3); // web/ok + web/transient + expo ok

      // Admin diagnostics view shows accurate states, masked tokens, and NEVER leaks secrets or full tokens!
      const diag = await webGet("push-delivery-status", ownerCookie);
      expect(diag.status).toBe(200);
      const diagText = JSON.stringify(diag.json);
      expect(diagText).not.toContain("BatchAOptedInValid");
      expect(diagText).not.toContain("SECRET_EXPO_TOKEN_NEVER_LEAK");
      expect(diagText).not.toContain(vapid.privateKey);
      expect(diagText).not.toContain(kOk.p256dh);
      expect(diagText).not.toContain(kOk.auth);

      const finalStates = await sql`
        select endpoint, status, attempts, receipt_status from push_delivery_job where message_id = ${timetableMsgId}
      `;
      const byEp = Object.fromEntries(finalStates.map((r) => [String(r["endpoint"]), r]));
      expect(byEp[`${baseFixtureUrl}/webpush/ok`]?.["status"]).toBe("observed");
      expect(byEp[`${baseFixtureUrl}/webpush/transient`]?.["status"]).toBe("observed");
      expect(Number(byEp[`${baseFixtureUrl}/webpush/transient`]?.["attempts"])).toBe(2);
      expect(byEp[`${baseFixtureUrl}/webpush/gone`]?.["status"]).toBe("expired");
      expect(byEp["ExponentPushToken[BatchAOptedInValid]"]?.["status"]).toBe("observed");
      expect(byEp["ExponentPushToken[BatchAOptedInValid]"]?.["receipt_status"]).toBe("ok");
      expect(byEp["ExponentPushToken[BatchAReceiptDead]"]?.["status"]).toBe("expired");
      expect(byEp["ExponentPushToken[BatchARateLimitExhaust]"]?.["status"]).toBe("failed");
      expect(Number(byEp["ExponentPushToken[BatchARateLimitExhaust]"]?.["attempts"])).toBe(3);
    } finally {
      await new Promise<void>((resolve) => fixture.close(() => resolve()));
    }
  });
});
