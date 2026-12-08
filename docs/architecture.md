# Product map and delivery decisions

The public site helps prospective students explore the class and try a problem. The student home is the entry to enrolled learning, papers and the maths community. The staff desk handles enrollment decisions and publication. The tutor will support students inside material they have permission to open.

## Implemented foundation

A single pnpm workspace pins dependencies and keeps one lockfile. Next.js App Router serves three local routes. React manages interactive state. Native form controls, semantic HTML and KaTeX provide keyboard and mathematical access. The signed areas come from triangles of base 2 s and height 2 m/s. The return checker uses the displacement integral.

| Location | Responsibility |
| --- | --- |
| apps/web/app | Landing, student and admin screens, document shell and visual tokens |
| apps/web/components | Shared navigation, preferences, browser persistence and accessible velocity graph |
| packages/core | Default brand, typed translation keys, supported locales and reusable maths |
| apps/web/tests | Browser journeys across English, Sinhala, small and large viewports |

The local demo reads only synthetic requests. Browser storage is an interim adapter for demonstration. A Phase 2 service will own identity, permissions, review transitions, audit records and entitlement transactions. A browser review decision carries no authority to grant access. Preserve separation between course months and paper batches.

Use the supplied design screenshots for the graph paper, masthead, rounded actions, serif display type, light and dark palettes and restrained motion. The public graph temporarily occupies the teacher portrait position. Publication of results, testimonials, contact links and a teacher profile depends on approved source material. Class years and amounts in the review desk are synthetic. User-facing prose omits decorative dashes. Mathematical minus signs carry meaning.

English and Sinhala share one key set. Reserve ta for a complete Tamil translation. Keep owner-entered brand text verbatim; the default motto has a Sinhala translation. Date displays use Asia/Colombo. Self-hosted fonts and vector diagrams keep the first slice independent of remote media. Review the Sinhala terminology with the teacher before launch.

## Phased backlog

1. Visual foundation, public site, interactive student challenge and admin review prototype.
2. Compare managed identity providers for student ID login, recovery and staff MFA. Document the role and resource matrix. Add a modular TypeScript API with OpenAPI, PostgreSQL and one migration owner. Implement catalog, quarantine uploads, manual verification and transactional monthly access.
3. Separate paper and solution release, profiles, marks, performance charts and consent-based leaderboard.
4. Community feed, moderated media, curated sources, groups, sharing, durable notifications and worker.
5. Server-side provider interface for tutor generation, with Claude as the first candidate. Keep retrieval permissions, deterministic maths checks, evaluation and cost accounting independent of provider. Require bilingual teacher evaluation and owner budget approval.
6. Expo Android and iOS clients, deep links, secure native sessions, real-device accessibility and push checks.
7. Security and privacy review, load and restore tests, one-batch pilot, staged release and operator handover.

## Cost assumptions

Phase 1 uses the existing computer and local synthetic data. No paid infrastructure or API calls are needed.

For a later pilot, 100 students making 20 tutor requests each per month gives 2,000 requests. With 2,000 input tokens and 500 output tokens per request, usage is 4 million input and 1 million output tokens. Using standard uncached Claude Sonnet 4.6 pricing of US$3 and US$15 per million respectively gives **US$27 per month for inference**. Retrieval context, conversation history, bilingual tokenization, retries and longer solutions can change this estimate. Hosting, storage, email, tax and bandwidth require separate estimates before activation. [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

Anthropic applies model and organization limits to requests, input tokens and output tokens per minute. Approved account capacity must be checked in the Claude Console before launch. Recheck the selected model, availability and prices, benchmark sample Sinhala/English questions, then present an updated cap to the owner. [Anthropic rate limits](https://platform.claude.com/docs/en/api/rate-limits)

## Design references

The owner-supplied screenshots guided the public page. The local design-reference directory was absent and the live prototype could not be retrieved by the research tool. Local tuition sites informed the class discovery and student entry paths. The dashboard references informed the compact student home and study note. [AP](https://ap.lk/) · [Echem](https://echem.lk/) · [Student Mobile Progress](https://dribbble.com/shots/27832862-Learning-Dashboard-Student-Mobile-Progress) · [Bonau](https://dribbble.com/shots/27539452-Bonau-Student-Learning-Dashboard)
