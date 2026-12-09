# Integral Academy — Pilot Readiness Audit, Backup/Restore & Rehearsal (`ops/pilot-readiness`)

Branched from verified Phase 7 commit `67358fa` (`phase7/lesson-playback-onboarding`). Preserves the approved Lovable styling, keeps the Maths Tutor strictly in **`local-demo` (`$0.00` cap)** mode, keeps native in-app purchases disabled, and keeps all backups, student data, and credentials out of Git.

---

## 1. Original Requirements vs. Actual Application Matrix

Legend: **Tested on hardware** (observed on physical Android device) · **Simulated** (verified via real Chrome Playwright, `Pixel_8` Android emulator, or automated Vitest/HTTP tests) · **Implemented (pending hardware check)** · **Missing**.

| Capability Area | Website (Student) | Admin Dashboard | Android (`apps/mobile`) | iOS (`apps/mobile`) |
| --- | --- | --- | --- | --- |
| **Public landing & placeholders** | **Simulated** — sample figures, results, timetable, testimonials & contact clearly labeled as sample previews; generic WhatsApp links removed | Brand name & motto editable (**Simulated**) | N/A (starts at common Log in) | N/A (starts at common Log in) |
| **Accounts, onboarding, recovery & MFA** | **Simulated** — signup, verify, Student ID issuance, forgot ID, reset password, common login, staff TOTP MFA (`inbox` table simulated locally) | **Simulated** — Owner TOTP MFA, staff provisioning | **Tested on hardware** (login, logout, account switch, SecureStore) + **Implemented / Simulated** (signup, verify, resend, forgot ID, reset via API) | **Implemented** (Hermes export passed; not hardware-tested on iPhone) |
| **Enrollments & private bank slips** | **Simulated** — month selection, private PNG slip upload/replace, live review status/history | **Simulated** — slip viewer (`200`/`403`), approve/request/reject/revoke with mandatory reason & audit trail | **Implemented / Simulated** (API verified; **physical gallery picker pending release check**) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Lessons & in-app YouTube playback** | **Simulated (real Chrome playback observed)** — in-lesson `YT.Player` (`playing` → `2.93s` → `paused`), unavailable/embed-disabled alerts, no external YouTube default | **Simulated (real Chrome)** — paste URL, live ID validation, inline preview, error guidance, create & edit existing lessons | **Implemented** (in-app WebView `YT.Player`, fullscreen/inline enabled; **physical Android playback/fullscreen pending release check**) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Protected papers, marking schemes & marks** | **Simulated** — staggered Colombo release gating, private `no-store` PDFs, marks table, trend chart vs batch average, Top 3 strip | **Simulated** — paper batches, batch access review, paper/scheme staggered release, CSV & single mark entry, audited mark corrections | **Tested on hardware** (`IA-TEST-A` Paper #9 2-page PDF + `IA-TEST-B` deep link `403` denial + back-navigation & account switch) | **Implemented** (native WKWebView PDF path & Hermes export passed; **hardware check pending**) |
| **Student posts, replies & short-video reels** | **Simulated** — full composer (text, LaTeX, image, MP4/WebM short video with data-saver), replies, worked-solution endorsement, reactions, bookmarks, public WhatsApp share, reporting | **Simulated** — moderation queue, hide/remove/restore with audit log, report resolution, re-review flags | **Simulated (read/react/bookmark/public-only WhatsApp share)** — **Missing:** mobile post/reply/reel composer | **Simulated/Exported** (same read-only feed as Android; **Missing:** mobile composer) |
| **Group announcements & push notifications** | **Simulated** — batch announcement/discussion groups, pinned notices, in-app notification bell, server membership recheck; Web Push subscription stored (**real VAPID push delivery missing**) | **Simulated** — group creation, announcement/discussion mode toggle, pinned notices | **Simulated (`Pixel_8` + API)** — batch groups, pinned notices, replies, in-app notification bell & revocation recheck (**Missing:** background FCM push) | **Implemented** (in-app bell/groups; **Missing:** background APNs push) |
| **Combined Maths Tutor (`local-demo`, `$0.00`)** | **Simulated** — bilingual EN/සිං/Mixed, 7 learning actions, SVG diagrams, entitled citations, error reporting, strictly `local-demo` (`$0.00`) | **Simulated** — provider/cap config (`$0.00`), syllabus sources, OCR approval, error report queue | **Tested on hardware** (Sinhala keyboard typing & Send with keyboard open on physical Android) + **Simulated** (`Pixel_8` + API) | **Implemented** (Hermes export passed; **hardware check pending**) |
| **Profile extras (avatar, cover, charts, badges)** | **Simulated** — avatar/cover upload, marks trend chart vs batch average, Top 3 opt-in/alias (**Missing:** topic radar chart & achievement badges from original UI brief) | Student directory via enrollment & paper desks | **Simulated** — marks trend chart, marks history, Top 3 opt-in/alias (**Missing:** mobile avatar/cover upload, topic radar chart, badges) | **Implemented** (same as Android; **hardware check pending**) |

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

### Larger Functional & Pilot Gaps (with Concrete Acceptance Tests)
1. **Real outbound email delivery (SMTP / provider) replacing local `inbox` table:**
   - *Acceptance test:* Configure SMTP env vars without storing secrets in Git; run signup, verify, forgot-ID, and password reset for a real test mailbox; confirm delivery within 60 s and zero tokens logged to stdout.
2. **Background native push notifications (FCM / APNs) & Web Push VAPID delivery:**
   - *Acceptance test:* Build an Expo EAS dev client with FCM/APNs credentials; lock the phone; admin sends a pinned batch notice; device receives lock-screen notification; tapping it opens the group and still returns `403 Access revoked` if membership was revoked before tap.
3. **Mobile community post, reply & short-video reel composer:**
   - *Acceptance test:* Authenticated student creates a text/image/short-video (`<= 120 s`) post and a worked reply from `apps/mobile`, sees it in the feed, and admin can hide/remove it from `/admin` with audit history.
4. **Public HTTPS deployment & owner-configured real landing details:**
   - *Acceptance test:* Deploy behind TLS (`https://`), verify `Secure` cookie flag and strict `Origin` CSRF checks, verify non-LAN public hostname gating is intentionally updated for the pilot domain only, and replace sample landing figures/contact/WhatsApp links with verified owner data.
5. **Profile topic radar chart, badges & mobile avatar/cover upload (optional post-pilot UI items):**
   - *Acceptance test:* Student with >= 2 scored papers sees topic accuracy breakdown and earned milestones without leaking unpublished paper marks; mobile profile avatar upload persists and displays across web & mobile.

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

## 5. Shortest Remaining Path to a One-Batch Pilot

1. **Complete physical phone release checks (H1 & H2):** Confirm in-lesson YouTube playback/fullscreen and bank-slip gallery upload in Expo Go on your physical Android phone (and optionally iPhone).
2. **Wire real transactional email (SMTP):** Replace local `inbox` table delivery with real email sending for signup verification, forgot-ID, and password reset (keep secrets in host environment only).
3. **Host on HTTPS & set real owner details:** Deploy the Nitro server + managed PostgreSQL behind HTTPS (update host check for the pilot domain), replace landing-page sample details/WhatsApp invite links with real academy info, and schedule daily `npm.cmd run backup` off-host.
4. **Pilot launch with one batch (keeping AI Tutor in `local-demo` `$0.00` cap and manual bank-slip verification):** Rehearse once on the staging host with `npm.cmd run rehearse:pilot` + `npm.cmd run drill:restore` before inviting the first student cohort.
