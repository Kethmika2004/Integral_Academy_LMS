# Phase 3: Paper Batches, Private PDFs, Marks, Profiles and Top 3 Strip

Phase 3 extends Integral Academy on branch `phase3/papers-marks-profiles` while preserving the common login, server-enforced roles, Lovable visual design, mobile layouts, and Sinhala/English preferences from Phase 2.

Compare every screen side by side in [the visual gallery](review/index.html) or see [the Phase 2 baseline](phase2.md).

## Five Minute Walkthrough: Publishing a Paper and Releasing Its Marking Scheme Later

1. **Log in as Owner** at `http://127.0.0.1:5180/login` using Account ID `OWNER`, complete MFA at `/mfa`, and open `/admin`.
2. **Create a Paper Batch** under **Paper batches → Create paper batch**:
   - Enter the **Exam year** (for example `2026`), **Class name** (for example `Combined Maths Paper Class`), **Assessment window** (`Term 1`), **Minimum papers for Top 3** (`2`), and **Minimum cohort size** (`5`).
   - Leave **Optional course month bundle** as **Separate grant (not bundled)** unless you specifically want a monthly course enrollment to unlock this paper batch automatically.
   - Click **Create paper batch**.
3. **Approve Student Batch Access**:
   - Students open `/papers` and click **Request batch access** on that paper batch.
   - In `/admin` under **Paper batch approvals**, choose **Approved**, **Rejected** (with a reason), or **Revoked** (with a reason) and click **Save paper batch decision**.
4. **Upload the Paper PDF Now and Schedule the Marking Scheme for Later**:
   - Under **Upload papers and marking schemes (Asia/Colombo)**, select the paper batch, enter the **Paper title**, **Assessment window**, and **Maximum marks**.
   - Choose the **Paper PDF** and set **Paper release date and time (Asia/Colombo)** to now (or an earlier time) so approved students can open it immediately.
   - Choose the **Marking scheme PDF** and set **Marking scheme release date and time (Asia/Colombo)** to a future date and time (for example after the exam ends).
   - Click **Upload paper**. Approved students immediately see the Paper as **Available** and the Marking Scheme as **Upcoming** (blocked with `403` on the server if someone tries to open the scheme URL early). Unapproved students see **Awaiting batch approval** and receive `403` even if given a copied file URL.
5. **Release the Marking Scheme Later**:
   - When you are ready to release the marking scheme, open **Manage marking scheme release** on that paper card in `/admin`.
   - Either upload/update the scheme PDF with a new Colombo time, or click **Release marking scheme now**.
   - Approved students immediately see **Open marking scheme PDF** on `/papers` and can view or download it.

## Top 3 Ranking Rule (Shown in Admin Before Enabling)

Each paper batch starts with **Top 3 paused** (`leaderboard_enabled = false`) until you review the rule and turn it on inside **Top 3 ranking rule and batch settings**:

- Only **published papers** belonging to the **same paper batch** and **same active assessment window** are compared.
- Only **scored** marks count (`0` counts as `0%`; `absent`, `exempt`, and `ungraded` are excluded from both average and paper count).
- A student must be an **approved member** of the batch, must **opt in** on `/profile`, and must have at least the configured **minimum number of comparable scored papers**.
- Percentage average is the mean of `(score / max_marks) * 100` rounded to 1 decimal place.
- **Ties** share the same competition rank (`#1, #1, #3`), and all tied entries within the top 3 ranks display using each student's chosen **alias** (or display name if no alias was set). Student IDs and individual paper marks are never exposed.

## PowerShell Startup and Verification Commands

**Terminal 1 — Local PostgreSQL (keep open):**
~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
git switch phase3/papers-marks-profiles
node scripts/local.mjs db
~~~

**Terminal 2 — Build and start local preview server (`http://127.0.0.1:5180`):**
~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
npm.cmd run build
$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
~~~

**Terminal 3 — Run TypeScript, Vitest (Phase 2 + Phase 3), and browser E2E checks:**
~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
node node_modules/typescript/bin/tsc --noEmit
npm.cmd test
node scripts/review.mjs
node scripts/review-phase3.mjs
~~~
