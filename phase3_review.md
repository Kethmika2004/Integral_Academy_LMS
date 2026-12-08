# Integral Academy — Phase 3 Handover Review (`phase3/papers-marks-profiles`)

This document records the completed local Phase 3 verification on branch `phase3/papers-marks-profiles` (built on top of the preserved `phase2/accounts-enrollment` and `phase1/local-demo` branches). All screenshot links below use standard Markdown and relative paths under `docs/review/` so this file opens cleanly in any Markdown viewer outside Antigravity.

- **Local preview URL:** `http://127.0.0.1:5180`
- **HTML comparison gallery:** [docs/review/index.html](docs/review/index.html)
- **Phase 2 baseline guide:** [docs/phase2.md](docs/phase2.md)
- **Phase 3 reference guide:** [docs/phase3.md](docs/phase3.md)

---

## 1. Commands Run and Actual Results

All checks were executed locally against synthetic accounts and isolated local PostgreSQL databases on Windows PowerShell:

| Command | Actual Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | **Passed** (exit code `0`, 0 TypeScript errors) |
| `npm.cmd test` | **Passed** (5 test files, 18 tests passed in 2.60 s: `src/test/motion.test.ts` (1), `src/test/app-routing.test.tsx` (13), `src/test/accounts.test.ts` (2), `src/test/enrollment.test.ts` (1), `src/test/papers-marks.test.ts` (1)) |
| `npm.cmd run build` | **Passed** (Vite + Nitro Node server production build succeeded in 3.33 s, generating `.output/server/index.mjs`) |
| `node scripts/review.mjs` | **Passed** (exit code `0` — full Phase 2 regression in fresh Chrome contexts: signup, expired link + resend, verification + student ID, common login, recovery, logout, student role restrictions on `/admin` & `/mfa` & APIs, admin MFA, catalog + YouTube recording lesson, private bank slips, replacement, concurrent approval retries, rejection, expiry, revocation, and Sinhala + light-theme mobile persistence) |
| `node scripts/review-phase3.mjs` | **Passed** (exit code `0` — full Phase 3 handover flow in fresh Chrome contexts against `http://127.0.0.1:5180`) |

---

## 2. Verified Phase 3 Handover Scenarios

### A. Separate Course Access vs Paper Batch Access, Colombo Release Gating & Revocation
- **Separate grants confirmed:** Student B received an approved monthly course enrollment and opened the course lesson (`GET /api/lesson?id=...` → `200`), while Student A had no course lesson access (`403`). Student A was approved for the separate (unbundled) Paper Batch while Student B was rejected with a reason.
- **Paper release & copied link protection:** With the paper's `Asia/Colombo` release time in the past, Student A opened the PDF (`GET /api/paper-file/:id/paper` → `200 application/pdf`, `Cache-Control: private, no-store`). Student B — despite having active ordinary course access — received `403` when opening Student A's copied paper URL, and `/papers` displayed **Awaiting batch approval**.
- **Marking scheme early-access block & release:** With the marking scheme's `Asia/Colombo` release time scheduled 2 hours in the future, direct fetches to `GET /api/paper-file/:id/scheme` returned **`403` for both Student A and Student B**, and Student A saw the marking scheme as **Upcoming**. After advancing the scheme release past the current time (via **Release marking scheme now** / `POST /api/paper-scheme`), Student A immediately opened the scheme (`200 application/pdf`), while Student B still received `403`.
- **Revocation:** After revoking Student A's paper batch access with a reason (`POST /api/paper-access-review`), fresh download requests by Student A for **both** the paper PDF and the marking scheme PDF immediately returned **`403`**.

### B. Marks CSV Preview (Zero, Absence, Duplicate), Mark Correction & Privacy Isolation
Previewing this CSV via `POST /api/marks-csv-preview` (and in `/admin` under **CSV mark import with preview**) produced the following handling **before any database write**:

| CSV Row | Parsed Status | Parsed Score | Preview Result |
| --- | --- | --- | --- |
| `IA000001,scored,0,Zero score test` | `scored` | `0` | **Valid** (explicit numeric zero distinct from missing/absent) |
| `IA000002,absent,,Absent test` | `absent` | `null` | **Valid** (excluded from scored average and paper count) |
| `IA000001,scored,74,Duplicate row` | `scored` | `74` | **Flagged invalid & duplicate** (`Duplicate student ID in CSV`) — blocks `POST /api/marks-csv-commit` with HTTP `400` (`csv`) until resolved |

- After resolving duplicates and committing clean marks, correcting Student A's published mark (`70 -> 96` in Vitest, `74 -> 92` in Chrome E2E) required a non-empty correction reason (`400 reason` if blank), wrote `old_score`, `new_score`, `actor`, timestamp, and `reason` to `mark_history`, and immediately updated Student A's `/profile` trend chart and eligible Top 3 ranking.
- **Privacy isolation:** Student B saw only their own `Absent` and `0 / 100` rows on `/profile`, received `403` on `/api/admin-papers-data`, and never received Student A's name, Student ID, or individual marks in any API response.

### C. Leaderboard Opt-Out and Tie at Third Place
- Verified in `src/test/papers-marks.test.ts` with 4 approved opted-in members across 2 published comparable papers (`min_papers = 2`, same batch and active window `Term 1`):
  - **Tie at 3rd place:** `#1 VectorStar (93.0%)`, `#2 EulerPro (88.0%)`, **`#3 DeltaTie1 (82.0%)`**, **`#3 DeltaTie2 (82.0%)`** — both tied third-place entries appeared with `rank = 3`.
  - **Opt-out:** When `EulerPro` disabled `leaderboard_opt_in` on `/profile`, they immediately disappeared from `/api/leaderboard` and the tied pair moved cleanly to `#2`.
  - Browser E2E (`scripts/review-phase3.mjs`) also verified opting out on `/profile` removes `IntegralAce` from the Student Home `/student` Top 3 strip immediately.

---

## 3. Desktop and Phone Visual Comparison

### Core Five Screens (Lovable Design System Carried Throughout)

| Screen | Desktop (1440 × 940) | Phone (390 × 844) |
| --- | --- | --- |
| **1. Public Homepage (`/`)** | ![Public Homepage desktop](docs/review/homepage-desktop.jpg) | ![Public Homepage phone](docs/review/homepage-phone.jpg) |
| **2. Common Login (`/login`)** | ![Common Login desktop](docs/review/login-desktop.jpg) | ![Common Login phone](docs/review/login-phone.jpg) |
| **3. Create Account (`/signup`)** | ![Create Account desktop](docs/review/signup-desktop.jpg) | ![Create Account phone](docs/review/signup-phone.jpg) |
| **4. Student Home + Top 3 Strip (`/student`)** | ![Student Home with Top 3 strip desktop](docs/review/student-top3-desktop.jpg) | ![Student Home with Top 3 strip phone](docs/review/student-top3-phone.jpg) |
| **5. Admin Dashboard (`/admin`)** | ![Admin Dashboard desktop](docs/review/admin-desktop.jpg) | ![Admin Dashboard phone](docs/review/admin-phone.jpg) |

### New Phase 3 Screens

| Screen | Desktop (1440 × 940) | Phone (390 × 844) |
| --- | --- | --- |
| **6. Student Papers & Marking Schemes (`/papers`)** | ![Student Papers desktop](docs/review/papers-desktop.jpg) | ![Student Papers phone](docs/review/papers-phone.jpg) |
| **7. Student Profile, Images & Marks Trend (`/profile`)** | ![Student Profile desktop](docs/review/profile-desktop.jpg) | ![Student Profile phone](docs/review/profile-phone.jpg) |
| **8. Admin Paper Batches, PDFs, Marks & Top 3 Desk (`/admin`)** | ![Admin Phase 3 desk desktop](docs/review/admin-phase3-desktop.jpg) | ![Admin Phase 3 desk phone](docs/review/admin-phase3-phone.jpg) |

---

## 4. Still Unverified (Local Scope Boundaries)

The following items are intentionally outside local Phase 3 verification and must be checked before any public launch:

1. **Physical mobile devices & touch keyboards:** Phone layouts (`390 × 844`) were verified in desktop Chrome emulation; real Android/iOS touch keyboards (especially Sinhala IME input and mobile PDF viewer behavior) have not been tested on physical handsets.
2. **Real outbound email delivery:** Verification and recovery messages use the local PostgreSQL test inbox (`node scripts/local.mjs inbox <email>`). Real SMTP/provider deliverability, SPF/DKIM, and spam-folder checks are not configured locally.
3. **Production hosting, TLS & offsite backups:** PostgreSQL runs locally on `127.0.0.1:55432` and PDFs/images are stored in local PostgreSQL `bytea`. Production HTTPS, object-storage migration (if scaling to large PDFs), retention rules, and automated backups are deferred to deployment.
4. **YouTube Unlisted link sharing:** Approved students receive embedded YouTube recordings on `/classes`, but YouTube itself does not stop a student from copying an Unlisted link outside the LMS.
5. **Tamil UI translations:** The `ta` locale code is reserved in i18n (`reservedLocales`), while full Tamil UI strings await translation.
6. **Enabling Top 3 for real students:** Every new paper batch defaults to `leaderboard_enabled = false` so you can review the ranking rule in `/admin` before turning it on for live classes.

---

## 5. Five-Minute Walkthrough & Local PowerShell Startup

### Start Locally (Windows PowerShell)

**Terminal 1 — Start local PostgreSQL** (keep open):
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
git switch phase3/papers-marks-profiles
node scripts/local.mjs db
```

**Terminal 2 — Build and start the web server (`http://127.0.0.1:5180`):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
npm.cmd run build
$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
```

**Terminal 3 — View local synthetic owner credentials or generate a live 6-digit MFA code:**
```powershell
Get-Content "$env:USERPROFILE\.integral-academy-local\review-owner.json"
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
node -e "import('node:fs').then(async fs => { const { authenticator } = await import('./server/security.mjs'); const o = JSON.parse(fs.readFileSync(process.env.USERPROFILE + '/.integral-academy-local/review-owner.json','utf8')); console.log('MFA Code:', authenticator(o.secret, 'OWNER').generate()); })"
```

### Five-Minute Walkthrough: Publish a Paper Now & Release Its Marking Scheme Later

1. **Log in as Owner:** Open `http://127.0.0.1:5180/login`, enter Account ID `OWNER` and the owner password, enter the 6-digit MFA code on `/mfa`, and open `/admin`.
2. **Create a Paper Batch:** Scroll to **Paper batches → Create paper batch**, enter Exam year (e.g. `2026`), Class name (`Combined Maths Paper Class`), Assessment window (`Term 1`), keep **Separate grant (not bundled)**, and click **Create paper batch**.
3. **Approve a Student:** In a separate private window, log in as a verified student, open `/papers`, and click **Request batch access**. Back in `/admin` under **Paper batch approvals**, choose **Approved** and click **Save paper batch decision**.
4. **Upload the Paper PDF Now & Schedule the Marking Scheme Later:** Under **Upload papers and marking schemes (Asia/Colombo)**, select the paper batch, enter the paper title and max marks, attach the **Paper PDF** with **Paper release date and time** set to now, and attach the **Marking scheme PDF** with **Marking scheme release date and time** set to a future Colombo time. Click **Upload paper**.
   - On `/papers`, the approved student immediately sees **Open paper PDF** (`Available`), while the marking scheme shows **Upcoming** and stays blocked (`403`) on the server.
5. **Release the Marking Scheme Later:** When ready, expand **Manage marking scheme release** on that paper card in `/admin` and click **Release marking scheme now** (or set a new Colombo date/time). Refresh `/papers` as the approved student to open or download the marking scheme PDF.

### Re-run All Verification Commands Anytime
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
node node_modules/typescript/bin/tsc --noEmit
npm.cmd test
node scripts/review.mjs
node scripts/review-phase3.mjs
```
