# Integral Academy

A local Phase 1 preview for Sri Lankan A/L Combined Mathematics. Open http://127.0.0.1:3000 on the computer running the project.

## Run in PowerShell

Use Node.js 24 with Corepack (tested with Node 24.18.0). From the repository root run the following commands. The initial dependency download requires internet access.

```powershell
corepack.cmd pnpm install --frozen-lockfile
corepack.cmd pnpm build
corepack.cmd pnpm start
```

Leave the terminal open. Press Ctrl+C to stop. For development use `corepack.cmd pnpm dev` in place of build and start. Fonts, icons, maths rendering and illustrations are served locally.

## Try the three screens

| Address | Try it |
| --- | --- |
| / | Explore the sample class guide, open an FAQ, change language and cycle system, light and dark themes. |
| /student | Compare a guess of 2 seconds with 4 seconds, open the hint and toggle each signed area. |
| /admin | Approve a sample, request information or reject with a reason, open the next request and edit the name and tagline. Refresh to check persistence. |

Review decisions and brand changes stay in this browser profile and origin. Use a private browsing window for a fresh demo. The admin route is intentionally public for this local review. Use sample content only.

## Verification

With Google Chrome installed, run the following after building. Playwright starts the local production server when necessary.

```powershell
corepack.cmd pnpm check
corepack.cmd pnpm --filter @academy/web test
```

The tests save screenshots under `apps/web/test-results`. See [architecture and decisions](docs/architecture.md) and [progress](PROGRESS.md) for the handover.
