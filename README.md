# Haven

Haven is a study timer that helps you take breaks and pick up where you left off.

[Open Haven](https://tsunderii.github.io/haven/) · [Try a sample session](https://tsunderii.github.io/haven/?demo=1) · [Research and design](docs/research.md)

![A Haven study session ready to resume, with a saved next step](docs/haven-session.jpg)

When a focus block ends, keep working or take a break. Before you step away, leave yourself a note like “Draft the opening paragraph.” Haven shows it when you’re ready to return.

- **Timer** gives you a countdown. **Flow** counts up. **Chill** tucks the clock away.
- **Check-in** suggests a mode based on the time and energy you have. You can change the plan.
- **Today** brings back your last task and the next steps you saved. History keeps sessions and reflections in your browser.

Haven grew out of exploratory Pomodoro research at UCSC Tech4Good. Students described timers cutting into their work and breaks that were hard to come back from. Those experiences shaped the way Haven handles breaks.

## Run locally

Use Node 22 and pnpm 10.34.3. The dev server runs on port 8443.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[Tests and optional cloud backup](docs/development.md)
