# Haven

Haven is a study timer that helps you take breaks and pick up where you left off.

[Open Haven](https://tsunderii.github.io/haven/) · [Try a sample session](https://tsunderii.github.io/haven/?demo=1) · [Research and design](docs/research.md)

![A Haven study session ready to resume, with a saved next step](docs/haven-session.jpg)

- **Timer** gives you a countdown. **Flow** counts up. **Chill** tucks the clock away.
- **Check-in** suggests a mode based on the time and energy you have. You can change the plan.
- **Today** brings back your last task and the next steps you saved. History keeps sessions and reflections in your browser.

## V2 highlights

My role was V2 development. Haven grew out of the UCSC Tech4Good team’s exploratory Pomodoro research in Winter and Spring 2026.

- **From research to design.** Students described timers interrupting their focus and breaks that were hard to come back from. **Keep going** extends the current session by five minutes. An optional next-step note gives students something concrete to return to after a break.
- **One session from focus through rest.** The TypeScript session engine uses timestamps to track focus and break time and exclude pauses. A checkpoint restores the timer, task, and next-step note when you refresh the same tab. Stable session IDs keep History from recording the same session twice. [Session logic](src/app/session.ts) · [Refresh recovery](src/app/sessionCheckpoint.ts) · [Browser test for session recovery](tests/browser/haven.spec.ts#L99)

## Run locally

Use Node 22 and pnpm 10.34.3. The dev server runs on port 8443.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[Architecture diagrams](docs/development.md#architecture) · [Tests and optional cloud backup](docs/development.md#checks)
