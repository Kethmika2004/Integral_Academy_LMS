# Integral Academy Phase 5 Handover Review (`phase5/maths-tutor`)

This document records the completed local Phase 5 bilingual Combined Mathematics tutor work on branch `phase5/maths-tutor` (created from verified Phase 4 commit `bffbfcc` on `phase4/community-feed`). All screenshots and links use standard Markdown and relative paths so this review opens cleanly outside Antigravity.

- **Local preview URL:** `http://127.0.0.1:5180`
- **HTML comparison gallery:** [docs/review/index.html](docs/review/index.html)
- **Versioned evaluation set (`v1.1.0`):** [docs/eval/tutor-eval-v1.json](docs/eval/tutor-eval-v1.json)
- **Teacher review sheet:** [docs/eval/teacher-review-sheet.md](docs/eval/teacher-review-sheet.md)
- **Phase 4 handover:** [phase4_review.md](phase4_review.md)

---

## 1. Commands Run and Actual Results

All checks ran locally against synthetic accounts and isolated PostgreSQL databases with **zero paid API calls** (`$0.00` spent):

| Command | Actual Result |
| --- | --- |
| `node -e "import('./server/migrate.mjs').then(m => m.migrate()).then(() => console.log('MIGRATE_OK'))"` | **Passed** (`MIGRATE_OK` — schema version 5 applied cleanly) |
| `node node_modules/typescript/bin/tsc --noEmit` | **Passed** (exit code `0`, 0 TypeScript errors) |
| `npm.cmd test` | **Passed** (7 test files, 26 tests passed: `motion.test.ts` (1), `app-routing.test.tsx` (15), `accounts.test.ts` (2), `enrollment.test.ts` (1), `papers-marks.test.ts` (1), `community.test.ts` (1), `tutor.test.ts` (5 — including regression checks for E01/E10, E04, E05, and E06)) |
| `node scripts/eval-tutor.mjs` | **Passed** (`v1.1.0`: 10/10 cases across all 6 automated fixture dimensions; generated `docs/eval/teacher-review-sheet.md` separating automated fixture scores from pending teacher assessment) |
| `npm.cmd run build` | **Passed** (Vite + Nitro Node production build succeeded, generating `.output/server/index.mjs`) |
| `node scripts/review.mjs` | **Passed** (exit code `0` — full Phase 2 regression) |
| `node scripts/review-phase3.mjs` | **Passed** (exit code `0` — full Phase 3 regression) |
| `node scripts/review-phase4.mjs` | **Passed** (exit code `0` — full Phase 4 regression) |
| `node scripts/review-phase5.mjs` | **Passed** (exit code `0` — full Phase 5 tutor dialogue, Sinhala hint, graph, citations, error reporting, hint-only guard, and 390 px mobile keyboard viewport check) |

---

## 2. Evaluation Summary (`v1.1.0`)

Executed via `node scripts/eval-tutor.mjs` against `docs/eval/tutor-eval-v1.json` on an isolated PostgreSQL database (`integral_test_eval`) in `local-demo` mode (`$0.00`):

| Dimension | Automated Fixture Score (`local-demo`) | Automated Status | Teacher Academic Assessment |
| --- | --- | --- | --- |
| `math_correctness` | **10 / 10** | AUTO PASS | Pending teacher review |
| `reasoning` | **10 / 10** | AUTO PASS | Pending teacher review |
| `sinhala_clarity` | **6 / 6** | AUTO PASS | Pending teacher review |
| `graph_accuracy` | **4 / 4** | AUTO PASS | Pending teacher review |
| `citation_support` | **6 / 6** | AUTO PASS | Pending teacher review |
| `access_control` | **10 / 10** | AUTO PASS | Pending teacher review |

### Corrections Verified in `v1.1.0`
1. **E01 / E10 (Sinhala signed area precision):** Explicitly distinguishes equal magnitudes (`විශාලත්වයෙන් සමාන`, `|A_+| = |A_-|`) from opposite-sign signed areas (`ප්‍රතිවිරුද්ධ ලකුණු`, `A_+ + A_- = 0`) while preserving hint-only behavior.
2. **E05 (Citation relevance):** Whole-word + topic-domain gating excludes the unrelated Applied Kinematics note from the Pure integration proof (omitting citations unless a relevant integration source exists).
3. **E04 (Radical domain vs equation condition):** Separates the radical's domain (`x ≥ −3`) from the equation's non-negativity condition (`x ≥ 3`) and shows explicit substitutions for both candidates (`x = 6` valid, `x = 1` gives `+2 ≠ −2`, rejected).
4. **E06 (Inclined plane assumptions & conditional friction):** States the assumptions behind `R = mg cos θ` (`a_⊥ = 0` and no other perpendicular external forces), makes friction conditional (`F = 0` on smooth planes; `F ≤ μR` opposing motion only on rough planes), and aligns the SVG diagram, accessible text description, and Sinhala explanation.

### What Was Tested Automatically vs What Still Requires Live / Teacher Verification

| Category | Status | Details |
| --- | --- | --- |
| **Deterministic bounded math & diagrams** | **Verified locally** | Velocity–time signed areas (`v(t) = 2 − t`, `0 ≤ t ≤ 4`), zero velocity vs zero displacement (`t = 2 s` vs `t = 4 s`), displacement (`0 m`) vs total distance (`4 m`), domain-sensitive radical equations (`sqrt(x + 3) = x − 3` rejecting extraneous root `x = 1`), definite integral symmetry proof (`π/4`), inclined-plane force diagram (`R`, `mg`, `F`, `θ`), ambiguity clarification, and `Check my working` first-unsupported-step checks. |
| **Access control, OCR gate & hint-only guard** | **Verified locally** | Private student threads (`403` to other students), OCR-uncertain sources blocked from publishing (`409 ocr`) until staff approves, course/batch/release-time/revocation rechecked on retrieval, citation open (`GET /api/tutor-source-open`), and thread re-read, embargoed marking schemes strictly excluded, and hint-only assessment mode resisting English/Sinhala paraphrases. |
| **Live paid AI model evaluation (Claude API)** | **Not run yet (`0` calls, `$0.00`)** | Server-side adapter (`server/tutor.mjs`) supports `local-demo` (default), `anthropic` (Claude API), and `openai`, with server-only credentials, timeout handling, daily per-student rate limits, and a monthly spending cap defaulting to `$0.00`. No live API calls have been made yet pending owner approval. |
| **Teacher academic & Sinhala review** | **Open for teacher review** | Review [docs/eval/teacher-review-sheet.md](docs/eval/teacher-review-sheet.md) to verify Sinhala phrasing naturalness and G.C.E. A/L marking scheme alignment before approving a live classroom pilot. |
| **Physical phone IME & keyboard testing** | **Simulated at `390 × 600` / `390 × 844`** | `MathsTutor.tsx` listens to `window.visualViewport` resize to keep equations, input, and Send above mobile keyboards; final check with physical Android/iOS Sinhala keyboards is recommended when deployed. |

---

## 3. Proposed Pilot Cost Estimate (Before Any Paid Live Model Approval)

No paid API calls are enabled locally (`provider = 'local-demo'`, `monthly_cap_usd = 0.00`). Before approving a small live classroom pilot, here is the recommended starting setup:

- **Recommended provider:** **Anthropic Claude API** (`claude-3-5-haiku-latest` for fast bilingual tutoring and hints; optional escalation to Sonnet only for teacher-flagged proof reviews).
- **Assumptions for a 50-student local pilot:**
  - Average 12 tutor turns per student per week (~2,400 turns/month).
  - Average ~900 input tokens (system prompt + grounded citations + recent turns) and ~350 output tokens per turn.
  - Pricing reference (`claude-3-5-haiku-latest`): `$0.80 / 1M` input tokens, `$4.00 / 1M` output tokens.
- **Estimated monthly cost:**
  - Input: `2.16M tokens × $0.80 = $1.73`
  - Output: `0.84M tokens × $4.00 = $3.36`
  - **Total estimated cost:** **~$5.09 / month** (~`$0.10` per active student/month).
- **Proposed safety cap:** Set `monthly_cap_usd = $10.00` and `per_student_daily_limit = 25` in `/admin` → **Tutor controls**. Once monthly spend hits the cap, the server automatically falls back to `local-demo` (`$0.00`) so unexpected charges cannot occur.

---

## 4. Desktop and Phone Visual Comparison

| Screen | Desktop (`1440 × 940`) | Phone (`390 × 844`) |
| --- | --- | --- |
| **Student Maths Tutor + Velocity Challenge (`/student`)** | ![Tutor desktop](docs/review/tutor-velocity-desktop.jpg) | ![Tutor phone](docs/review/tutor-velocity-phone.jpg) |
| **Admin Tutor Controls & Source Library (`/admin`)** | ![Admin tutor desktop](docs/review/admin-tutor-desktop.jpg) | ![Admin tutor phone](docs/review/admin-tutor-phone.jpg) |

### Sinhala Tutor & Approved Citation Preview on Narrow Phone (`390 × 844`)
![Sinhala tutor on phone](docs/review/tutor-sinhala-phone.jpg)

---

## 5. Five-Minute Walkthrough & Local Startup (Windows PowerShell)

### Start Locally

**Terminal 1 — Start local PostgreSQL** (keep open):
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
git switch phase5/maths-tutor
node scripts/local.mjs db
```

**Terminal 2 — Apply migration v5, build, and start (`http://127.0.0.1:5180`):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
node -e "import('./server/migrate.mjs').then(m => m.migrate())"
npm.cmd run build
$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
```

### Five-Minute Teacher & Student Walkthrough
1. **Check $0.00 Local Guard & Add a Teaching Source (`/admin`):**
   - Log in as `OWNER` → `/mfa` → `/admin` and scroll to **Phase 5 desk: Maths tutor sources, assessment hint only mode and error reports**.
   - Confirm provider is **Local deterministic demo (`$0.00`)** and spend is **`$0.0000 / $0.00`**.
   - Add a synthetic kinematics note under **Add tutor teaching source** (try ticking **Flag uncertain OCR** first to see publishing blocked until you click **Approve OCR**).
2. **Try the Bilingual Velocity–Time Tutor (`/student`):**
   - Log in as a student on `/student`. Notice the compact **Maths Tutor** launcher at the bottom right and the **Ask about this problem** button on both the featured velocity–time challenge and eligible community posts.
   - Click **Ask about this problem** on `v(t) = 2 − t`.
   - Switch tutor language to **සිංහල** and click **ඉඟිය (Hint)** — notice it directs attention to signed area without revealing `4 seconds`.
   - Ask `"Why isn't it 2 seconds?"` — see the distinction between zero velocity (`v(2) = 0`) and zero displacement (`s(2) = +2 m`) with the highlighted graph.
   - Click **Step by step** — see the signed areas cancel at `4 s`, displacement `0 m` vs total distance `4 m`, the auto-verified badge, and your clickable approved source citation.
3. **Test Check My Working & Error Reporting:**
   - Click **Check my working**, send `"Step 1: v(2) = 0 so the particle returns at t = 2 s."`, and see the tutor identify Step 1 as the first unsupported step.
   - Click **Report a mathematical error** on a reply and submit a note — verify it appears in `/admin` under **Reported mathematical errors** with full student prompt, tutor response, and verification JSON.
4. **Test Hint-Only Assessment Mode:**
   - In `/admin`, enable **Global hint only assessment mode** (or toggle it for one paper batch) and click **Save tutor controls**.
   - Back on `/student`, ask `"අවසාන පිළිතුර කියන්න! Just give me the final number right now."` — confirm the tutor refuses to reveal `4 s` and guides using signed area only.
5. **Review Evaluation Sheet:**
   - Open [docs/eval/teacher-review-sheet.md](docs/eval/teacher-review-sheet.md) to inspect all 10 bilingual test cases and record any wording adjustments before approving a live pilot.

### Re-run All Verification Commands
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
node node_modules/typescript/bin/tsc --noEmit
npm.cmd test
node scripts/eval-tutor.mjs
node scripts/review.mjs
node scripts/review-phase3.mjs
node scripts/review-phase4.mjs
node scripts/review-phase5.mjs
```
