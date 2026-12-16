# Haven

[Open Haven](https://tsunderii.github.io/haven/)

Haven is an adaptive study companion from UCSC Tech4Good’s GenAI Prototyping team. It grew out of exploratory Winter and Spring 2026 Pomodoro research. Students described wanting to work through natural stopping points, take breaks on their own terms, and find their way back to a task after a break. Haven turns those observations into features the team can evaluate.

- Choose **Timer**, **Flow**, or **Chill**. Start manually or edit an optional recommendation. Set a stopping point or choose **Studying together** for quieter sessions.
- Extend a focus block, leave a next-step note before a break, and return to the same task. The browser tab shows the clock, and refreshing that tab restores the active session.
- Review elapsed focus and rest in History. Optional reflections can suggest one experiment for a future session. Personal and opt-in research exports are available from History.

## Run locally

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

Vite serves the app on port 8443. GitHub Actions runs the unit, PostgreSQL, and browser tests before deploying `main` to GitHub Pages.

## Project structure and data

`src/app/study.ts` contains the recommendation rules, `session.ts` manages clocks and transitions, and `data.ts` handles history and exports. The [V2 audit](HAVEN_V2_PLAN.md) documents the Figma Make baseline and research goals.

Haven saves study data on the device. The research export omits dates, account identifiers, and written content. Students choose whether to share it.

Optional Supabase backup uses the [database migration](supabase/migrations/20261216000100_haven_storage.sql). Apply it to your project, configure email sign-in and the app’s redirect URL, then set the browser variables in [`.env.example`](.env.example) locally or in GitHub Actions. The authenticated `haven_read` and `haven_write` endpoints use owner-scoped data and revision checks. The live demo uses device storage.
