import { database } from "./local.mjs";
import { accountAction, Problem, requireValue, viewer } from "./accounts.mjs";
import { school } from "./enrollment.mjs";
import { papersAction, servePaperFile, serveProfileImage } from "./papers.mjs";
import { hasPaperBatchAccess } from "./papers.mjs";
import { communityAction, publicPostView, servePostMedia, serveReplyMedia } from "./community.mjs";
import { createFeedSseResponse } from "./feed-events.mjs";
import { serveCachedMedia } from "./media-extractor.mjs";
import { messagingAction } from "./messaging.mjs";
import { startPushDeliveryWorker, stopPushDeliveryWorker } from "./push-worker.mjs";
import {
  discoveryAdminAction,
  startDiscoveryRefreshWorker,
  stopDiscoveryRefreshWorker,
} from "./discovery.mjs";
import {
  buildDeterministicTutorReply,
  createTutorStreamResponse,
  isHintOnlyActive,
  isSourceAllowedForStudent,
  serveTutorAttachment,
  tutorAction,
} from "./tutor.mjs";
import { getPublicContent, publicContentAdminAction, servePublicAsset } from "./public-content.mjs";
import {
  dailyQuestionAdminAction,
  finalizeClosedMonths,
  getDailyCalendar,
  getPublicDailyQuestion,
  submitDailyAttempt,
} from "./daily-question.mjs";
import {
  getDailyArchive,
  getMonthlyCertificate,
  getOrCreateChallengeDiscussion,
  getStudentDailyAnalytics,
  startDailyChallengeSchedulerWorker,
  submitDailyReport,
  toggleDailyBookmark,
  unlockDailyHint,
} from "./daily-scheduler.mjs";
import { studentSocialAction } from "./student-social.mjs";
import { studyToolsAction } from "./study-tools.mjs";
import { academicAction, serveClassForumMedia, serveClassResource } from "./academic.mjs";
import { assessmentsAction, serveAssignmentFile } from "./assessments.mjs";
import { digest } from "./security.mjs";
let connection;
const db = () => {
  if (!connection) {
    connection = database();
    startPushDeliveryWorker(connection);
    startDiscoveryRefreshWorker(connection);
    startDailyChallengeSchedulerWorker(connection, finalizeClosedMonths);
  }
  return connection;
};
export async function closeDb() {
  stopPushDeliveryWorker();
  stopDiscoveryRefreshWorker();
  if (connection) {
    const active = connection;
    connection = undefined;
    await active.end();
  }
}
export const principal = (req, active = true) => viewer(db(), req, active);
const cache = {
  "cache-control": "private, no-store, max-age=0",
  pragma: "no-cache",
  expires: "0",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};
function isPrivateLanHost(hostname) {
  if (["127.0.0.1", "localhost", "::1"].includes(hostname)) return true;
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true; // 10.0.0.0/8 (includes Android emulator 10.0.2.2)
  if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16 (home/school Wi-Fi LAN)
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
  return false;
}
const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { ...cache, ...headers } });
const paperGetActions = ["papers-data", "profile-data", "leaderboard", "admin-papers-data", "quiz-list"];
const paperPostActions = [
  "paper-access-request",
  "profile-save",
  "profile-image-upload",
  "paper-batch",
  "paper-batch-settings",
  "paper-access-review",
  "paper-create",
  "paper-scheme",
  "mark-save",
  "marks-csv-preview",
  "marks-csv-commit",
  "quiz-create",
  "quiz-publish",
  "quiz-submit",
  "quiz-grade",
];
const socialGetActions = [
  "settings-get",
  "student-search",
  "social-connections",
  "student-profile",
  "student-compare",
];
const socialPostActions = [
  "settings-account-save",
  "settings-appearance-save",
  "settings-privacy-save",
  "settings-notifications-save",
  "settings-change-password",
  "settings-logout-other-sessions",
  "settings-request-deactivation",
  "support-ticket-create",
  "profile-image-remove",
  "social-follow",
  "social-unfollow",
  "social-follow-respond",
  "social-remove-follower",
  "social-block",
  "social-unblock",
  "social-report-user",
];
const studyGetActions = ["study-dashboard"];
const studyPostActions = ["study-timer-save", "study-heartbeat", "study-session-save"];
const academicGetActions = ["enrollment-catalog", "my-classes", "classroom-data", "papers-overview"];
const academicPostActions = [
  "enrollment-submit",
  "enrollment-replace",
  "lesson-progress-save",
  "class-forum-post-create",
  "class-forum-reply-create",
  "class-forum-react",
  "class-forum-moderate",
  "paper-bookmark-toggle",
  "bank-config-save",
  "month-save",
  "enrollment-review-v2",
  "class-resource-create",
  "live-class-save",
  "class-announcement-create",
];
const assessmentGetActions = ["assessments-dashboard", "quiz-attempt-get", "admin-assessments-data"];
const assessmentPostActions = [
  "quiz-verify-password",
  "quiz-attempt-start",
  "quiz-attempt-autosave",
  "quiz-attempt-submit",
  "assignment-submit",
  "quiz-save-full",
  "quiz-lifecycle",
  "quiz-attempt-grade",
  "assignment-save",
  "assignment-grade",
  "assignment-publish-results",
];
const communityGetActions = ["feed", "feed-check", "admin-community-data"];
const communityPostActions = [
  "post-create",
  "post-edit",
  "post-delete",
  "post-pin",
  "poll-vote",
  "reply-create",
  "reply-edit",
  "reply-delete",
  "reply-react",
  "reply-accept",
  "reply-endorse",
  "react",
  "bookmark",
  "report",
  "feed-signal",
  "moderate",
];
const messagingGetActions = [
  "groups-data",
  "group-messages",
  "notifications",
  "push-config",
  "push-delivery-status",
];
const messagingPostActions = [
  "group-send",
  "group-mute",
  "notifications-read",
  "push-subscribe",
  "push-unsubscribe",
  "push-ack",
  "push-delivery-run",
  "push-receipts-poll",
  "group-create",
  "group-mode",
  "group-pin",
];
const discoveryGetActions = ["admin-discovery-data"];
const discoveryPostActions = [
  "discovery-source-save",
  "discovery-import",
  "discovery-review",
  "discovery-config-save",
  "discovery-scheduler-run",
  "discovery-seed-presets",
  "discovery-curate-link",
];
const publicContentGetActions = ["admin-public-content"];
const publicContentPostActions = [
  "public-content-draft",
  "public-content-publish",
  "public-content-discard",
  "public-content-asset",
];
const dailyAdminGetActions = [
  "admin-daily-questions",
  "admin-daily-dashboard",
  "admin-daily-bank",
  "admin-daily-bank-export",
];
const dailyAdminPostActions = [
  "admin-daily-question-save",
  "admin-daily-question-status",
  "admin-daily-finalize-month",
  "admin-daily-config-save",
  "admin-daily-generate-now",
  "admin-daily-template-preview",
  "admin-daily-validate-status",
  "admin-daily-schedule-reschedule",
  "admin-daily-bank-import",
  "admin-daily-correct",
  "admin-daily-report-resolve",
];
const tutorGetActions = [
  "tutor-threads",
  "tutor-thread",
  "tutor-source-open",
  "tutor-saved",
  "tutor-memory",
  "tutor-external-consent",
  "admin-tutor-data",
  "admin-ai-dashboard",
];
const tutorPostActions = [
  "tutor-ask",
  "tutor-warmup",
  "tutor-cancel",
  "tutor-thread-manage",
  "tutor-turn-feedback",
  "tutor-memory-save",
  "tutor-external-consent-save",
  "tutor-attachment-upload",
  "tutor-ocr-confirm",
  "tutor-attachment-delete",
  "tutor-check-working",
  "tutor-report-error",
  "tutor-source-save",
  "tutor-source-action",
  "tutor-config-save",
  "tutor-error-review",
  "admin-ai-document-ingest",
  "admin-ai-reindex",
  "admin-ai-unload-model",
  "admin-ai-glossary-save",
  "admin-ai-glossary-bulk",
  "admin-ai-teaching-example-save",
  "admin-ai-singlish-save",
  "admin-ai-language-review-save",
  "admin-ai-provider-config-save",
  "admin-ai-provider-test-connection",
  "admin-ai-provider-test-sinhala",
  "admin-ai-config-save",
];
const authentication = [
  "login",
  "signup",
  "forgot-password",
  "forgot-id",
  "resend",
  "verify",
  "reset",
  "mfa",
  "logout",
  "staff",
];
async function payload(req, limit) {
  requireValue(req.headers.get("content-type")?.startsWith("application/json"), 415);
  const reader = req.body?.getReader();
  requireValue(reader);
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Problem(413, "image");
    }
    chunks.push(value);
  }
  try {
    const b = JSON.parse(Buffer.concat(chunks).toString());
    requireValue(b && typeof b === "object" && !Array.isArray(b));
    return b;
  } catch {
    throw new Problem(400, "invalid");
  }
}
export async function api(req) {
  try {
    const sql = db(),
      url = new URL(req.url),
      action = url.pathname.slice(5);
    requireValue(isPrivateLanHost(url.hostname), 403, "denied");
    if (req.method === "GET") {
      if (action === "brand") {
        const [b] = await sql`select name,tagline from brand`;
        return json(b);
      }
      const a = await viewer(sql, req);
      if (action === "public-content") {
        const preview = url.searchParams.get("preview") === "1";
        return json(await getPublicContent(sql, { preview, user: a }));
      }
      if (action === "daily-today") {
        return json(await getPublicDailyQuestion(sql, { user: a }));
      }
      if (action === "daily-certificate") {
        return json(await getMonthlyCertificate(sql, { code: url.searchParams.get("code") || "", user: a }));
      }
      if (action.startsWith("public-asset/")) {
        return await servePublicAsset(sql, action.slice("public-asset/".length), a);
      }
      if (action === "public-post") {
        return json(await publicPostView(sql, Object.fromEntries(url.searchParams), a));
      }
      if (action.startsWith("post-media/")) {
        return await servePostMedia(sql, action, req, a, cache);
      }
      if (action.startsWith("reply-media/")) {
        return await serveReplyMedia(sql, action.slice("reply-media/".length), a, cache);
      }
      if (action.startsWith("cached-media/")) {
        return await serveCachedMedia(sql, action.slice("cached-media/".length), a, cache);
      }
      requireValue(a, 401, "credentials");
      if (action === "feed-stream") {
        return createFeedSseResponse(sql, req, a, hasPaperBatchAccess);
      }
      if (action.startsWith("slip/")) {
        const raw = action.slice(5);
        requireValue(/^\d{1,9}$/.test(raw));
        const [e] =
          await sql`select slip, slip_mime, slip_filename from enrollment where id=${Number(raw)} and (student=${a.id} or ${a.role !== "student"})`;
        requireValue(e, 403, "denied");
        return new Response(e.slip, {
          headers: {
            ...cache,
            "content-type": e.slip_mime || "image/png",
            "content-disposition": `inline; filename="${e.slip_filename || "payment-slip.png"}"`,
          },
        });
      }
      if (action.startsWith("paper-file/")) {
        return await servePaperFile(sql, action, url, a, cache);
      }
      if (action.startsWith("class-resource/")) {
        return await serveClassResource(sql, action.slice("class-resource/".length), url, a, cache);
      }
      if (action.startsWith("class-forum-media/")) {
        return await serveClassForumMedia(sql, action.slice("class-forum-media/".length), a, cache);
      }
      if (action.startsWith("assignment-file/")) {
        return await serveAssignmentFile(sql, action.slice("assignment-file/".length), url, a, cache);
      }
      if (action.startsWith("profile-image/")) {
        return await serveProfileImage(sql, action.slice("profile-image/".length), a, cache);
      }
      if (action.startsWith("tutor-attachment/")) {
        return await serveTutorAttachment(sql, action.slice("tutor-attachment/".length), a, cache);
      }
      if (action === "me") return json(a);
      if (["admin-data", "student-data", "lesson"].includes(action))
        return json(await school(sql, action, Object.fromEntries(url.searchParams), a));
      if (academicGetActions.includes(action))
        return json(await academicAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (assessmentGetActions.includes(action))
        return json(await assessmentsAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (paperGetActions.includes(action))
        return json(await papersAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (socialGetActions.includes(action))
        return json(await studentSocialAction(sql, action, Object.fromEntries(url.searchParams), a, req));
      if (studyGetActions.includes(action))
        return json(await studyToolsAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (communityGetActions.includes(action))
        return json(await communityAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (messagingGetActions.includes(action))
        return json(await messagingAction(sql, action, Object.fromEntries(url.searchParams), a, req));
      if (tutorGetActions.includes(action))
        return json(await tutorAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (publicContentGetActions.includes(action))
        return json(await publicContentAdminAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (action === "daily-calendar")
        return json(
          await getDailyCalendar(sql, {
            user: a,
            month: url.searchParams.get("month") || "",
            selectedDate: url.searchParams.get("date") || "",
          }),
        );
      if (action === "daily-archive")
        return json(
          await getDailyArchive(sql, {
            user: a,
            params: Object.fromEntries(url.searchParams),
          }),
        );
      if (action === "daily-analytics") {
        requireValue(a.role === "student", 403, "denied");
        return json(await getStudentDailyAnalytics(sql, a.id));
      }
      if (dailyAdminGetActions.includes(action))
        return json(await dailyQuestionAdminAction(sql, action, Object.fromEntries(url.searchParams), a));
      if (discoveryGetActions.includes(action))
        return json(await discoveryAdminAction(sql, action, Object.fromEntries(url.searchParams), a));
      throw new Problem(404, "missing");
    }
    requireValue(req.method === "POST", 405);
    const originHeader = req.headers.get("origin");
    const isMobileClient = req.headers.get("x-ia-client") === "mobile";
    const hasStaleMobileCookie =
      isMobileClient && /(?:^|;\s*)ia_session=[^;\s]+/.test(req.headers.get("cookie") || "");
    const clearStaleCookieHeader = hasStaleMobileCookie
      ? {
          "set-cookie":
            "ia_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0" +
            (url.protocol === "https:" ? "; Secure" : ""),
        }
      : {};
    const isNativeMobile =
      !originHeader &&
      isMobileClient &&
      (Boolean(req.headers.get("authorization")?.startsWith("Bearer ")) ||
        ["login", "signup", "verify", "reset", "forgot-password", "forgot-id", "resend"].includes(
          action,
        ));
    requireValue(originHeader === url.origin || isNativeMobile, 403, "denied");
    const limit = ["paper-create", "paper-scheme", "class-resource-create", "assignment-save", "assignment-submit", "assignment-grade", "admin-ai-document-ingest"].includes(action)
      ? 24000000
      : ["post-create", "enrollment-submit", "enrollment-replace", "class-forum-post-create", "tutor-attachment-upload"].includes(action)
        ? 12000000
        : ["enroll", "replace", "profile-image-upload", "public-content-asset", "quiz-save-full", "quiz-attempt-autosave", "quiz-attempt-submit", "reply-create"].includes(action)
          ? 2850000
          : ["marks-csv-preview", "marks-csv-commit", "public-content-draft", "admin-daily-bank-import"].includes(action)
            ? 600000
            : 20000;
    const b = await payload(req, limit);
    if (authentication.includes(action)) {
      if (!["logout", "staff"].includes(action)) {
        let subject;
        if (action === "mfa") subject = (await viewer(sql, req, false))?.id || "unknown";
        else if (action === "login")
          subject = String(b.login || "")
            .trim()
            .toUpperCase();
        else if (action === "verify" || action === "reset") subject = String(b.token || "");
        else
          subject = String(b.email || "")
            .trim()
            .toLowerCase();
        const key = digest(action + ":" + subject.slice(0, 300));
        const [limit] =
          await sql`insert into attempt values(${key},1,now()+interval '10 minutes') on conflict(bucket) do update set count=case when attempt.until_at<now() then 1 else attempt.count+1 end,until_at=case when attempt.until_at<now() then excluded.until_at else attempt.until_at end returning count`;
        requireValue(limit.count <= 15, 429, "rate");
      }
      const result = await accountAction(sql, action, b, req);
      return json(
        result.body,
        200,
        result.cookie === undefined
          ? clearStaleCookieHeader
          : {
              "set-cookie":
                "ia_session=" +
                result.cookie +
                "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
                result.seconds +
                (url.protocol === "https:" ? "; Secure" : ""),
            },
      );
    }
    const a = await viewer(sql, req);
    requireValue(a, 401, "credentials");
    if (paperPostActions.includes(action)) return json(await papersAction(sql, action, b, a));
    if (academicPostActions.includes(action)) return json(await academicAction(sql, action, b, a));
    if (assessmentPostActions.includes(action)) return json(await assessmentsAction(sql, action, b, a));
    if (socialPostActions.includes(action))
      return json(await studentSocialAction(sql, action, b, a, req));
    if (studyPostActions.includes(action))
      return json(await studyToolsAction(sql, action, b, a));
    if (communityPostActions.includes(action)) return json(await communityAction(sql, action, b, a));
    if (messagingPostActions.includes(action)) return json(await messagingAction(sql, action, b, a, req));
    if (action === "tutor-stream") {
      return createTutorStreamResponse({
        sql,
        user: a,
        body: b,
        req,
        isHintOnlyFn: isHintOnlyActive,
        isSourceAllowedFn: isSourceAllowedForStudent,
        deterministicFallbackFn: buildDeterministicTutorReply,
      });
    }
    if (tutorPostActions.includes(action)) return json(await tutorAction(sql, action, b, a));
    if (publicContentPostActions.includes(action))
      return json(await publicContentAdminAction(sql, action, b, a));
    if (action === "daily-submit") {
      const outcome = await submitDailyAttempt(sql, { user: a, body: b });
      return json(outcome.body, outcome.status);
    }
    if (action === "daily-hint-unlock") {
      return json(
        await unlockDailyHint(sql, {
          user: a,
          questionId: b.question_id,
          hintLevel: b.hint_level,
        }),
      );
    }
    if (action === "daily-bookmark") {
      return json(await toggleDailyBookmark(sql, { user: a, questionId: b.question_id }));
    }
    if (action === "daily-report") {
      return json(await submitDailyReport(sql, { user: a, body: b }));
    }
    if (action === "daily-discuss") {
      return json(await getOrCreateChallengeDiscussion(sql, { user: a, questionId: b.question_id }));
    }
    if (dailyAdminPostActions.includes(action))
      return json(await dailyQuestionAdminAction(sql, action, b, a));
    if (discoveryPostActions.includes(action))
      return json(await discoveryAdminAction(sql, action, b, a));
    return json(await school(sql, action, b, a));
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    if (["23505", "23514", "23503", "22007", "22008", "22P02"].includes(e.code))
      return json({ error: "invalid" }, 400);
    console.error("Academy service failure", e.code || e.name);
    return json({ error: "unavailable" }, 503);
  }
}
