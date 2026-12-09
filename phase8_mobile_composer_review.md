# Phase 8 Handover — Mobile Community Composer (`feature/mobile-community-composer`)

Branched from verified `origin/main` at `83fc4d7`. Preserves the approved Lovable theme, keeps deployment off, keeps the AI Tutor strictly in `local-demo` (`$0.00` cap), and reuses the existing community APIs, permissions, media validation, moderation, and endorsement rules.

---

## 1. Delivered Increments & Commits (Local on `feature/mobile-community-composer`)

1. **`f92c4d2` — Composer entry point, equation preview, visibility notice & camera/gallery photos**
   - Added `apps/mobile/src/mathPreview.ts` (`formatMathPreview`, `hasMathMarkup`, `describeAudienceVisibility`).
   - Added `apps/mobile/src/components/CommunityComposerModal.tsx` with **Question**, **Worked solution**, and **Study tip** kinds, topic picker, language selector (`English`, `සිංහල`, `Mixed`), batch/academy audience selector, live equation preview, explicit **"Who can see this post?"** visibility notice before publishing, camera/gallery attachment (`expo-image-picker` + `expo-image-manipulator`), denied-permission guidance, preview/removal, and text/attachment preservation on failed uploads.
   - Added `apps/mobile/src/components/PostMediaView.tsx` for Bearer-authenticated inline images (`no-store`, `credentials: "omit"`) and data-saver gated private videos.
   - Added `fetchPostMediaDataUri` and `apiPostWithProgress` (`XMLHttpRequest.upload.onprogress`) in `apps/mobile/src/api.ts`.
   - Wired composer button and `PostMediaView` into `apps/mobile/src/screens/FeedScreen.tsx`.

2. **`ba7432b` — Account-scoped draft recovery & duplicate-post idempotency**
   - Added optional `client_request_id` column and partial unique index `idx_community_post_author_req` on `community_post` (`server/schema.sql`, idempotent migration `v7` in `server/migrate.mjs`, idempotent lookup/insert in `server/community.mjs`).
   - Added `apps/mobile/src/drafts.ts` (strictly scoped by normalized account login) and `nativeDraftStorage` (SecureStore-backed) in `apps/mobile/src/storage.ts`.
   - Wired `accountLogin` from `apps/mobile/App.tsx` → `FeedScreen.tsx` → `CommunityComposerModal.tsx` so switching from Student A to Student B on the same device immediately resets composer state and never exposes Student A's draft.
   - Added client double-tap lock (`inFlightRef`) + persistent `clientRequestId` across retries to prevent duplicate posts.

3. **`6624258` — Worked replies, author editing, and teacher endorsement / re-review flow**
   - Added `apps/mobile/src/components/PostThreadModal.tsx`:
     - Post detail view with equation preview, inline private media, and author-only post edit (`POST /api/post-edit`).
     - Thread replies showing **Worked solution**, **✓ Endorsed by teacher**, and **Edited · Pending teacher re-review** badges.
     - Author-only reply edit (`POST /api/reply-edit`) with clear warning that editing an endorsed solution clears teacher endorsement and flags it for re-review using the existing server rule.
     - Worked reply composer (`POST /api/reply-create`) with Sinhala/English/Mixed language chips, worked-solution toggle, and live equation preview.
   - Wired thread modal, reply count action, endorsement indicator, and `Data saver: ON/OFF` toggle into `apps/mobile/src/screens/FeedScreen.tsx`.

4. **`3bab10d` — Short-video selection, preview, upload progress, and retry**
   - Installed Expo SDK 52 compatible `expo-file-system` in `apps/mobile`.
   - Added `apps/mobile/src/videoValidation.ts` mirroring server limits (`video/mp4` or `video/webm`, `1–120 s`, `<= 6 MB`).
   - Extended `CommunityComposerModal.tsx` with **Short video** (`kind: "video"`), camera record & gallery selection, pre-upload size/duration/format validation, in-app `<WebView>` HTML5 `<video>` preview + removal, live upload progress bar (`0%..100%`), and an explicit **↻ Retry upload** action preserving text, video, and `clientRequestId`.
   - Added transient retry action to `PostMediaView.tsx` while keeping feed **Data saver** enabled by default (`dataSaver = true`).

---

## 2. Verification Summary (Separated by Evidence Type)

### A. Automated Verification (Executed & Passed)
- **Root TypeScript (`node node_modules/typescript/bin/tsc --noEmit`):** Passed (0 errors).
- **Mobile TypeScript (`apps/mobile`: `node node_modules/typescript/bin/tsc --noEmit`):** Passed (0 errors).
- **Full Regression Suite (`npm.cmd test`):** **12/12 files passed, 40/40 tests passed**, including all 5 end-to-end synthetic-account tests in `src/test/mobile-composer.test.ts`:
  1. Equation formatting (`formatMathPreview`, `hasMathMarkup`) and exact batch vs. academy visibility summaries (`describeAudienceVisibility`).
  2. Student A publishes photographed batch question → same-batch Student B reads post & PNG attachment (`200 image/png`, `no-store`) → out-of-batch Student C denied on feed & media (`403 denied`).
  3. Account-scoped draft isolation (`IA-MOB-A` → `IA-MOB-B` switch sees `null`, switching back restores `IA-MOB-A`) + concurrent double-tap/retry idempotency (`client_request_id` creates exactly 1 row in `community_post`).
  4. Same-batch Student B Sinhala/English worked reply, out-of-batch reply denial (`403`), teacher endorsement via `POST /api/reply-endorse`, author post edit & non-author `403`, author reply edit clearing endorsement (`endorsement_cleared: true`, `needs_re_review: true`), and teacher `POST /api/moderate` removal hiding post and returning `403` on media.
  5. Client & server short-video validation (MP4/WebM, `1..120 s`, `<= 6 MB`), batch MP4 upload, same-batch HTTP `Range` streaming (`206 Partial Content`, `ftyp`), out-of-batch `403`, and failed-upload draft/idempotency preservation followed by clean retry.
- **Production Web Build (`npm.cmd run build`):** Passed (`.output/server/index.mjs` + client assets built cleanly).
- **Expo Multi-Platform Exports (`apps/mobile`: `expo export --platform android --platform ios --platform web`):**
  - Android Hermes `.hbc`: `2.12 MB` (719 modules) — passed.
  - iOS Hermes `.hbc`: `2.1 MB` (720 modules) — passed.
  - Web bundle: `787 kB` (387 modules) — passed.

### B. Emulator Verification
- **Not executed in this session** (no Android emulator attached via `adb devices`).

### C. Pending Physical-Device Checks (Not Yet Verified on Real Hardware)
1. **Camera & gallery photo capture:** Photograph a real handwritten maths question on Android/iOS, confirm preview & removal, verify denied-permission guidance when permission is declined, and publish to a batch.
2. **Sinhala IME & equation preview on device:** Type Sinhala + `$LaTeX$` steps in the composer and worked-reply modal with the hardware/soft keyboard open, verifying preview readability and keyboard scrolling.
3. **Physical account-switch draft isolation:** Start typing a draft as Student A, sign out without publishing, sign in as Student B on the same phone, confirm Student B sees a blank composer, then switch back to Student A to verify draft restoration.
4. **Short-video capture/gallery selection, preview & data-saver playback:** Select/record a `<= 120 s` (`<= 6 MB`) MP4 clip on device, confirm preview, progress bar, retry on airplane-mode failure, and data-saver tap-to-load playback on the feed.
