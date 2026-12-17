# Developing Haven

Haven uses React, TypeScript, and Vite. The Figma Make export is still supported.

## Architecture

```mermaid
flowchart TD
    Pages["GitHub Pages"] -->|Serves the app| UI
    subgraph Browser["Runs in the browser"]
        UI["React screens"]
        UI --> Rules["Study recommendations"]
        UI --> Clock["Session engine"]
        UI --> Store["Browser storage"]
    end
    UI -.->|Optional backup and restore| Cloud["Supabase Auth and PostgreSQL"]
```

The React screens call the [recommendation rules](../src/app/study.ts) and [session engine](../src/app/session.ts). Browser storage keeps the active session in `sessionStorage` for a same-tab refresh. `localStorage` holds tasks, preferences, and finished sessions and their notes. The live demo uses this browser storage. [Active-session checkpoint](../src/app/sessionCheckpoint.ts) · [History and exports](../src/app/data.ts)

### Session flow

```mermaid
flowchart TD
    Focus["Focus"] -->|Timer ends or you request a break| Choice["Choose what to do next"]
    Choice -->|Keep going| Focus
    Choice -->|Take a break| Break["Break"]
    Break --> Return["Ready to return"]
    Return -->|Resume this task| Focus
    Return -->|Finish session| History["Save to History"]
```

At the timer limit, **Keep going** adds five minutes to the same session. An optional note from before the break appears when you return. The engine uses timestamps to count focus and rest separately and leave paused time out. You can finish from any active phase. [Browser test for extending, refreshing, and resuming](../tests/browser/haven.spec.ts#L99)

## Checks

```sh
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm build
```

GitHub Actions runs the tests and deploys successful builds from `main` to GitHub Pages.

## Optional cloud backup

For a manual transfer, export a personal backup from History and import that file in the other browser. The backup includes saved study cues.

Apply the [Supabase migration](../supabase/migrations/20261216000100_haven_storage.sql), enable email sign-in, and allow the app's URL as an auth redirect. Set the browser variables from [.env.example](../.env.example) locally or as GitHub Actions variables.

`haven_read()` returns the signed-in user's backup and its revision. `haven_write(expected_revision, input_snapshot)` saves a replacement or deletes the copy when it receives SQL null. The database checks ownership and rejects stale writes.
