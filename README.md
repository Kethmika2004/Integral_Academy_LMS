<div align="center">

<img src="public/icons/logo-512.png" width="125" alt="Integral Academy Logo">

# ∫ Integral Academy

### Learn Maths with Passion

**A bilingual, full-stack learning management system for Sri Lankan Advanced Level Combined Mathematics.**

*Think independently. Question everything. Discover mathematics.*

<br>

<img src="https://img.shields.io/badge/Status-Active_Development-22C55E?style=for-the-badge" alt="Development">
<img src="https://img.shields.io/badge/Platform-Web_%7C_Android_%7C_iOS-0078FF?style=for-the-badge" alt="Platforms">
<img src="https://img.shields.io/badge/Languages-English_%26_Sinhala-F59E0B?style=for-the-badge" alt="Languages">

<br><br>

<img src="https://img.shields.io/github/last-commit/Kethmika2004/Integral_Academy_LMS?style=flat-square&color=2563eb">
<img src="https://img.shields.io/github/repo-size/Kethmika2004/Integral_Academy_LMS?style=flat-square&color=0891b2">
<img src="https://img.shields.io/github/languages/count/Kethmika2004/Integral_Academy_LMS?style=flat-square&color=8b5cf6">
<img src="https://img.shields.io/github/commit-activity/m/Kethmika2004/Integral_Academy_LMS?style=flat-square&color=16a34a">

<br><br>

<img src="public/images/integral-academy-backdrop.jpg" width="100%" alt="Integral Academy Classroom">

<br>

[Overview](#overview) •
[Features](#features) •
[Preview](#preview) •
[Architecture](#architecture) •
[Technology](#technology) •
[Installation](#installation) •
[Roadmap](#roadmap)

</div>

---

## Overview

**Integral Academy** is a mathematics-centered educational platform that brings structured learning, social interaction, academic analytics, and intelligent tutoring into one connected experience.

Developed for Sri Lankan G.C.E. Advanced Level Combined Mathematics students, the platform combines a learning management system with a mathematics-focused social community.

Students can attend classes, access learning resources, solve challenging mathematical problems, participate in discussions, complete timed assessments, and track their academic development.

Teachers can manage academic content, student enrollments, payments, assessments, and community interactions through a centralized administration workspace.

> Mathematics begins with curiosity and grows through understanding.

### The philosophy behind Integral Academy

$$
\text{Curiosity}+\text{Understanding}+\text{Practice}
\longrightarrow \text{Mastery}
$$

The goal is to develop independent mathematical thinkers who understand the reasoning behind every formula and approach unfamiliar problems with confidence.

---

## Features

### 🎓 Academic Learning Environment

| Feature | Description |
|:---|:---|
| **Monthly Classrooms** | Organized learning spaces for each academic batch and month |
| **Video Recordings** | Embedded YouTube playback with learning progress |
| **Live Classes** | Scheduled sessions through supported meeting platforms |
| **Digital Tutes** | Structured tutorial sheets and practice materials |
| **Theory Notes** | Topic-based learning resources and revision materials |
| **Discussion Forums** | Dedicated academic conversations within classrooms |
| **Announcements** | Class-specific notices and updates |
| **Learning Progress** | Lesson completion and academic activity tracking |

### 📚 Academic Programs

<table>
<tr>
<td width="50%" align="center">
<img src="public/images/academic/cat-2027-theory.jpg" width="100%" alt="2027 Theory">
<h3>2027 A/L Theory</h3>
</td>
<td width="50%" align="center">
<img src="public/images/academic/cat-2028-theory.jpg" width="100%" alt="2028 Theory">
<h3>2028 A/L Theory</h3>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="public/images/academic/cat-2029-theory.jpg" width="100%" alt="2029 Theory">
<h3>2029 A/L Theory</h3>
</td>
<td width="50%" align="center">
<img src="public/images/academic/cat-paper-classes.jpg" width="100%" alt="Paper Classes">
<h3>A/L Paper Classes</h3>
</td>
</tr>
</table>

---

### 🧠 Integral AI — Bilingual Mathematics Tutor

*Understand the mathematics behind every answer.* · *සෑම පිළිතුරක් පිටුපසම ඇති ගණිතය තේරුම් ගන්න.*

A hardware-aware local bilingual conversational mathematics tutor running on Ollama (`127.0.0.1:11434`) + Python SymPy + access-controlled local RAG with a strict `$0.00` spending cap (`AI_MODE=local`, `AI_CLOUD_ENABLED=false`).

- **10 Teaching Modes:** Explain Simply, Guide Me (Hints), Step-by-Step, Check My Answer, Check My Working (color-coded SymPy step verifier), Another Method, Exam Mode, Practice, Revision Summary, and Visual / Graph Mode.
- **Native Language Support:** English, සිංහල (Sinhala Unicode), Singlish, and mixed input backed by a 40-term editable Sri Lankan A/L Combined Mathematics glossary.
- **Interactive Graphs & Handwriting OCR:** Declarative interactive coordinate plotter with live sliders + private handwritten photo/PDF upload with mandatory *"I understood your question as:"* confirmation.
- **Dedicated `/integral-ai` Workspace & 10-Tab Admin Control Centre:** Multi-turn streaming SSE chat, pinned/saved history, temporary incognito chats, student AI memory privacy controls, and live GPU VRAM/TTFT/verification telemetry.
- Full architecture, Windows/Ollama setup, 100-case evaluation, and RTX 4050 benchmarks: [docs/integral-ai.md](docs/integral-ai.md) · Startup helper: `scripts/start-local-ai.ps1`.

---

### 🏆 Question of the Day

A daily mathematics challenge encourages independent problem-solving and consistent learning.

For example:

$$
I=\int_0^1\frac{\tan^{-1}x}{(1+x)^2}\,dx
$$

Can you evaluate this integral without using a calculator?

<details>
<summary><b>Reveal mathematical solution</b></summary>

Using integration by parts,

$$
u=\tan^{-1}x,\qquad dv=\frac{dx}{(1+x)^2}
$$

Therefore,

$$
du=\frac{dx}{1+x^2},\qquad v=-\frac{1}{1+x}
$$

Hence,

$$
I=-\frac{\pi}{8}+\int_0^1\frac{dx}{(1+x)(1+x^2)}
$$

Using partial fractions,

$$
\frac{1}{(1+x)(1+x^2)}
=
\frac{1}{2(1+x)}
+
\frac{1-x}{2(1+x^2)}
$$

After integration and simplification,

$$
\boxed{I=\frac{\ln 2}{4}}
$$

</details>

<br>

The daily challenge system includes:

- Interactive monthly challenge calendar
- First-attempt correctness tracking
- Practice attempts
- Daily participation history
- Monthly achievement badges
- Server-side answer evaluation
- Sri Lankan calendar synchronization

Students achieving the highest number of qualifying first-attempt solutions receive the monthly **Best Problem Solver** award.

---

### 📄 Digital Examination System

<img src="public/images/academic/paper-card-template.jpg" width="100%" alt="Integral Academy Examination Papers">

<br>

The digital paper library organizes examination papers by academic batch and access period.

- Dynamic paper numbering
- Separate question papers and marking schemes
- Scheduled paper releases
- Restricted marking scheme availability
- Secure PDF access
- Paper bookmarks
- Timed examination practice
- Individual mark tracking
- Topic-level performance breakdown
- Audited mark corrections

### ⏱️ Quizzes and Assignments

The assessment system supports teacher-managed quizzes and assignment submissions.

- Password-protected assessments
- Manual and scheduled examination starts
- Server-controlled examination deadlines
- Automatic answer saving
- Question navigation
- Submission receipts
- Automatic submission upon expiry
- Configurable assessment settings
- Assignment file submissions
- Teacher grading and feedback
- Controlled result publication

---

### 🌐 Mathematics Community

A dedicated social learning experience for students passionate about mathematics.

- Mathematical questions and worked solutions
- LaTeX equation rendering
- Educational images and short videos
- Comments and reactions
- Teacher-endorsed solutions
- Personalized content recommendations
- Student profiles
- Followers and following
- Bookmarked educational content
- Batch-specific discussion groups
- Moderation and reporting
- Curated external mathematics resources

The platform also supports teacher-reviewed content discovery from approved RSS, Atom and JSON sources.

---

### 📊 Academic Analytics

Students can understand their academic development through interactive visualizations and performance metrics.

| Analytics | Purpose |
|:---|:---|
| Paper Performance | Track examination results over time |
| Topic Accuracy | Identify strengths and areas for improvement |
| Activity Heatmap | Visualize learning consistency |
| Personal Bests | Recognize individual achievements |
| Academic Comparison | Compare progress with consenting peers |
| Study Time | Monitor active learning duration |
| Leaderboards | Recognize academic performance |
| Achievement Badges | Reward meaningful milestones |

#### Weighted academic performance

The default combined performance calculation uses published paper and quiz results.

$$
P=0.7P_{\text{papers}}+0.3P_{\text{quizzes}}
$$

For a student with an average paper performance of 88% and quiz performance of 94%:

$$
P=(0.7\times88)+(0.3\times94)=89.8\%
$$

Ranking weights and assessment eligibility can be configured by the academy.

#### Topic accuracy

Topic performance is calculated using weighted earned and available marks.

$$
A_t=\frac{\sum_{i=1}^{n}m_i}{\sum_{i=1}^{n}M_i}\times100\%
$$

Where:

- $m_i$ represents marks earned for a topic.
- $M_i$ represents the available marks for that topic.
- $A_t$ represents the overall topic accuracy.

---

### ⏳ Productivity and Study Tools

Built-in productivity tools help students organize independent learning sessions.

- Custom countdown timer
- Stopwatch and lap recording
- Active study-time tracking
- Distraction-free Focus Mode
- Persistent timer state
- Daily and monthly study statistics

| Preset | Duration |
|:---|---:|
| Focus Session | 25 minutes |
| Practice Session | 45 minutes |
| Revision | 1 hour |
| Extended Study | 2 hours |
| Paper Practice | 3 hours |
| A/L Examination Practice | 3 hours 10 minutes |

---

### 💳 Enrollment and Payment Management

The platform supports a manual bank-transfer verification workflow.

```mermaid
flowchart LR
    A[Select Course] --> B[Choose Month]
    B --> C[Upload Receipt]
    C --> D{Admin Review}
    D -->|Approved| E[Access Granted]
    D -->|More Information| F[Replace Receipt]
    F --> D
    D -->|Rejected| G[Review Feedback]
    E --> H[My Classes]
```

The enrollment system includes:

- Monthly course enrollment
- Independent paper-batch access
- Private payment receipt uploads
- Administrative payment verification
- Receipt replacement
- Duplicate submission prevention
- Enrollment status notifications
- Access expiration and revocation
- Approval history

---

## Preview

The following screenshots document earlier development milestones. The current interface continues to evolve.

### Student Experience

<p align="center">
  <img src="docs/review/student-desktop.jpg" width="100%" alt="Student workspace">
</p>

### Community and Academic Progress

<table>
<tr>
<td width="50%">
<img src="docs/review/community-feed-desktop.jpg" width="100%" alt="Community Feed">
</td>
<td width="50%">
<img src="docs/review/profile-desktop.jpg" width="100%" alt="Student Profile">
</td>
</tr>
<tr>
<td align="center"><b>Mathematics Community</b></td>
<td align="center"><b>Academic Profile</b></td>
</tr>
</table>

### Mathematics Tutor

<p align="center">
<img src="docs/review/tutor-velocity-desktop.jpg" width="100%" alt="Mathematics Tutor">
</p>

### Mobile Experience

<table>
<tr>
<td width="33%">
<img src="docs/review/student-phone.jpg" width="100%" alt="Student mobile interface">
</td>
<td width="33%">
<img src="docs/review/tutor-sinhala-phone.jpg" width="100%" alt="Sinhala Mathematics Tutor">
</td>
<td width="33%">
<img src="docs/review/messages-phone.jpg" width="100%" alt="Mobile messages">
</td>
</tr>
<tr>
<td align="center"><b>Student Feed</b></td>
<td align="center"><b>Sinhala Tutor</b></td>
<td align="center"><b>Messages</b></td>
</tr>
</table>

---

## Technology

### Frontend

<p>
<img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
<img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white">
<img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white">
<img src="https://img.shields.io/badge/TanStack_Start-FF4154?style=for-the-badge&logo=react&logoColor=white">
</p>

### Backend and Database

<p>
<img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white">
<img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white">
<img src="https://img.shields.io/badge/Nitro-00DC82?style=for-the-badge&logoColor=white">
</p>

### Mobile Development

<p>
<img src="https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
<img src="https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white">
<img src="https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white">
<img src="https://img.shields.io/badge/iOS-000000?style=for-the-badge&logo=apple&logoColor=white">
</p>

### Testing and Development

<p>
<img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white">
<img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white">
<img src="https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white">
<img src="https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white">
</p>

---

## Architecture

Integral Academy uses a shared backend architecture connecting the web application and mobile companion to a PostgreSQL database.

```mermaid
flowchart TD
    A[Student Web Application]
    B[React Native Mobile App]
    C[Academy Admin Portal]

    A --> D[Node.js and Nitro API]
    B --> D
    C --> D

    D --> E[Authentication and Authorization]
    D --> F[Academic Services]
    D --> G[Community Services]
    D --> H[Mathematics Tutor]
    D --> I[Notification Services]

    E --> J[(PostgreSQL)]
    F --> J
    G --> J
    H --> J
    I --> J

    H --> K[Approved Learning Materials]
    H -.-> L[Optional AI Providers]
    I -.-> M[Email and Push Providers]

    style D fill:#1d4ed8,color:#fff
    style J fill:#0f766e,color:#fff
    style H fill:#7c3aed,color:#fff
    style F fill:#0369a1,color:#fff
```

### Engineering Highlights

<details>
<summary><b>Authentication and Authorization</b></summary>

- Role-based access control
- Student ID and password authentication
- Administrator multi-factor authentication
- Email verification and account recovery
- Session management
- Mobile bearer authentication
- Secure mobile credential storage
- Enrollment-based resource permissions

</details>

<details>
<summary><b>Database and Data Integrity</b></summary>

- PostgreSQL relational database
- Versioned database migrations
- Transactional enrollment approvals
- Idempotent submissions
- Academic mark correction history
- Backup and restore tooling
- Isolated recovery drills

</details>

<details>
<summary><b>Assessment Engineering</b></summary>

- Server-authoritative examination timers
- Versioned answer autosaving
- Scheduled assessment releases
- Protected answer keys
- Automatic submission at expiry
- Submission receipts
- Teacher-controlled grading

</details>

<details>
<summary><b>Recommendation and Discovery</b></summary>

- Topic-based content relevance
- Content freshness
- Teacher endorsement signals
- Unanswered-question prioritization
- Author diversity
- Batch-specific engagement
- Teacher-reviewed external content discovery

</details>

<details>
<summary><b>Notification Infrastructure</b></summary>

- In-app notifications
- Web Push adapters
- Expo Push integration
- Delivery queues
- Bounded retries
- Delivery receipt tracking
- Device and membership validation

</details>

---

## Installation

### Prerequisites

- Node.js 24
- npm
- Git
- Windows PowerShell for the commands below

### 1. Clone the repository

```powershell
git clone https://github.com/Kethmika2004/Integral_Academy_LMS.git

Set-Location Integral_Academy_LMS
```

### 2. Install dependencies

```powershell
npm.cmd ci
```

### 3. Start PostgreSQL

Open the first terminal in the repository root.

```powershell
node scripts/local.mjs db
```

Keep this terminal running.

### 4. Build and start the application

Open a second terminal in the repository root.

```powershell
npm.cmd run build

$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"

node .output/server/index.mjs
```

Open [http://127.0.0.1:5180](http://127.0.0.1:5180).

### 5. Create a development account

Register using a synthetic email address through the signup page.

When running in local email mode, retrieve the verification message using:

```powershell
node scripts/local.mjs inbox student@example.test
```

Complete verification and log in using the issued student ID.

### 6. Provision the first academy owner

For a fresh local database:

```powershell
node scripts/local.mjs owner owner@example.test
```

Store the generated credentials privately and configure the authenticator.

### Mobile application

From the repository root:

```powershell
Set-Location apps/mobile

npm.cmd ci

npm.cmd run start
```

Use a compatible Expo client or development build.

Physical-device testing requires a reachable backend address on the development network.

---

## Project Structure

```text
Integral_Academy_LMS/
│
├── apps/
│   └── mobile/                  # Expo mobile application
│
├── public/
│   ├── icons/                   # Academy branding
│   └── images/                  # Educational visual assets
│
├── src/
│   ├── components/              # Reusable interface components
│   ├── routes/                  # Application routes
│   ├── lib/                     # Shared utilities
│   └── test/                    # Automated tests
│
├── server/
│   ├── accounts.mjs             # Authentication
│   ├── academic.mjs             # Academic workflows
│   ├── assessments.mjs          # Quizzes and assignments
│   ├── enrollment.mjs           # Enrollment management
│   ├── papers.mjs               # Papers and marks
│   ├── community.mjs            # Mathematics community
│   ├── daily-question.mjs       # Daily challenges
│   ├── student-social.mjs       # Social features
│   ├── study-tools.mjs          # Productivity tools
│   ├── tutor.mjs                # Mathematics tutor
│   ├── messaging.mjs            # Group communication
│   ├── push-worker.mjs          # Notification delivery
│   ├── migrate.mjs              # Database migrations
│   └── schema.sql               # Database schema
│
├── scripts/                     # Development and recovery tools
├── docs/                        # Technical documentation
├── package.json
└── README.md
```

---

## Testing and Quality Assurance

### TypeScript validation

```powershell
npx.cmd tsc --noEmit
```

### Automated regression testing

```powershell
npm.cmd test
```

### Production build

```powershell
npm.cmd run build
```

### Mobile verification

```powershell
Set-Location apps/mobile

npm.cmd run typecheck

npm.cmd run export:all
```

### Database recovery drill

```powershell
npm.cmd run drill:restore
```

### Pilot rehearsal

```powershell
npm.cmd run rehearse:pilot
```

### Development verification milestone

| Verification | Recorded result |
|:---|:---:|
| Root TypeScript | ✅ Passed |
| Mobile TypeScript | ✅ Passed |
| Automated regression tests | ✅ 67 passed |
| Test suites | ✅ 20 passed |
| Production web build | ✅ Passed |
| Android bundle export | ✅ Passed |
| iOS bundle export | ✅ Passed |
| Web bundle export | ✅ Passed |
| Database backup and restore | ✅ Passed |
| Browser workflow testing | ✅ Passed |

These results describe the recorded academic experience development milestone. Current verification can be reproduced using the commands above.

---

## Security and Privacy

The platform incorporates multiple application-level security controls.

- Role-based authorization
- Password hashing
- Administrator MFA
- Session invalidation
- Request rate limiting
- Browser CSRF protection
- Private educational resources
- Protected payment receipts
- Server-side access verification
- Restricted assessment solutions
- Student privacy preferences
- Audited academic corrections
- Backup and recovery procedures

> [!IMPORTANT]
> Production deployment requires an independent security review, appropriate secret management, HTTPS configuration and verification of external service integrations.

---

## Roadmap

### Implemented

- [x] Bilingual public academy website
- [x] Light and dark themes
- [x] Student authentication
- [x] Administrator authentication and MFA
- [x] Student social learning experience
- [x] Profile customization
- [x] Academic analytics
- [x] Daily mathematics challenges
- [x] Achievement badges
- [x] Community moderation
- [x] Monthly enrollment management
- [x] Payment receipt verification
- [x] Academic classroom workspace
- [x] Embedded lesson recordings
- [x] Digital examination library
- [x] Timed quizzes and assignments
- [x] Study productivity tools
- [x] Mobile companion application
- [x] Mathematics tutor infrastructure
- [x] Backup and recovery tooling

### Upcoming

- [ ] Advanced administrative dashboard
- [ ] Financial and revenue analytics
- [ ] Attendance management
- [ ] Online payment gateway integration
- [ ] Expanded mathematics tutor evaluation
- [ ] Live AI provider integration and validation
- [ ] Production notification delivery verification
- [ ] Production security audit
- [ ] Public cloud deployment
- [ ] Android and iOS store releases

---

### Autonomous Daily Challenge & Mathematical Question Engine

Integral Academy includes a deterministic, self-sustaining daily mathematics challenge system built for Sri Lankan G.C.E. A/L Combined Mathematics (2019 NIE syllabus) with a strict `$0.00` paid AI spending cap:

- **Hybrid Mathematical Question Engine** (`server/math-question-engine.mjs`, `server/math-templates-pure.mjs`, `server/math-templates-applied.mjs`, `server/al-syllabus-taxonomy.mjs`): 64 distinct parameterised templates (32 Pure + 32 Applied), curated challenges, 12 reserved emergency fallbacks, and 430+ independently validated bilingual instances.
- **Independent Verification**: Every generated question is verified independently via numerical integration (adaptive Simpson), physics/conservation cross-checks, structured grader validation, and zero-answer-leak guards. Programmatically validated items are explicitly labeled `programmatically_validated` and never conflated with human `teacher_approved` status.
- **Autonomous Asia/Colombo Midnight Scheduler** (`server/daily-scheduler.mjs`): Uses PostgreSQL advisory locks (`pg_advisory_xact_lock`) to rotate today's challenge at 12:00 AM `Asia/Colombo`, maintain a 35-day pre-scheduled horizon (configurable ≥ 30 days) balancing Pure/Applied topics and Mon–Sun difficulty progression (with Sunday Supreme Challenges), recover automatically after downtime/restarts, and finalize closed-month championships with verifiable certificates (`IA-BPS-YYYYMM-XXXX`).
- **Safe Structured Grading** (`server/math-eval.mjs`): Grades `exact`, `numeric`, `unit_numeric`, `pair`, `roots`/`set`, `interval`, `vector`, and `mcq` without `eval()`. Formatting errors and missing/wrong physical units consume zero attempts, and exact symbolic expressions reject rounded decimal approximations.
- **Student & Admin Experience**: Deterministic SVG diagrams (`MathDiagramSvg.tsx`), Math Keyboard + live KaTeX preview (`MathKeyboard.tsx`), 3-stage progressive hints, structured worked solutions, dedicated Question Archive (`/archive`), 16 custom SVG achievement badges + 365-day activity heatmap + downloadable SVG certificates (`DailyAchievementsSection.tsx`), Expo mobile parity, and a 10-tab Admin Daily Challenge Manager (`AdminDailyQuestionDesk.tsx`).
- **Recovery Procedure**: After restoring a database backup or restarting following downtime, the scheduler automatically catches up on startup and on the first request (`GET /api/daily-today` or `GET /api/daily-calendar`), or manually via Admin Dashboard → Daily Challenge Manager → **Replenish & Run Scheduler**.

---

## Documentation

| Document | Description |
|:---|:---|
| [Architecture](docs/architecture.md) | Technical architecture and decisions |
| [Accounts and Enrollment](docs/phase2.md) | Authentication and enrollment history |
| [Papers and Marks](phase3_review.md) | Academic assessment implementation |
| [Community](phase4_review.md) | Social learning and moderation |
| [Mathematics Tutor](phase5_review.md) | Bilingual tutoring infrastructure |
| [Mobile Companion](phase6_review.md) | Mobile application development |
| [Lesson Playback](phase7_review.md) | Recording and onboarding workflows |
| [Mobile Composer](phase8_mobile_composer_review.md) | Mobile community publishing |
| [Pilot Readiness](docs/ops/pilot-readiness.md) | Operational readiness and release checks |

---

## Author

<div align="center">

<img src="public/images/yasandu-microphone-portrait.jpg" width="200" alt="Yasandu Kethmika">

### Yasandu Kethmika

**යසඳු කෙත්මික**

Founder & Combined Mathematics Educator at Integral Academy

B.Sc (Hons) Engineering (UG) | University of Moratuwa

National Award — IYMC 2025

<br>

<a href="https://github.com/Kethmika2004">
<img src="https://img.shields.io/badge/GitHub-Kethmika2004-181717?style=for-the-badge&logo=github&logoColor=white">
</a>

<br><br>

*“Be yourself. Question everything. Discover mathematics in your own way.”*

</div>

---

<div align="center">

### The beauty of mathematics lies in understanding why.

$$
e^{i\pi}+1=0
$$

<br>

**Integral Academy**

Learn Maths with Passion - Yasandu Kethmika

🇱🇰 Made in Sri Lanka - YK Productions

</div>
