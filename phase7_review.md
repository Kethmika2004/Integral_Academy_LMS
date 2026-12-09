# Integral Academy Phase 7 Handover Review (`phase7/lesson-playback-onboarding`)

Built from verified `main` commit `721956d` on feature branch `phase7/lesson-playback-onboarding`. Preserves the existing Lovable design, keeps the AI spending cap at **`$0.00`** (`local-demo`), keeps native in-app purchases disabled, and keeps deployment strictly local.

---

## 1. In-Lesson YouTube Recording Playback (Web, Admin Preview & Expo Mobile)

### Backend & Shared Validation
- **`server/enrollment.mjs`:**
  - Extended `parseYouTubeId()` to validate and normalize common YouTube links (`youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/live/...`, `youtube.com/embed/...`, `youtube.com/shorts/...`, `m.youtube.com`, `youtube-nocookie.com`) and reject non-YouTube or malformed URLs (`400 video`).
  - Added `youtubeEmbedUrl(videoId)` constructing YouTube's standard supported embedded player URL strictly from the validated 11-character video ID (`https://www.youtube.com/embed/<VIDEO_ID>?rel=0&playsinline=1&enablejsapi=1`).
  - `GET /api/lesson?id=...` enforces active student `access_grant` (not revoked, within `[starts, ends]` in `Asia/Colombo`) before returning `{ id, month, month_name, title, body, video_url, video_id, embed_url }`; unentitled students receive **`403 denied`** with no recording details.
  - Extended `GET /api/admin-data` to include existing `lessons`, and added admin-only `POST /api/lesson-save` so existing lesson titles, notes, and YouTube recording URLs can be edited and saved safely.
- **Shared client helpers:** `src/lib/youtube.ts` (web) and `apps/mobile/src/youtube.ts` (mobile).

### Web Lesson Player & Admin Lesson Editor
- **`src/components/ia/YouTubeLessonPlayer.tsx`:**
  - Uses YouTube's official IFrame Player API (`YT.Player` mounted inside an imperative container `<div>` with `key={videoId}` so React never hits `removeChild` conflicts when switching videos or displaying errors).
  - Keeps standard YouTube controls, attribution, inline playback, Play/Pause, Fullscreen, and **Close player** controls.
  - Handles unavailable / private (`100`) and embedding-disabled (`101`, `150`) videos with clear bilingual English/Sinhala messages inside the lesson — and explicit YouTube Studio remediation instructions in admin preview mode.
- **`src/components/ia/Learning.tsx`:**
  - Primary **"Watch recording"** action opens the embedded player **inside** the lesson article while keeping lesson title, notes, **Hide recording**, and **Back to lessons** navigation accessible. Never opens YouTube externally as the default playback flow.
- **`src/routes/admin.tsx`:**
  - Both **Create lesson** and **Edit existing lesson & recording** support pasting a YouTube URL, live Video ID validation, inline **"Preview recording"** playback/error inspection, and saving.

### Expo Mobile In-Lesson Player
- **`apps/mobile/src/components/YouTubeLessonPlayer.tsx` & `apps/mobile/src/screens/ClassesScreen.tsx`:**
  - Replaced external `Linking.openURL(lesson.video_url)` with **"Watch recording"** opening an in-app embedded YouTube IFrame Player (`WebView` with `baseUrl: "https://www.youtube.com"`, `allowsFullscreenVideo`, `allowsInlineMediaPlayback`, Play/Pause bridge, **Hide player**, and `onError` bilingual unavailability messaging).
  - Keeps lesson title, notes, and **← Lessons** navigation accessible inside the lesson modal.

---

## 2. Complete Mobile Onboarding & Bank-Slip Enrollment

- **`server/api.mjs`:** Added `"verify"` and `"reset"` to the unauthenticated `isNativeMobile` allowlist so mobile email verification and password reset work cleanly alongside `signup`, `resend`, `forgot-id`, `forgot-password`, and `login` (while keeping browser CSRF protection intact).
- **`apps/mobile/src/screens/LoginScreen.tsx` & `apps/mobile/App.tsx`:**
  - Added prominent **Create account**, **Verify email**, **Forgot account ID**, and **Reset password** actions directly on the common mobile login screen, plus deep-link handling for `/verify#<token>` and `/reset#<token>`.
  - Supports pasting either full local inbox links or raw tokens, displays the newly issued **Student ID** (`IA0000XX`) with a 1-tap **"Sign in with IA..."** pre-fill button, and exposes **Resend verification link**.
- **`apps/mobile/src/screens/ClassesScreen.tsx` & `apps/mobile/src/i18n.ts`:**
  - Connected course month selection, bank-slip photo selection via SDK 52 `expo-image-picker` + `expo-image-manipulator` (automatically resizing and converting picked images to private PNGs matching server `slipBytes` rules), `POST /api/enroll`, `POST /api/replace` (when teacher requests a clearer slip), live review status/notes/timestamps, and approved lesson access.

---

## 3. Verification Breakdown (Automated vs. Observed Live Playback)

### A. Automated Verification (Vitest, TypeScript, Builds & Bundle Exports)

| Check | Actual Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` (root) | **Passed** (exit code `0`, 0 errors) |
| `apps/mobile`: `node node_modules/typescript/bin/tsc --noEmit` | **Passed** (exit code `0`, 0 errors) |
| `npm.cmd test` (Vitest) | **Passed** (9 test files, **31/31 tests passed**, including `src/test/phase7-playback-onboarding.test.ts` covering YouTube URL parsing/validation, admin `new-lesson` + `lesson-save`, full mobile `signup` → `resend` → `verify` → `forgot-id` → `forgot-password` → `reset` → `login` → `enroll` → `replace` → admin `approved` → `GET /api/lesson`, and unentitled Student B `403 denied` with no recording fields) |
| `npm.cmd run build` (root web/server) | **Passed** (`.output/server/index.mjs` built cleanly) |
| `apps/mobile`: `expo export --platform android --platform ios --platform web --output-dir dist` | **Passed** (`android`: 708 modules / 2.01 MB Hermes; `ios`: 709 modules / 2.00 MB Hermes; `web`: 378 modules / 724 kB) |
| Live Metro LAN bundle check (`http://192.168.32.31:8081`) | **Passed** (`hostUri: 192.168.32.31:8081`, Android dev bundle returned `HTTP 200`) |

### B. Observed Live Playback & Browser E2E (Real Chrome on Windows)

Ran a live headless Chrome E2E verification against the production server (`http://127.0.0.1:5180`) using actual YouTube video `M7lc1UVf-VE` and unavailable video `00000000000`:

1. **Admin lesson preview & error handling:**
   - Previewing unavailable video `00000000000` triggered YouTube IFrame API error handling (`data-player-state="error"`) with YouTube Studio guidance.
   - Switching the URL to `https://www.youtube.com/live/M7lc1UVf-VE?si=test` cleanly remounted the player (`data-player-state="ready"`) and saved lesson `#24`.
2. **Full synthetic student onboarding & approval:**
   - New synthetic Student A signed up via `/signup`, verified email via `/verify#<token>` receiving Student ID `IA000063`, logged in, uploaded a synthetic PNG slip on `/enrollments` (`Pending`), and was approved by Admin on `/admin`.
3. **Actual in-lesson YouTube playback observed (not just an iframe):**
   - On `/classes`, clicking **"Watch recording"** opened the embedded player inside the lesson with **zero external YouTube popups**.
   - Clicking **Play** transitioned YouTube's IFrame Player API to **`data-player-state="playing"`**.
   - After playing for ~2.5s and clicking **Pause**, the player transitioned to **`data-player-state="paused"`** with **`currentTime = 2.93s`** (confirming real playback progression and pause).
   - Lesson notes, **Close player**, and **Back to lessons** navigation remained accessible throughout.
4. **Access control check:**
   - Second unentitled synthetic Student B (`IA000064`) received **`403 denied`** on `GET /api/lesson?id=24` with `video_id` and `embed_url` absent.

### C. Pending Physical-Device Checks (Not Yet Observed on Physical Hardware)

1. **Physical Android / iPhone live YouTube playback in Expo Go (`exp://192.168.32.31:8081`):** Open **Classes** as `IA-TEST-A`, tap **▶ Watch recording** on `Velocity-Time Graphs & Signed Area`, and confirm in-lesson video playback, pause, fullscreen, and returning to lesson notes on your physical phone (without launching external YouTube).
2. **Physical phone mobile onboarding & bank-slip photo upload:** From the mobile login screen, tap **Create account**, verify via local inbox token (`node scripts/local.mjs inbox <email>`), sign in with the issued Student ID, pick a real gallery photo via **Choose bank slip photo**, submit enrollment, approve in `/admin`, and open the unlocked lesson.
