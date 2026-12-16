# Developing Haven

Haven uses React, TypeScript, and Vite. The Figma Make export is still supported.

- [Study recommendations](../src/app/study.ts)
- [Session and break logic](../src/app/session.ts)
- [History and exports](../src/app/data.ts)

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
