# Haven

Haven is a study companion from the GenAI Prototyping team at UCSC Tech4Good. It offers three ways to focus, with an optional check-in and skippable support for breaks and task transitions.

- **Timer** counts down a focus block and offers an optional break.
- **Flow** counts up without imposing a stopping point. Deep-work recommendations use a quieter interface.
- **Chill** keeps the clock tucked away and suggests a manageable first step when appropriate.

Use manual setup or review and edit Haven’s suggestion before starting. Leaving a mode pauses its session. Return to resume it, or start a new session to finish the previous one. History shows actual elapsed time, including any rest you chose to take. An active clock is held in memory. History, tasks, and preferences are saved on the device.

## Run and verify

Use Node 22 and pnpm 10.34.3.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm build
```

The app runs at port 8443 by default. Browser tests start their own server. You can set `HAVEN_TEST_CHROME` to an installed Chromium-compatible executable. The tests cover recommendations, clock boundaries, mode ownership, reloads, exports, and the actual SQL migration in an embedded PostgreSQL instance.

The original Make wrapper and tooling are in `.figma/make/` and `vite.figma.config.ts`. [The V2 audit](HAVEN_V2_PLAN.md) documents the original snapshot and implementation sequence.

## Architecture

| Area | Code |
| --- | --- |
| Session clock and lifecycle | `src/app/session.ts` derives actual work and rest from timestamps, excludes pauses, and records meaningful events. |
| Recommendations | `src/app/study.ts` holds deterministic, versioned rules and bounded session plans. |
| Data and analytics | `src/app/data.ts` owns the snapshot format, totals, and research export. `useHavenData.ts` writes local snapshots and keeps tabs in sync. |
| Backup | `src/app/cloud.ts` calls the Supabase API. `CloudSettings.tsx` handles email sign-in and confirmed backup, restore, and deletion. |
| Database | `supabase/migrations/` defines preferences, ordered tasks, sessions, ordered session events, transitions, and ownership policies. |

A finished session has a stable ID, study condition, selected plan, actual elapsed focus and break seconds, and an outcome. It can also include a task, check-in, recommendation version, event records, and reflection. An adaptive-condition session may still use manual setup. The export preserves both the selected study experience and how a particular session was started.

## Optional cloud backup

Haven runs on device storage by default. To offer cloud backup, apply the SQL migration to a Supabase project, enable email magic links, and allow the app’s exact URL as an auth redirect. Use `.env.example` to create `.env.local` with the project URL and browser publishable key. Use the same two values as repository Actions variables for GitHub Pages builds. Keep service credentials out of the frontend environment and Git.

The authenticated RPC API takes its owner from `auth.uid()`.

| RPC | Contract |
| --- | --- |
| `haven_read()` | Returns `{ revision, snapshot }`. A missing backup has a null snapshot. |
| `haven_write(expected_revision, input_snapshot)` | Atomically replaces the signed-in account’s backup, updates the revision, and returns it. Pass SQL null to delete the cloud copy. SQLSTATE `40001` means a newer revision exists. |

Backups are explicit. When using another device, check the cloud version before choosing whether to restore it or replace it. Device history and cloud backups have separate deletion controls. Live auth and cross-device backup should be smoke-tested with two test accounts after a Supabase project is connected.

## Research evaluation

Use the Study experience setting for manual and adaptive conditions. It is a setting, so a study protocol should control and record assignment separately if needed. History supports an optional reflection and ratings for perceived control, interruptions, and restarting. Research export requires opt-in and downloads a versioned JSON file. It omits task names, account identifiers, timestamps, and written reflections and leaves sharing to the participant. Treat session durations and sequences as potentially identifying when combined with outside information. Use aggregate results for wider sharing.

Agree on consent, retention, and export handling before recruiting participants. The app collects no research data centrally. This repository contains no study findings or participant records.

## Deployment

The GitHub Actions workflow type-checks, tests, and builds every pull request and deploys a successful `main` build to GitHub Pages. For another static host, build and serve `dist/` over HTTPS. Set `FIGMA_PUBLIC_URL` to the path prefix when hosting below the root. Frontend changes preserve the exported Figma Make build entry points.
