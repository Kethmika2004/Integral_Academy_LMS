# Integral Island Academy

**Current local implementation:** [Phase 6 mobile companion review](phase6_review.md) · [Phase 5 bilingual maths tutor review](phase5_review.md) · [Phase 4 community, messages and moderation review](phase4_review.md) · [Phase 3 papers, marks and profiles review](phase3_review.md) · [Phase 2 accounts and enrollment guide](docs/phase2.md) · [Desktop and phone comparison](docs/review/index.html).


Design a premium, one-of-a-kind web app UI called "Integral Academy" (tagline: "Learn Maths with Passion") for Advanced Level Combined Mathematics students in Sri Lanka, run by a single tutor. Build front-end only with realistic mock data. No backend needed.

Screens:

1. Public landing page: hero with tutor photo placeholder, name, class name, motto, animated math visuals (floating integrals, graphs, grid/particle effects), animated result counters, results/achievements gallery, testimonials, WhatsApp group and channel buttons, upcoming classes, "Problem of the Day" teaser, FAQ, contact.

2. Login page (Student ID + password).

3. Home feed after login: Instagram-style feed (posts, math questions with LaTeX, short-video reels, articles), a compact stories-style strip at the top showing the Top 3 students by average (avatar, name, average) plus admin announcement stories, reactions, comments, share to WhatsApp.

4. Left side panel: Profile (top), Home, My Classes, Enrollments, Papers, Messages, Notifications, Settings. On mobile it becomes a bottom tab bar.

5. Floating AI tutor chat button with quick actions: Explain, Short Note, Optimised Solution, Generate Questions. Chat shows equations and a graph.

6. Profile page: avatar, wallpaper, marks history, trend chart vs class average, topic radar chart, badges.

7. Enrollments page with a bank-slip upload step, Papers page, and group Messages page.

8. Admin dashboard: pending approvals, student list, course management, moderation queue, stats cards.

Style: modern, premium, creative, not generic. Deep navy and electric accents with a warm highlight color, glassmorphism touches, smooth micro-animations. Full dark and light themes with a toggle. Sinhala-friendly typography (Noto Sans Sinhala) and an English/Sinhala language switch. Fully responsive and mobile-first.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://integral-island-academy.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/beb037a8-6639-439a-ba35-7ace4ea48d74).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Archived Phase 1 review (branch phase1/local-demo)

The original export at ee7742c contains the homepage. The numbered screens above describe the broader design brief. This branch adds /login (demo entry), /student (velocity challenge), and /admin (sample enrollment review and academy settings). Choose a role at demo entry without supplying credentials. Homepage tutor, contacts, class details, results and testimonials are prototype examples. The default academy name and motto are owner supplied. Changes and decisions are saved in this browser for this origin.

From Windows PowerShell with Node 24 and npm installed:

~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
npm.cmd exec --yes --package=bun -- bun install --frozen-lockfile
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Open http://127.0.0.1:5173. Use Ctrl+C to stop. Run "npm.cmd test" and "npm.cmd run build" for verification. To replay the review queue from scratch, use a fresh private browsing window. The demo routes are public locally. Authentication, payments and server-side entitlements belong to a later phase.
