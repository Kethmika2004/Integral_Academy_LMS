# Integral Academy — Phase 4 Handover Review (`phase4/community-feed`)

This document records the completed local Phase 4 community, discovery, short videos, moderation, batch group messaging, and notifications work on branch `phase4/community-feed` (created from the verified Phase 3 baseline `2fe02ab` / `8c7965a`). All screenshots below use standard Markdown and relative paths under `docs/review/` so this file opens cleanly outside Antigravity.

- **Local preview URL:** `http://127.0.0.1:5180`
- **HTML comparison gallery:** [docs/review/index.html](docs/review/index.html)
- **Phase 3 handover:** [phase3_review.md](phase3_review.md)

---

## 1. Commands Run and Actual Results

All checks ran locally against synthetic accounts and isolated PostgreSQL databases in `Integral_Academy_LMS`:

| Command | Actual Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | **Passed** (exit code `0`, 0 TypeScript errors) |
| `npm.cmd test` | **Passed** (6 test files, 21 tests passed: `motion.test.ts` (1), `app-routing.test.tsx` (15), `accounts.test.ts` (2), `enrollment.test.ts` (1), `papers-marks.test.ts` (1), `community.test.ts` (1)) |
| `npm.cmd run build` | **Passed** (Vite + Nitro Node production build succeeded, generating `.output/server/index.mjs`) |
| `node scripts/review.mjs` | **Passed** (exit code `0` — full Phase 2 regression) |
| `node scripts/review-phase3.mjs` | **Passed** (exit code `0` — full Phase 3 regression) |
| `node scripts/review-phase4.mjs` | **Passed** (exit code `0` — full Phase 4 experience with 1 teacher, 2 students in different batches, and 1 signed-out visitor) |

---

## 2. What Was Built and Verified

1. **Real Mathematics Discussion on `/student`** (`server/community.mjs`, `src/components/ia/CommunityFeed.tsx`, `src/components/ia/Tex.tsx`):
   - Teacher publishes a **Problem of the Week** (`challenge`) with topic, Sinhala/English/LaTeX question, optional diagram, hint, and separately revealable official solution.
   - Students post worked replies in Sinhala, English, or both with live equation preview (`RichTex`) and inline editing.
   - Teacher endorses specific worked solutions; if the author later edits the mathematics, the server automatically clears the endorsement (`endorsed = false`, `needs_re_review = true`), records `clear_endorse` in `moderation_audit`, and notifies the teacher for re-review.
   - Long inline and display equations scroll horizontally inside their container (`max-w-full overflow-x-auto`) with zero page overflow at `390 px` phone width.
2. **Student Feed, Audience Controls & Safe Sharing** (`src/routes/p.$postId.tsx`):
   - Supports questions, worked solutions, short tips, articles, diagrams/images, and short maths videos.
   - Shows the audience clearly before posting; students default to **Academy members** or a selected eligible batch (server rejects `audience = 'public'` from students with `403`).
   - Reactions (`Like`, `Insightful`, `Helpful`), bookmarks (`Saved` filter), reporting, WhatsApp share (`wa.me/?text=...`), Web Share API, and copy-link fallback.
   - Public challenges opened at `/p/:postId` by a signed-out visitor show ONLY the challenge and diagram — **zero private student replies, student names, or avatars**.
   - Restricted links (`/p/:postId` for batch or academy posts) enforce server access (`401` signed out, `403` wrong batch) and serve strictly neutral HTML `<head>` preview metadata.
3. **Discovery Ranking, Curated External Reels & Student Short Videos**:
   - **Latest** and **Recommended** feeds apply audience and moderation filters **before** ranking.
   - Recommendations score current batch topics, freshness, teacher endorsements, and eligible unanswered questions, cap repeated posts from one author, and show concise `why_recommended` explanations.
   - **"Trending in your batch"** activates only when at least **3 distinct students** have recently engaged on a batch post.
   - Staff curate external articles/reels with creator credit, topic, language, permitted YouTube embeds or source links, clear distinction from **Teacher verified** posts, and a fallback summary when `source_available = false`.
   - Student short videos enforce MP4/WebM magic-byte validation, ≤ 6 MB size limit, ≤ 120 s duration limit, private processing transition, poster frame, byte-range playback (`206`), native playback controls, and a **Data saver** click-to-load toggle.
4. **Moderation, Batch Groups, Messages & Notifications** (`server/messaging.mjs`, `src/routes/messages.tsx`, `src/components/ia/NotificationBell.tsx`, `src/components/ia/AdminCommunityDesk.tsx`, `public/sw.js`):
   - Staff report queue with **edit** (labeled `"Edited by staff"`), **hide** (immediately removed from feeds, shared links, and media), **restore**, **remove**, and **dismiss report** actions, mandatory reasons, and `moderation_audit` trail.
   - Admin creates batch groups in **Announcement only** or **Discussion** mode with pinned notices, unread counts, mute toggles, live updates, and a header **Notification Bell**.
   - Removing/revoking a student from a paper batch immediately denies group message history (`403`), sending (`403`), live updates, and removes group notification links from `/api/notifications`.
   - Web Push service worker (`public/sw.js`) and local subscription endpoint (`POST /api/push-subscribe`) are implemented.

---

## 3. Verified Delivery Paths vs Real-Device / External Checks

| Delivery Path | Status | Notes |
| --- | --- | --- |
| Public challenge share links (`/p/:postId`) & WhatsApp share URL generation | **Verified locally** | Tested signed-out visitor privacy, neutral metadata, and `wa.me/?text=...` encoding in Chrome E2E. |
| Restricted batch link enforcement & hidden-post removal | **Verified locally** | Confirmed `401`/`403`/`404` across visitor, wrong-batch student, and after admin hide. |
| In-app Notification Bell, unread counts, mute, & live group polling | **Verified locally** | Tested end-to-end including immediate cutoff after batch revocation. |
| Web Push subscription storage (`public/sw.js` + `POST /api/push-subscribe`) | **Verified locally (API + SW registration)** | Local subscription persistence verified; external browser push relay (VAPID keys over HTTPS) requires a deployed HTTPS origin. |
| WhatsApp app handoff & native phone push notifications | **Requires real phone / external service** | Opening the native WhatsApp mobile app, physical Android/iOS touch keyboards (Sinhala IME), and native mobile push (FCM/APNs) require real-device verification when deployed / when native mobile apps are built. |

---

## 4. Desktop and Phone Visual Comparison

| Screen | Desktop (1440 × 940) | Phone (390 × 844) |
| --- | --- | --- |
| **Student Community Feed (`/student`)** | ![Community feed desktop](docs/review/community-feed-desktop.jpg) | ![Community feed phone](docs/review/community-feed-phone.jpg) |
| **Public Challenge Visitor View (`/p/:postId`)** | ![Public challenge desktop](docs/review/public-challenge-desktop.jpg) | ![Public challenge phone](docs/review/public-challenge-phone.jpg) |
| **Batch Group Messages (`/messages`)** | ![Messages desktop](docs/review/messages-desktop.jpg) | ![Messages phone](docs/review/messages-phone.jpg) |
| **Admin Community & Moderation Desk (`/admin`)** | ![Admin community desktop](docs/review/admin-community-desktop.jpg) | ![Admin community phone](docs/review/admin-community-phone.jpg) |

### Sinhala + Light Theme Check on Narrow Phone (`390 × 844`)
![Student feed in Sinhala light theme on phone](docs/review/community-sinhala-light-phone.jpg)

---

## 5. Short Teacher Walkthrough & Local PowerShell Startup

### Start Locally (Windows PowerShell)

**Terminal 1 — Local PostgreSQL** (keep open):
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
git switch phase4/community-feed
node scripts/local.mjs db
```

**Terminal 2 — Build & start the local server (`http://127.0.0.1:5180`):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
npm.cmd run build
$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
```

### Teacher Walkthrough (3 Minutes)
1. **Publish a Public Problem of the Week:** Log in as `OWNER` → `/mfa` → `/admin` → scroll to **Publish Problem of the Week**, keep audience **Public challenge**, enter topic, question (with `$...$` / `$$...$$` LaTeX), optional diagram, hint, and official solution → click **Publish challenge**.
2. **Endorse & Review Student Worked Replies:** As a student on `/student`, open the challenge, preview equations, and post a worked reply. Back in `/admin` under **Worked solution endorsements and re-review queue**, click **Endorse solution**. If the student edits their math later, the endorsement clears automatically and appears in your **Needs re-review** banner.
3. **Share Safely:** Click **WhatsApp** or **Copy share link** on the public challenge and open `/p/<id>` in a signed-out private window — the challenge displays cleanly while student replies remain hidden.
4. **Moderate & Message Batches:** Use **Moderation report queue and post controls** in `/admin` to edit (staff-labeled), hide, or restore posts with an audit reason. Create a batch group under **Batch message groups** in **Announcement only** or **Discussion** mode, then open **/messages** to send pinned notices.

### Re-run All Verification Commands
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
node node_modules/typescript/bin/tsc --noEmit
npm.cmd test
node scripts/review.mjs
node scripts/review-phase3.mjs
node scripts/review-phase4.mjs
```
