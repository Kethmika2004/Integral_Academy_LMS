# Integral Academy — Pilot Readiness Audit, Backup/Restore & Rehearsal (`ops/pilot-readiness`)

Branched from verified Phase 7 commit `67358fa` (`phase7/lesson-playback-onboarding`). Preserves the approved Lovable styling, keeps the Maths Tutor strictly in **`local-demo` (`$0.00` cap)** mode, keeps native in-app purchases disabled, and keeps all backups, student data, and credentials out of Git.

---

## 1. Original Requirements vs. Actual Application Matrix

Legend: **Tested on hardware** (observed on physical Android device) · **Simulated** (verified via real Chrome Playwright, `Pixel_8` Android emulator, or automated Vitest/HTTP tests) · **Implemented (pending hardware check)** · **Missing**.

| Capability Area | Website (Student) | Admin Dashboard | Android (`apps/mobile`) | iOS (`apps/mobile`) |
| --- | --- | --- | --- | --- |
| **Public landing & placeholders** | **Simulated** — driven by published Academy Public Content Settings (`class_name`, exact Sinhala & English motto, teacher portrait, class photos, verified results with exam year & context, WhatsApp group/channel links); empty optional sections stay hidden | **Simulated** — full **Academy settings** CMS with draft, live phone/desktop preview (`/?preview=1`), publish, discard, portrait & class photo upload, strict student `403` RBAC | N/A (starts at common Log in) | N/A (starts at common Log in) |
| **Accounts, onboarding, recovery & MFA** | **Simulated (Local Inbox + Local SMTP Capture)** — signup, verify, Student ID issuance, forgot ID, reset password, common login, staff TOTP MFA, `email_job` outbox & bounded SMTP retries (**real external mailbox delivery pending sender config**) | **Simulated** — Owner TOTP MFA, staff provisioning, **Email delivery** status & retry panel | **Tested on hardware** (login, logout, account switch, SecureStore) + **Simulated** (signup, verify, resend, forgot ID, reset & SMTP email link flow via API) | **Implemented** (Hermes export passed; not hardware-tested on iPhone) |
| **Enrollments & private bank slips** | **Simulated** — month selection, private PNG slip upload/replace, live review status/history | **Simulated** — slip viewer (`200`/`403`), approve/request/reject/revoke with mandatory reason & audit trail | **Implemented / Simulated** (API verified; **physical gallery picker pending release check**) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Lessons & in-app YouTube playback** | **Simulated (real Chrome playback observed)** — in-lesson `YT.Player` (`playing` → `2.93s` → `paused`), unavailable/embed-disabled alerts, no external YouTube default | **Simulated (real Chrome)** — paste URL, live ID validation, inline preview, error guidance, create & edit existing lessons | **Implemented** (in-app WebView `YT.Player`, fullscreen/inline enabled; **physical Android playback/fullscreen pending release check**) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Protected papers, marking schemes & marks** | **Simulated** — staggered Colombo release gating, private `no-store` PDFs, marks table, trend chart vs batch average, Top 3 strip | **Simulated** — paper batches, batch access review, paper/scheme staggered release, CSV & single mark entry, audited mark corrections | **Tested on hardware** (`IA-TEST-A` Paper #9 2-page PDF + `IA-TEST-B` deep link `403` denial + back-navigation & account switch) | **Implemented** (native WKWebView PDF path & Hermes export passed; **hardware check pending**) |
| **Student posts, replies & short-video reels** | **Simulated** — full composer (text, LaTeX, image, MP4/WebM short video with data-saver), replies, worked-solution endorsement, reactions, bookmarks, public WhatsApp share, reporting | **Simulated** — moderation queue, hide/remove/restore with audit log, report resolution, re-review flags | **Simulated (API & Hermes export verified; physical hardware check pending)** — full mobile composer (`question`/`solution`/`tip`/`video`), camera/gallery photo & short-video upload with progress/retry, equation preview, visibility notice, account-scoped drafts, duplicate-post idempotency, worked replies, author edits, teacher endorsement & re-review badges, data-saver toggle | **Implemented / Exported** (Hermes export passed; **physical hardware check pending**) |
| **Group announcements & push notifications** | **Simulated** — batch announcement/discussion groups, pinned notices, in-app notification bell, mute toggle, `?group=&notice=` highlight & server membership recheck, per-device browser push subscribe/unsubscribe + logout cleanup, reliable `push_delivery_job` worker (**real external Web Push VAPID delivery pending owner credentials**) | **Simulated** — group creation, announcement/discussion mode toggle, pinned notices, `push-delivery-status` & `push-delivery-run` monitoring | **Simulated (API & Hermes export verified)** — batch groups, pinned notices, mute/unmute, in-app bell fallback when push declined, per-device registration + shared-phone logout cleanup, neutral lock-screen payloads (**real Android background FCM delivery pending EAS dev build & owner credentials**) | **Implemented / Exported** (same client & neutral payload path as Android; **real iPhone background APNs delivery pending EAS build & Apple credentials**) |
| **Combined Maths Tutor (`local-demo`, `$0.00`)** | **Simulated** — bilingual EN/සිං/Mixed, 7 learning actions, SVG diagrams, entitled citations, error reporting, strictly `local-demo` (`$0.00`) | **Simulated** — provider/cap config (`$0.00`), syllabus sources, OCR approval, error report queue | **Tested on hardware** (Sinhala keyboard typing & Send with keyboard open on physical Android) + **Simulated** (`Pixel_8` + API) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Profile extras (avatar, cover, charts, badges)** | **Simulated** — avatar/cover upload, marks trend chart vs batch average, **topic accuracy radar chart**, **earned milestones & badges** (strictly release-gated, zero unpublished mark leakage), Top 3 opt-in/alias | Student directory via enrollment & paper desks + optional paper `topic` tagging | **Simulated (API & Hermes export verified; physical gallery picker check pending)** — private avatar/cover display & camera/gallery upload, marks trend chart, topic accuracy radar, earned milestones, marks history, Top 3 opt-in/alias | **Implemented / Exported** (same as Android; **hardware check pending**) |

---

## 2. Placeholders Fixed & Larger Gaps (with Acceptance Tests)

### Fixed in `ops/pilot-readiness`
1. **Generic WhatsApp & fake contact links on landing page (`src/routes/index.tsx`):** Removed empty `https://chat.whatsapp.com/`, `https://whatsapp.com/channel/`, and fake `https://wa.me/94771234567` / `+94 77 123 4567` / `hello@integralacademy.lk` links; replaced CTAs with direct `/signup` and `/login` portal links and explicit owner-configuration notices.
2. **Sample preview labeling (`src/routes/index.tsx`):** Explicitly labeled landing-page counters, Hall of Fame results, timetable, tutor photo placeholder, testimonials, and contact box as **Sample preview / prototype examples** so students cannot mistake mock data for verified results.
3. **Mobile private-post WhatsApp share guard (`apps/mobile/src/screens/FeedScreen.tsx`):** Restricted the **WhatsApp** share button to `post.audience === "public"` only (matching web privacy rules so private academy/batch posts cannot be shared externally).

### Pending Hardware Release Checks (from Phase 7)
- **Check H1 — Physical Android YouTube playback & fullscreen:** Open `exp://<wifi-ip>:8081` in Expo Go as `IA-TEST-A` → **Classes** → tap **▶ Watch recording** → verify video plays, pauses, enters/exits fullscreen, and returns to lesson notes inside the app without opening external YouTube.
- **Check H2 — Physical Android bank-slip gallery picker & onboarding:** Tap **Create account** → verify email via local inbox token → log in with issued Student ID → **Choose bank slip photo** from device gallery → submit enrollment → verify `Pending` status and admin approval unlock.
- **Check H3 — Physical iPhone Expo Go smoke check:** Repeat H1/H2 and Paper #9 viewer check on iOS.
- **Check H4 — Physical Android/iOS mobile community composer & short-video check (Phase 8):** Photograph a handwritten question, preview image & equation, publish to batch, reply in Sinhala/English as a same-batch peer, verify account-switch draft isolation, and test short-video selection/preview/retry with data-saver ON (see `phase8_mobile_composer_review.md`).
- **Check H5 — Physical Android/iOS profile avatar/cover upload & progress view:** Open **Profile** on device, upload a photo as avatar and cover via gallery/camera, confirm immediate update on mobile and web `/profile`, and inspect the topic accuracy radar and milestone cards.

### Larger Functional & Pilot Gaps (with Concrete Acceptance Tests)
1. **Real external mailbox SMTP delivery (configuration & approved live test pending):**
   - *Implemented & verified locally:* Server-side SMTP transport (`server/mailer.mjs`), `email_job` outbox with bounded retries, admin failed-job visibility/retry, and `.env.example` documentation are implemented and verified end-to-end against local loopback SMTP capture (`scripts/smtp-capture.mjs`).
   - *Acceptance test for live mailbox sign-off:* Configure owner-supplied `IA_SMTP_*` and `IA_PUBLIC_BASE_URL` in host environment (never committed), send verification/forgot-ID/reset to one owner-approved external test recipient, confirm inbox delivery within 60 s, verify link opens cleanly on the same phone, and confirm zero secrets/tokens appear in logs.
2. **External push credentials & real background delivery (Web Push VAPID / Android FCM / iPhone APNs — production adapters implemented & fixture-tested; external credentials & EAS dev builds pending owner approval):**
   - *Implemented & verified locally (`feature/push-delivery-adapters`):*
     - **Web Push adapter (`server/push-adapters.mjs`):** Uses `web-push` (`generateRequestDetails` RFC 8291 `aes128gcm` encryption + RFC 8292 VAPID ES256 JWT) with `IA_VAPID_PUBLIC_KEY` / `IA_VAPID_PRIVATE_KEY` / `IA_VAPID_SUBJECT`; client (`NotificationBell.tsx`) fetches `GET /api/push-config` and subscribes via real `registration.pushManager.subscribe(...)`.
     - **Mobile Push adapter (`server/push-adapters.mjs` + `apps/mobile/src/pushClient.ts`):** Documented **Expo Push Service v2** path (`POST /--/api/v2/push/send` + `POST /--/api/v2/push/getReceipts`, `ExponentPushToken[...]`, `expo-notifications` channel `batch-notices`, runtime permission handling, OS token rotation listener, tap-to-open notice deep linking, and logout cleanup).
     - **Accurate delivery states (migration `v12`) & Admin Diagnostics (`AdminPushDesk`):** Separates `queued`, `retry`, `provider_accepted`, `receipt_ok`, `observed` (`POST /api/push-ack`), `expired` (auto-deactivating `404`/`410` or `DeviceNotRegistered` subscriptions), `failed` (permanent error or retries exhausted), and `cancelled` (revoked/muted/logged-out/reassigned). Admin diagnostics masks endpoints/tokens and never exposes VAPID keys, `p256dh`, `auth`, or Expo access tokens.
     - **Background worker lifecycle:** `startPushDeliveryWorker(sql)` runs every `IA_PUSH_WORKER_INTERVAL_MS` (default 15 s) in live server runtime (stopped cleanly on shutdown), plus immediate async dispatch trigger after `group-send`; `IA_PUSH_MODE=local` stays the safe default.
   - *Requirements for real external delivery (pending owner approval & credentials):*
     - **Real Web Push (HTTPS browser):** Generate VAPID keys (`npx web-push generate-vapid-keys`), set `IA_PUSH_MODE=live`, `IA_VAPID_PUBLIC_KEY`, `IA_VAPID_PRIVATE_KEY`, `IA_VAPID_SUBJECT` in host env behind HTTPS.
     - **Android background delivery (FCM v1 via Expo Push):** Configure a Firebase project + FCM v1 service account key in Expo EAS (`eas credentials`), add `extra.eas.projectId` to `apps/mobile/app.json`, build an **EAS development or production build** (required for locked-screen Android background push; Expo Go falls back to local simulation), and set `IA_PUSH_MODE=live` (+ optional `IA_EXPO_ACCESS_TOKEN`).
     - **iPhone background delivery (APNs via Expo Push):** Enroll in Apple Developer Program, upload APNs Key (`.p8`) in Expo EAS, build an **EAS iOS development or production build** with `extra.eas.projectId`, and verify locked-screen tap-to-open on a physical iPhone.
3. **Mobile community post, reply & short-video reel composer (implemented on `feature/mobile-community-composer`; physical-device check H4 pending):**
   - *Implemented & verified via automated tests + Expo exports:* Full composer, camera/gallery photo & short-video uploads with progress/retry, equation preview, batch visibility summary, account-scoped drafts, duplicate-post idempotency, worked replies, author edits, endorsement re-review, and feed data-saver toggle (see `phase8_mobile_composer_review.md`).
   - *Remaining sign-off:* Complete physical-device Check H4 on Android/iOS hardware.
4. **Public HTTPS deployment & owner-configured real landing details:**
   - *Acceptance test:* Deploy behind TLS (`https://`), verify `Secure` cookie flag and strict `Origin` CSRF checks, verify non-LAN public hostname gating is intentionally updated for the pilot domain only, and replace sample landing figures/contact/WhatsApp links with verified owner data.
5. **Profile topic radar chart, badges & mobile avatar/cover upload (implemented on `feature/student-progress-profile`; physical-device check H5 pending):**
   - *Implemented & verified via automated acceptance tests (`src/test/student-progress-profile.test.ts`), web build, and Expo exports:* Student with >= 2 released scored papers sees topic accuracy breakdown/radar and real earned milestones with zero leakage of unpublished future paper marks; mobile Bearer avatar/cover upload persists and serves identical SHA-256 bytes across web and mobile.
   - *Remaining sign-off:* Complete physical-device Check H5 on Android/iOS hardware.

---

## 3. Backup & Recovery Runbook

### Storage Layout
All Integral Academy state—including **private binary files** (`enrollment.slip`, `paper.paper_pdf`, `paper.scheme_pdf`, `account.avatar_bytes`, `account.cover_bytes`, `community_post.media_bytes`, `community_post.poster_bytes`)—is stored inside PostgreSQL (`bytea` columns across 37 tables defined in `server/schema.sql`). Database credentials (`database.json`) and optional local review credentials (`review-owner.json`) stay in `IA_LOCAL_DIR` (default `%USERPROFILE%\.integral-academy-local`) and are **excluded** from logical backup archives. `.gitignore` excludes `backups/`, `*.ia-backup/`, and `*.ia-backup.gz`.

### Documented Backup & Restore Commands (Windows PowerShell)

**Create a verified backup (default location: `%USERPROFILE%\.integral-academy-backups\ia-backup-<db>-<timestamp>` — outside Git):**
```powershell
npm.cmd run backup
# Or specify a custom outside-Git directory / database:
node scripts/backup.mjs --out "$env:USERPROFILE\.integral-academy-backups\pre-pilot" --database integral
```

**Restore into an empty target environment (verifies SHA-256 checksum, runs schema migrations, restores all 37 tables atomically, and advances sequences):**
```powershell
node scripts/restore.mjs --from "$env:USERPROFILE\.integral-academy-backups\pre-pilot" --database integral
# Add --force ONLY when intentionally replacing a non-empty database:
node scripts/restore.mjs --from "$env:USERPROFILE\.integral-academy-backups\pre-pilot" --database integral --force
```

**Run the automated isolated restore drill (never touches the working DB on port `55432`):**
```powershell
npm.cmd run drill:restore
```

### Observed Isolated Restore Drill Results (`ops/pilot-readiness`)
Executed `node scripts/drill-backup-restore.mjs` using two separate disposable PostgreSQL instances in `%TEMP%` (ports `55434` source and `55435` target; working DB on `55432` untouched):
- **Backup elapsed time:** `91 ms` (gzipped snapshot + `manifest.json` SHA-256 verified, capturing bank slip, profile avatar, released paper PDF, and locked future marking scheme).
- **Restore elapsed time:** **`1031 ms`** (`1112 ms` total CLI elapsed time including schema migration, SHA-256 verification, atomic table restore, and sequence resets).
- **Post-restore verification passed:**
  1. Restored `OWNER` signed in with TOTP MFA and opened the private bank slip (`GET /api/slip/1` → `200 image/png`, exact SHA-256 match).
  2. Approved `IA-DRILL-A` opened restored profile avatar (`200`, exact SHA-256 match) and released paper PDF (`GET /api/paper-file/1/paper` → `200 application/pdf`, exact SHA-256 match).
  3. Unapproved `IA-DRILL-B` was strictly denied on the same paper (`403 denied`).
  4. Unreleased marking scheme (`scheme_release_at` +7 days) remained locked (`403`, `scheme_status: "upcoming"`).
  5. Corrected mark (`91/100`), mark correction history (`84 → 91`, reason `"Added Q4 integration part (b) marks"`), enrollment approval history, and paper batch approval history matched pre-backup records.
  6. New post-restore batch insert succeeded with no sequence collision.
- **Manual steps required on a new host:**
  1. Provision target PostgreSQL (`node scripts/local.mjs db` or managed Postgres) so `database.json` exists in `IA_LOCAL_DIR`.
  2. Transfer the backup folder (`manifest.json` + `snapshot.json.gz`) over an encrypted channel (never commit to Git).
  3. Run `node scripts/restore.mjs --from <backup-dir>` and start the app server (`node .output/server/index.mjs`).
  4. Owner signs in using their existing TOTP authenticator entry (restored in `account.secret`) and spot-checks one slip, one paper, and `/admin`.

---

## 4. Repeatable One-Batch Local Rehearsal

Demo seeding (`scripts/seed-phone-test.mjs`) remains strictly separate from normal startup (`node scripts/local.mjs db` → `node .output/server/index.mjs`).

**Automated isolated rehearsal (uses disposable port `55436`; leaves working DB untouched):**
```powershell
npm.cmd run rehearse:pilot
```

**Rehearsal sequence exercised (all 7 steps verified):**
1. First-owner provisioning (`OWNER`) & TOTP MFA sign-in.
2. Student account issuance (`signup` → `verify` → Student ID) & recovery (`forgot-id`, `forgot-password` → `reset`).
3. Creating a batch, course, priced class month, and lesson with a validated YouTube recording URL.
4. Student bank-slip submission → Admin approval → Student opening approved lesson and retrieving recording details (`video_id` + `embed_url`).
5. Releasing a paper and its marking scheme at different Colombo times (paper available `200` while scheme stays locked `403`, then scheme unlocks `200` once its release timestamp passes).
6. Recording an initial mark (`82/100`) and applying an audited correction (`88/100` with mandatory reason; 2 `mark_history` rows verified).
7. Creating a batch announcement group & sending a pinned notice → verifying student unread notification delivery.

---

## 5. Email Delivery Setup, Retry Behavior & Verification (`feature/email-delivery`)

### Configuration (`.env.example`)
All email settings are server-side environment variables documented with placeholders in [`.env.example`](../../.env.example):
- `IA_MAIL_MODE`: `local` (default — writes to PostgreSQL `inbox` table for local dev & tests) or `smtp` (delivers via SMTP).
- `IA_PUBLIC_BASE_URL`: Public academy URL used in verification and reset links (e.g. `https://academy.example.lk`, or `http://192.168.32.31:5180` for LAN phone tests).
- `IA_SMTP_HOST`, `IA_SMTP_PORT`, `IA_SMTP_TLS` (`starttls` for port 587, `smtps` for port 465, or `none` strictly restricted to loopback `127.0.0.1`/`localhost`/`::1`), `IA_SMTP_USER`, `IA_SMTP_PASS`, `IA_SMTP_FROM`.
- `IA_SMTP_MAX_RETRIES` (default `3`, max `5`), `IA_SMTP_RETRY_BASE_MS` (default `250`), `IA_SMTP_TIMEOUT_MS` (default `5000`).

### Outbox Reliability & Security Guarantees
- **Atomic recording:** Every `signup`, `resend`, `verify` (Student ID notice), `forgot-id`, `forgot-password`, and `staff` invite writes an `email_job` row (migration v6; included in `backup.mjs` / `restore.mjs`) inside the same PostgreSQL transaction as the account/ticket update.
- **Bounded retries:** Temporary SMTP failures (`ECONNREFUSED`, timeouts, `4xx`) retry up to `IA_SMTP_MAX_RETRIES` with exponential backoff. Permanent `5xx` or TLS config errors fail immediately without looping.
- **Recoverability & generic responses:** If SMTP is down, signup/recovery still returns a generic `{ ok: true }` response; the account remains cleanly recoverable via **Resend verification** or **Account recovery**, and authorized admins see failed jobs (recipient, kind, attempts, sanitized `last_error`) with a **Retry delivery** button in `/admin`.
- **Zero secret leaks:** Delivered job bodies are cleared (`body = ''`) immediately on `sent`; expired token jobs (>30 min) cannot be retried; `admin-data` never returns `email_job.body`; server error logs redact tokens, full recovery URLs, passwords, and SMTP credentials.

### Separated Verification Evidence
- **Local SMTP Capture (Automated Vitest + Live Chrome E2E — Passed):**
  - `src/test/email-delivery.test.ts` (3/3 tests passed within **11/11 files, 35/35 Vitest tests**) against loopback `scripts/smtp-capture.mjs` with `AUTH PLAIN` and `IA_PUBLIC_BASE_URL=https://academy.example.lk`: verified signup email, single-use verification link, Student ID email, forgotten ID, expired & single-use password reset, automatic 2nd-attempt recovery on transient SMTP `421`, full SMTP outage generic response + secret-free logs + admin visibility + resend recovery + admin retry, and mobile same-phone token/link flow.
  - Live Chrome E2E against production `.output/server/index.mjs` (`IA_MAIL_MODE=smtp` + local SMTP capture): registered synthetic student via `/signup`, followed captured SMTP link to `/verify#<token>`, received `IA000065`, signed in, completed `/recover` → `/reset#<token>` via captured SMTP email, simulated SMTP outage, and confirmed `/admin` displayed `failed (3/3 · smtp)` and **Retry delivery** delivered the email cleanly.
- **Real External Mailbox Delivery:** **Pending** until owner supplies real SMTP sender credentials and approves a real external test recipient.
- **Physical-Phone Checks:** **Pending** (Check H1: Android in-lesson YouTube playback & fullscreen; Check H2: Android bank-slip gallery picker; Check H4: opening a real verification/reset email on the same physical phone and signing into the Expo app).

---

## 6. Mixed-Topic Marks & Batch Announcement Notification Delivery (`feature/mixed-topic-marks`, `feature/batch-notice-delivery`)

### Mixed-Topic Per-Paper Marks (`feature/mixed-topic-marks`)
- **Schema & Audit (`v9`):** Added `paper_mark_topic(mark_id, topic, earned, available)` (included in `scripts/backup.mjs`) and `old_topics`/`new_topics` snapshots on `mark_history`.
- **Accuracy Rules:** Weighted aggregation (`sum(earned) / sum(available)`) per topic across released scored papers; whole-paper `paper.topic` remains useful for genuinely single-topic papers, while unbroken mixed-paper totals are **never** inferred into topic accuracy.
- **Verified Acceptance Test (`src/test/student-progress-profile.test.ts` — 3/3 passed):**
  - Unbroken mixed-paper total (`70/100`, no `topic_marks`) produces `topic_accuracy = []`.
  - Paper A (`Mechanics 8/10`, `Calculus 6/20`) + Paper B (`Mechanics 12/30`) → `Mechanics 20/40 = 50%`, `Calculus 6/20 = 30%`, unpublished future paper (`38/40`) excluded.
  - Correcting Paper B to `15/30` without a reason returns `400 reason`; with reason `"Re-marked Q3 force diagram"` → `Mechanics 23/40 = 57.5%`, `Calculus 6/20 = 30%`, web and mobile `profile-data` match identically, audit history captures `old_topics` & `new_topics`, and legacy CSV + single-topic papers continue working seamlessly.

### Batch Announcement Notification Delivery (`feature/batch-notice-delivery`, `feature/push-delivery-adapters`)
- **Schema, Worker & Adapters (`v10` + `v12`):** Extended `push_subscription` (`platform`, `device_id`, `session_hash`, `active`, `last_error`, `updated_at`), added `push_delivery_job` outbox (`provider`, `provider_ticket_id`, `receipt_status`, `receipt_checked_at`, `accepted_at`, `observed_at`, unique `dedupe_key`; included in `scripts/backup.mjs`), added production `createWebPushAdapter` (RFC 8291/8292 VAPID) + `createExpoPushAdapter` (Expo Push v2 send + receipts) in `server/push-adapters.mjs`, guarded periodic worker loop in `server/push-worker.mjs`, `AdminPushDesk` diagnostics panel in `/admin`, real Web `PushManager` subscribe/unsubscribe in `NotificationBell.tsx`, and `expo-notifications` client in `apps/mobile/src/pushClient.ts`.
- **Privacy & Safety Guarantees:** Neutral lock-screen text (`"Integral Academy"` / `"New pinned batch notice — open Integral Academy to read."`), just-in-time membership/mute/ownership rechecks before dispatch, rechecked membership when opening `/messages?group=<id>&notice=<msgId>`, in-app notice preserved even when push permission is declined, automatic cleanup on `POST /api/logout`, and automatic device reassignment + pending-job cancellation when two students share one phone.
- **Separated Delivery Evidence:**
  - **Local Simulated & Local HTTP Provider Fixtures (Passed):** `src/test/batch-notifications.test.ts` (4/4 tests passed within **15/15 files, 49/49 Vitest tests**; root & mobile `tsc --noEmit`, `vite build`, and Expo `android`/`ios`/`web` exports all passed). Exercised both local simulation and real `createWebPushAdapter` (real VAPID keys + ECDH P-256 `aes128gcm` encryption over loopback HTTP fixture: `201` → `provider_accepted`, `503` → `retry` → `provider_accepted`, `410` → `expired` + subscription deactivated) and real `createExpoPushAdapter` (loopback `/--/api/v2/push/send` + `/--/api/v2/push/getReceipts`: ticket → `provider_accepted` → receipt `ok` → `receipt_ok` → `POST /api/push-ack` → `observed`; receipt `DeviceNotRegistered` → `expired` + deactivated; `429` × 3 → `failed`), plus pinned Batch A timetable change excluding Batch B / muted / revoked students, declined-push in-app notice access, `403` when opening old notice after revocation, masked admin diagnostics with zero secret leakage, and two students sharing one `device_id`.
  - **Real Web Push (VAPID in live browser over HTTPS):** **Pending** owner-supplied `IA_VAPID_*` credentials and HTTPS origin.
  - **Android Background Delivery (FCM v1 via EAS dev build):** **Pending** Firebase/FCM v1 credentials, `extra.eas.projectId`, and Expo EAS dev build on a physical Android phone.
  - **iPhone Background Delivery (APNs via EAS dev build):** **Pending** Apple Developer APNs key, `extra.eas.projectId`, and Expo EAS dev build on a physical iPhone.

### External Mathematics Content Discovery (`feature/math-content-discovery`)
- **Schema, Safe Importer & Scheduled Refresh (`v13` + `v14`):** Added `math_discovery_source` (with `last_successful_fetch_at`, `last_successful_count`) and `math_discovery_item` (with `missing_upstream`, `last_seen_at`; both included in `scripts/backup.mjs`) plus source attribution and documented external-rank fields on `community_post`. `server/discovery.mjs` supports RSS 2.0, Atom 1.0, and official JSON APIs, blocks private LAN / metadata SSRF destinations, validates every redirect hop against `allowed_host` (preventing protocol downgrade and cross-host redirects), deduplicates repeated imports, runs a guarded background scheduled refresh worker (`startDiscoveryRefreshWorker`, configurable via `IA_DISCOVERY_REFRESH_INTERVAL_MS`, default 30 min, stopped cleanly on shutdown), keeps items that roll off a feed available in the teacher review queue (`status = 'pending'`, `missing_upstream = true`), and preserves previously approved posts, queued items, and last successful snapshot metadata (`last_successful_fetch_at`, `last_successful_count`) if a subsequent refresh fails.
- **Private Review Queue & Accurate Labels:** Imported items stay private in `AdminDiscoveryDesk` until approved by staff with a Sinhala or English teaching note, topic, and audience/batch; withdrawal removes the published post immediately with audit history. Feed badges strictly distinguish `"New from [source]"` (recent curated items), `"Trending in your batch"` (measured >= 3 distinct students), and external popularity labels (ONLY when both ranking and time window are documented by the source).
- **Verified with Local RSS, Atom 1.0 & JSON Fixtures (`src/test/math-content-discovery.test.ts` — 3/3 passed within 16/16 Vitest files, 52/52 tests):**
  - RSS 2.0 double-import deduplication, missing-date handling, isolation of malformed XML / HTTP 503 / disallowed cross-host redirect / SSRF URLs, private pre-approval visibility (`403` for students), Batch A approval with Sinhala teaching note + Batch B isolation, rolling-feed retention (`status = 'pending'`, `missing_upstream = true`), and immediate post withdrawal.
  - JSON API documented ranking + time window enforcement (`Most read #1 (7-day window)` shown; undocumented rank omitted).
  - **Atom 1.0 successive-response & scheduled-refresh check:** Response 1 imported Problem 0 (approved for Batch A) and Problem A (pending). On Response 2 (Problem A rolled off, Problem B added), the background `startDiscoveryRefreshWorker` automatically imported Problem B into the private review queue without a teacher clicking Import, while Problem A remained `status = 'pending'` (`missing_upstream = true`) and reviewable. On Response 3 (HTTP 503 outage), `last_status = 'error'` (`http_503`) was recorded while `last_successful_fetch_at`, `last_successful_count`, approved Problem 0 in the student feed, and pending Problems A & B were strictly preserved — and the teacher subsequently approved rolled-off Problem A cleanly into Batch A's feed.

---

## 7. First-Batch Sign-Off Checklist & Shortest Path to Pilot

### Automated & Local Verification (Signed Off — Ready for Staging)
- [x] **Accounts, onboarding, MFA & local SMTP capture:** Signup, email verification, Student ID issuance, forgot ID, password reset, TOTP MFA, `email_job` bounded retries, and admin retry desk (`src/test/email-delivery.test.ts`).
- [x] **Enrollments, private bank slips & in-lesson YouTube playback:** Month selection, PNG slip upload/replace, admin review/audit, entitlement-gated lesson recording details, and real Chrome `YT.Player` playback (`src/test/phase7-playback-onboarding.test.ts`).
- [x] **Protected papers, staggered Colombo release & mixed-topic marks:** `no-store` PDFs, separate paper/scheme release, `paper_mark_topic` weighted accuracy + audited corrections, topic radar & milestones (`src/test/student-progress-profile.test.ts`).
- [x] **Community composer, moderation & external math discovery:** Photo/short-video uploads, Sinhala/LaTeX replies, teacher endorsements, RSS/Atom/JSON discovery importer, scheduled background refresh, rolling-feed item retention, failure-resilient last-successful snapshot preservation, and accurate feed badges (`src/test/mobile-composer.test.ts`, `src/test/math-content-discovery.test.ts`).
- [x] **Batch announcements & push delivery adapters (local fixtures):** Pinned notices, mute/revocation/shared-phone guards, Web Push VAPID + Expo Push v2 request/receipt fixtures, and masked admin diagnostics (`src/test/batch-notifications.test.ts`).
- [x] **Academy Public Content CMS:** Draft, phone/desktop preview (`/?preview=1`), atomic publish, and student `403` RBAC (`src/test/public-content-settings.test.ts`).
- [x] **Backup/restore drill & repeatable one-batch rehearsal:** Isolated PostgreSQL + `bytea` restore verified (`npm.cmd run drill:restore`, `npm.cmd run rehearse:pilot`); AI Tutor locked to `local-demo` (`$0.00` cap).

### Pending Owner & Hardware Sign-Off Before Admitting Batch 1
- [ ] **Physical-device release checks (H1–H5):** Verify on real Android (and iPhone where available): (H1) in-lesson YouTube playback & fullscreen, (H2) bank-slip gallery upload & onboarding, (H3) iOS Expo Go smoke check, (H4) handwritten photo/short-video composer & same-phone email link opening, and (H5) profile avatar/cover upload & progress radar.
- [ ] **External email delivery sign-off:** Configure owner-supplied `IA_MAIL_MODE=smtp`, `IA_PUBLIC_BASE_URL`, and `IA_SMTP_*` in host env (never committed) and complete 1 live verification + reset check to an owner-approved mailbox.
- [ ] **Real push credentials & EAS dev builds (optional for Day 1; in-app bell works without push):** Supply `IA_VAPID_*` for HTTPS Web Push and EAS Firebase FCM v1 / Apple APNs credentials + dev builds for locked-screen Android/iOS background push.
- [ ] **Public HTTPS hosting, real academy content & off-host backups:** Deploy Nitro + managed PostgreSQL behind HTTPS, allow the pilot domain in `server/api.mjs`, publish real portrait/motto/verified results/WhatsApp links via **Academy settings** (replacing sample previews), schedule daily off-host `npm.cmd run backup`, and run one staging pass of `npm.cmd run rehearse:pilot` + `npm.cmd run drill:restore` while keeping the AI Tutor in `local-demo` (`$0.00` cap).
