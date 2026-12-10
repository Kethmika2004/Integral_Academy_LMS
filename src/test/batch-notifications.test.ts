// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import {
  createLocalSimulatedPushAdapter,
  enqueueBatchNoticeDeliveries,
  processPushDeliveryQueue,
} from "../../server/push-worker.mjs";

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
      TRUNCATE account, batch, paper_batch, email_job RESTART IDENTITY CASCADE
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
    expect(androidJob?.["status"]).toBe("delivered");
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
});
