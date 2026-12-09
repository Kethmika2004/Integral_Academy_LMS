# Integral Academy Phase 6 Handover Review (`phase6/mobile-companion`)

This document records the completed Phase 5 mathematical/citation corrections (`4fe9003` on `phase5/maths-tutor`) and the Phase 6 Expo / React Native Android & iOS companion app built on branch `phase6/mobile-companion` against the existing Integral Academy backend.

- **Mobile app directory:** [apps/mobile/](apps/mobile/)
- **Corrected Phase 5 handover:** [phase5_review.md](phase5_review.md)
- **Regenerated teacher review sheet (`v1.1.0`):** [docs/eval/teacher-review-sheet.md](docs/eval/teacher-review-sheet.md)
- **AI spending cap & native purchases:** AI cap remains **`$0.00`** (`local-demo` only); native in-app purchases remain **disabled** pending owner approval.

---

## 1. Phase 5 Corrections Completed Before Branching (`4fe9003`)

All four requested issues were corrected in `server/tutor.mjs`, `server/math-verifier.mjs`, `src/components/ia/TutorDiagram.tsx`, `docs/eval/tutor-eval-v1.json` (`v1.1.0`), `scripts/eval-tutor.mjs`, and covered by dedicated regression tests in `src/test/tutor.test.ts`:

1. **E01 / E10 (Sinhala signed area precision):** Explicitly distinguishes **equal magnitudes** (`විශාලත්වයෙන් සමාන`, `|A_+| = |A_-|`) from **opposite-sign signed areas** (`ප්‍රතිවිරුද්ධ ලකුණු`, `A_+ + A_- = 0`), while preserving strict hint-only behavior (never leaking `t = 4 s`).
2. **E05 (Citation relevance):** Upgraded `retrieveEntitledSources()` to whole-word + topic-domain matching so the unrelated Applied Kinematics note is strictly **excluded** from the Pure integration proof (omitting citations unless a relevant integration source exists).
3. **E04 (Radical domain vs necessary equation condition):** Explicitly separates the radical domain (`x ≥ −3`) from the equation's non-negativity condition (`x ≥ 3`) and shows explicit substitutions for **both** candidates (`x = 6`: `√9 = 3 = 3` valid; `x = 1`: `√4 = 2 ≠ −2`, extraneous and rejected).
4. **E06 (Inclined plane assumptions & conditional friction):** States the exact assumptions behind `R = mg cos θ` (`a_⊥ = 0` and no other external force with a perpendicular component), makes friction conditional (`F = 0` on smooth planes; `F ≤ μR` opposing motion only on rough planes, drawn dashed as `F (rough only)`), and keeps diagram, accessible text equivalent, and Sinhala explanation consistent.
5. **Teacher review sheet separation:** [docs/eval/teacher-review-sheet.md](docs/eval/teacher-review-sheet.md) now separates **Automated Fixture Scores (`local-demo`, `$0.00`)** from **Teacher Academic Assessment (`Pending teacher review`)**.

---

## 2. Phase 6 Mobile Companion App Summary (`apps/mobile/`)

### Backend Reuse & Security Controls
- **Shared server-side authorization (`server/accounts.mjs`, `server/api.mjs`):** Added mobile Bearer session authentication (`Authorization: Bearer <64-hex-token>` with `x-ia-client: mobile`) backed by the exact same PostgreSQL `session` table, expiry rules, MFA flow, and server-side role/enrollment/batch checks used on web. Browser cookie CSRF checks (`Origin === url.origin`) remain strictly enforced.
- **Private LAN-only development access:** `isPrivateLanHost()` permits only loopback (`127.0.0.1`, `localhost`, `::1`) and private RFC-1918 LAN IPv4 addresses (`10.x.x.x` including Android emulator `10.0.2.2`, `192.168.x.x`, `172.16–31.x.x`), rejecting public hosts (`403`).
- **No credentials or private files in ordinary app caches:**
  - Session tokens are stored in hardware-backed **`expo-secure-store`** (Android Keystore / iOS Keychain, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`) and deleted on logout (while also revoking the session row in PostgreSQL).
  - Private papers & marking schemes are served with `Cache-Control: private, no-store, max-age=0`, `Pragma: no-cache`, `Expires: 0`, fetched in memory with `cache: "no-store"`, displayed in an incognito `<WebView cacheEnabled={false} incognito={true} />`, and cleared from memory immediately on close or logout (never saved to `FileSystem.cacheDirectory` or Downloads).

### Mobile Screens Implemented
1. **Single `"Log in"` Screen** (`src/screens/LoginScreen.tsx`): Lovable navy/light theme, EN/සිං toggle, Student/Staff Account ID + Password, optional 6-digit MFA, configurable private LAN server address (auto-detects Expo Go Wi-Fi host IP or Android Emulator `10.0.2.2:5180`).
2. **My Classes** (`src/screens/ClassesScreen.tsx`): Lists approved lessons (`GET /api/student-data`), opens full lesson notes (`GET /api/lesson?id=...`) with YouTube recording handoff, and displays course catalog (native in-app purchases disabled).
3. **Papers & Deep-Link Enforcement** (`src/screens/PapersScreen.tsx`): Lists paper batches, requests batch access, opens released papers/marking schemes in the non-cached private reader, copies deep links (`integralacademy://papers/<id>`), and verifies server-side access when any deep link is opened (`403 denied` for an unauthorized second student).
4. **Feed + Top 3 Strip** (`src/screens/FeedScreen.tsx`): Compact Top 3 strip (`GET /api/leaderboard`), featured Velocity–Time challenge (`v(t) = 2 − t`) with interactive SVG graph and `"Ask about this problem"`, Latest/Recommended community feed, reactions, bookmarks, and WhatsApp share handoff (`https://wa.me/?text=...`).
5. **Group Announcements & Notification Bell** (`src/screens/MessagesScreen.tsx`): Unread Notification Bell badge, notification inbox where tapping any group notification **rechecks server-side group membership** (`GET /api/group-messages?group_id=...`, showing `Access revoked` immediately if removed), batch groups, pinned notices, and discussion replies.
6. **Profile & Marks** (`src/screens/ProfileScreen.tsx`): Student profile, SVG marks trend chart vs batch average, marks history, leaderboard opt-in/alias settings, language/theme switches, and **Log out & clear secure session**.
7. **Local-Demo Maths Tutor** (`src/components/TutorModal.tsx`): Bilingual EN/සිං/Mixed tutor (`$0.00` `local-demo` mode), `KeyboardAvoidingView`, all 7 learning actions, SVG velocity–time & inclined-plane diagrams (`src/components/MathSvg.tsx`), clickable authorized citations (`GET /api/tutor-source-open`), and `"Report a mathematical error"`.

---

## 3. Commands Run and Actual Results

| Command | Actual Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` (root web/server) | **Passed** (exit code `0`, 0 errors) |
| `npm.cmd test` (root Vitest) | **Passed** (8 test files, **29/29 tests passed**, including `src/test/tutor.test.ts` (5) and `src/test/mobile-api.test.ts` (3, including mobile Bearer-only no-`Set-Cookie`, stale Android cookie purge, and browser CSRF regression checks)) |
| `node scripts/eval-tutor.mjs` | **Passed** (`v1.1.0`: `math_correctness` 10/10, `reasoning` 10/10, `sinhala_clarity` 6/6, `graph_accuracy` 4/4, `citation_support` 6/6, `access_control` 10/10; `$0.00`) |
| `npm.cmd run build` (root web/server) | **Passed** (`.output/server/index.mjs` built cleanly) |
| `node scripts/review-phase5.mjs` | **Passed** (web Phase 5 E2E verified against LAN-enabled backend) |
| `node scripts/verify-mobile-e2e.mjs` | **Passed** (live HTTP test: Bearer login, session restore, My Classes, approved lesson, released paper `no-store`, Student B copied link `403`, notification group revocation `403`, local-demo `$0` tutor, logout `401`) |
| `apps/mobile`: `node node_modules\typescript\bin\tsc --noEmit` | **Passed** (exit code `0`, 0 errors) |
| `apps/mobile`: `node node_modules\expo\bin\cli export --platform android --platform ios --platform web --output-dir dist` | **Passed** (`android`: 688 modules / 1.93 MB Hermes; `ios`: 683 modules / 1.92 MB Hermes; `web`: 346 modules / 657 kB) |

---

## 4. Platform Verification Breakdown

| Target | Verification Status | Exact Findings |
| --- | --- | --- |
| **Android emulator (`Pixel_8` AVD · Expo Go)** | **Verified live end to end** | Booted `Pixel_8` (`emulator-5554`), installed Expo Go (`exp://192.168.32.31:8081`), and verified live: Light/Dark theme toggle, Student A (`IA-TEST-A`) login, Top 3 strip & Feed, My Classes + approved lesson (`Velocity-Time Graphs & Signed Area`), session restoration across Metro reload (`expo-secure-store`), **actual 2-page PDF rendering** (Page 1 & Page 2 via PDF.js inside the incognito no-cache WebView after fixing Android WebView's blank `data:application/pdf` iframe), Android top SafeArea inset fix (`react-native-safe-area-context`), Profile marks chart (`88/100`), clean Logout wiping SecureStore, account switch to Student B (`IA-TEST-B`), and Student B opening Student A's copied deep link (`exp://192.168.32.31:8081/--/papers/9`) resulting in **`Access denied. You do not have permission for this resource.` (`403`)**. |
| **Android physical device (`YK_Pot` Wi-Fi · Expo Go)** | **Verified live over Wi-Fi (`192.168.32.31`)** | Verified live against `http://192.168.32.31:5180` and `exp://192.168.32.31:8081` after fixing a physical-Android OkHttp cookie-jar bug where `POST /api/login` / `POST /api/logout` returned `403 denied` if a stale `ia_session` cookie was present. Mobile Bearer endpoints now never emit `Set-Cookie: ia_session=<token>`, ignore browser cookies for mobile auth, purge stale `ia_session` cookies (`Max-Age=0`), send `credentials: "omit"` on mobile `fetch`, and reset deep-link/tab state on logout and base-URL launch (with **Back to Feed** and **Account / Log out** actions on the Papers denial alert). Physical Android retest passed: Student B (`IA-TEST-B`) remains denied (`403`) on Paper #9 (`exp://192.168.32.31:8081/--/papers/9`), navigating back from that denial allows clean logout and **Student B → Student A (`IA-TEST-A`)** account switching, Student A logs in normally to the Feed and opens Paper #9, and the **Sinhala keyboard test** passed (typing a Sinhala question and tapping Send with the keyboard open). Mobile signup remains pending. |
| **iOS simulator** | **Unavailable on Windows (requires macOS + Xcode)** | Cannot run iOS Simulator on Windows 11. iOS Hermes production bundle (`683 modules`, `1.92 MB`) compiled cleanly via `expo export --platform ios` and `NSAllowsLocalNetworking` is enabled in `apps/mobile/app.json`. |
| **Physical iPhone** | **Ready for phone test via Expo Go** | iOS Hermes bundle compiled cleanly. Test directly on a physical iPhone from Windows without a Mac using **Expo Go** over the same Wi-Fi (`exp://192.168.32.31:8081`). |

### Expo Go vs Development Build Check Matrix

| Check | Verified in Expo Go? | Requires Development / Standalone Build? |
| --- | --- | --- |
| Single `"Log in"` + `expo-secure-store` session restore & logout | **Yes (verified live on `Pixel_8` & physical Android, including Student B → Student A switch)** | No |
| My Classes + approved lesson + YouTube link | **Yes (verified live on `Pixel_8`)** | No |
| Released 2-page PDF rendering (no-cache incognito viewer) | **Yes (verified live on `Pixel_8` & physical Android for Paper #9)** | No |
| Restricted-paper deep link (`exp://<lan-ip>:8081/--/papers/9`) -> `403` for Student B | **Yes (verified live on `Pixel_8` & physical Android, plus back-navigation & account switch)** | Custom scheme `integralacademy://papers/9` (outside Expo Go) requires a **development/standalone build** |
| Feed + Top 3 strip + Profile marks chart + Local-demo `$0.00` Tutor | **Yes (verified live on `Pixel_8`; Feed & Sinhala keyboard Tutor Send verified on physical Android)** | No |
| Background native push notifications (FCM / APNs) | No (in-app Notification Bell & revocation recheck work in Expo Go) | **Yes — requires EAS development build + FCM/APNs credentials** |
| 16 KB page-size native library alignment (Android 15/16 Play Store) | Expo Go 52 displays Android 16 compatibility notice | **Yes — resolved when compiling release/dev binary with Expo SDK / RN 16 KB aligned NDK** |

### Live `Pixel_8` Emulator Verification Captures (`docs/review/mobile/`)

| Step | Screenshot |
| --- | --- |
| Login (Dark & Light) | ![Login dark](docs/review/mobile/emu-1-login.png) ![Login light](docs/review/mobile/emu-light.png) |
| Student A Feed & Top 3 | ![Feed](docs/review/mobile/emu-2-feed.png) |
| My Classes & Approved Lesson | ![Classes](docs/review/mobile/emu-3-classes.png) ![Lesson](docs/review/mobile/emu-4-lesson.png) |
| Student A Papers & 2-Page PDF (Page 1 & Page 2) | ![Papers](docs/review/mobile/emu-5-papers.png) ![PDF Page 1](docs/review/mobile/emu-6-pdf-page1.png) ![PDF Page 2](docs/review/mobile/emu-7-pdf-page2.png) |
| Profile Marks (`88/100`), Logout & Student B Restricted Link `403` | ![Profile](docs/review/mobile/emu-8-profile.png) ![Logged out](docs/review/mobile/emu-9-logged-out.png) ![Student B denied](docs/review/mobile/emu-11-studentb-denied.png) |

---

## 5. Remaining Hardware-Dependent Checks

These checks require a physical Android phone and/or iPhone (and external push credentials when you decide to deploy):

1. **Sinhala IME keyboard behavior:** **Verified on physical Android** for typing a Sinhala question and tapping **Send** with the keyboard open (`TutorModal`); iOS Sinhala keyboard check and mobile signup remain pending.
2. **WhatsApp mobile app handoff:** Tapping **WhatsApp** on a public/feed post on a real phone to confirm `https://wa.me/?text=...` opens the installed WhatsApp app with the prefilled challenge link.
3. **Native push notification delivery (FCM / APNs):** In-app Notification Bell polling and server-side membership recheck on notification open are verified locally; delivering background lock-screen push notifications via Firebase Cloud Messaging (Android) and Apple Push Notification service (iOS) requires an Expo EAS development build + FCM/APNs credentials when preparing for a live pilot.
4. **Native Android/iOS PDF rendering inside incognito WebView:** On iOS Safari/WKWebView, embedded `data:application/pdf;base64,...` renders natively; on some Android WebView builds, verify whether your device's Chrome WebView displays inline base64 PDFs cleanly or if you want an in-app PDF.js canvas fallback for older Android devices.

---

## 6. Exact Windows PowerShell Commands & Simplest Way to Try on Your Phone

The **simplest way** to run the companion app on your Android phone or iPhone (no Xcode or Android Studio build needed, and **without exposing your local server to the public internet**) is **Expo Go over your home Wi-Fi**:

### One-Time Setup on Your Phone
1. Install **Expo Go** from the Google Play Store (Android) or App Store (iPhone).
2. Connect your phone and your Windows PC to the **same private Wi-Fi network**.

### One-Time Windows Firewall Rule (Private Wi-Fi Subnet Only — Never Public)
During local verification we observed Windows Firewall blocks inbound connections to port `5180` over Wi-Fi until allowed on your private subnet. Run once in an **Administrator PowerShell**:
```powershell
New-NetFirewallRule -DisplayName "Integral Academy Local Dev 5180" -Direction Inbound -Protocol TCP -LocalPort 5180 -RemoteAddress LocalSubnet -Profile Private -Action Allow
```

### Start Everything in 3 PowerShell Terminals

**Terminal 1 — Local PostgreSQL (keep open):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
git switch phase6/mobile-companion
node scripts/local.mjs db
```

**Terminal 2 — Backend Server on Private Wi-Fi (`http://<your-wifi-ip>:5180`):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS"
node scripts/mobile-lan.mjs
$env:NITRO_HOST = "0.0.0.0"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
```
*(Note the `[Wi-Fi]` URL printed by `node scripts/mobile-lan.mjs`, e.g. `http://10.93.212.30:5180`.)*

**Terminal 3 — Expo Dev Server for Your Phone (or Android Emulator):**
```powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\Integral_Academy_LMS\apps\mobile"
npm.cmd run start
```
- **On Android phone:** Open **Expo Go** → tap **Scan QR code** → scan the QR code in Terminal 3.
- **On iPhone:** Open the built-in **Camera** app → scan the QR code in Terminal 3 → tap **Open in Expo Go**.
- **On Android Emulator (`Pixel_8`):** Start `Pixel_8` from Android Studio Device Manager, press `a` in Terminal 3, and on the mobile login screen tap **Local development server address → Android Emu (`http://10.0.2.2:5180`)**.

### Quick Verification Walkthrough on Your Phone (3 Minutes)
1. **Sign in as Student A** on the single **Log in** screen (tap **Local development server address** if needed to confirm your `[Wi-Fi]` IP `:5180`).
2. Open **Classes** → tap an approved lesson → read the notes and tap YouTube link.
3. Open **Papers** → tap **Open paper PDF** (loads in private no-cache viewer) → tap **Copy deep link** (`integralacademy://papers/<id>`).
4. Open **Feed** → view the **Top 3** strip, try `v(t) = 2 − t`, tap **✦ Ask about this problem** to launch the `$0.00` local-demo Sinhala/English tutor, and try **WhatsApp** share.
5. Open **Notices** → tap a group notification (rechecks membership live on server).
6. Open **Profile** → check the marks trend chart → tap **Log out & clear secure session** → sign in as **Student B** and open Student A's copied deep link to confirm **Access denied**.
