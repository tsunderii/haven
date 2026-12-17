# Haven V2 audit and implementation plan

Haven is an adaptive study companion for the UCSC Tech4Good GenAI Prototyping team. Its research question is how adaptive interfaces can support focus, rest, and task transitions while preserving student autonomy. The local Figma Make export already implements several parts of the brief, so V2 can build on the existing study flows and visual design.

## Prototype architecture before V2

| Area | Figma Make prototype |
| --- | --- |
| App entry and build | `src/main.tsx` mounts React in strict mode. Vite compiles the TypeScript app and Tailwind styles. The Figma wrapper and `.figma/make/` scripts handle the Make environment. |
| UI and state | `src/app/App.tsx` is 2,147 lines. It owns onboarding, the study profile, navigation, session setup, all three clocks, the schedule, the transition dialog, and their React state. |
| Recommendations | `suggestMode` uses the profile and optional check-in. `makePlan` calculates work and rest within the time available. Both are deterministic and can move into a testable TypeScript module. |
| Reusable UI | Keep the form fields, editable plan review, mode controls, and native transition dialog. Reuse the neutral theme tokens, serif headings, rounded panels, and reduced-motion setting. The generated UI library is available when a component needs it. |
| Storage and backend | Profile, tasks, clocks, and session records live in React memory. The project has no database, user identity, API, or automated test suite. |

The audited source is the extracted Figma Make project in Downloads. Its `App.tsx` matches the copy inside the ZIP. This audit covers that local snapshot. The linked Figma Make prototype and earlier ZenFocus probe were supplied as project context.

## Verification

The Make production build and the TypeScript check passed with Node 26.9.0 and the export's pinned pnpm 10.34.3. The export targets Node 22, so use that version for the first CI run. Run `pnpm install --frozen-lockfile`, `pnpm build`, and `pnpm exec tsc --noEmit` from the project folder. With a fresh headless Chrome profile, the local app passed these smoke checks.

| Flow | Observed behavior |
| --- | --- |
| Full onboarding and quick start | A structured study preference produced an explained Timer suggestion. Selecting Minimal updated the reminder preview. Skipping onboarding reached the app. |
| Schedule and transitions | Added two tasks, completed the first, opened the transition dialog for the next task, and skipped the break. Planning from the schedule carried the task into check-in. |
| Check-in and manual setup | A short, specific task produced an explained Timer recommendation. Overriding it launched Flow. Manual setup launched Timer. |
| Study modes | Timer counted down, paused, resumed, accepted a time adjustment, offered an optional break, and allowed skipping it. Flow counted up and paused. A low-energy check-in recommended Chill, which revealed elapsed time and supported pause and reset. |
| Layout and runtime | The check-in fit a 375 px viewport without horizontal document overflow. Chrome reported zero uncaught page exceptions during the run. |

The browser pass was a targeted smoke test. Background-tab timing, screen-reader behavior, reminder timing at a full session boundary, and cross-browser layout still need dedicated verification.

## Findings to address

| Priority | Finding | Impact |
| --- | --- | --- |
| First | **Session state leaks across mode navigation.** In Chrome, entering Timer directly from a scheduled Flow session displayed the previous task in Timer. The same navigation path pauses the clock by updating shared state. | The selected view, active session, and attached task need explicit ownership so a navigation action has predictable consequences. |
| First | **The clocks count callbacks; Timer records planned duration.** Each clock increments or decrements from scheduled callbacks. Timer completion stores the planned work duration even when the user adjusts the countdown. | Delayed callbacks and adjustments can distort the totals. Establish actual elapsed focus and rest time before saving it. |
| Next | **Reload erases progress.** In Chrome, refreshing returned to onboarding and cleared the schedule. | Returning users need durable preferences and tasks. Session history depends on reliable capture first. |
| Next | **History and reflections are unfinished.** Only a Timer focus block with a named task adds an in-memory session record. The app never reads those records into a history view, and journal state has no reachable UI. Schedule totals do reflect entered task data. | Flow, Chill, breaks, early endings, and reflections need a common record before Haven can report meaningful insights. |
| Next | **Check-in and adaptation are partial.** The app captures task type, time, energy, and intention. Difficulty, motivation, urgency, and interruption tolerance are absent as distinct inputs. Reminder wording and time-based prompts exist, along with a skippable task-transition dialog. | Preserve those controls. Add optional context only where it changes an explainable suggestion or an intervention the student can dismiss. |
| Cleanup | **Some prototype code is disconnected.** Track names, sample Chill tasks, journaling state, and parts of the atmosphere UI remain in source outside the rendered flows. Google Fonts are currently requested remotely. | Review each before extraction. Keep active design tokens, and choose how to deliver fonts before a research deployment. |

## V2 delivery sequence

1. **Stabilize the prototype.** Use the audited export as the React and TypeScript baseline in the Haven repository. Add repeatable build, type-check, and browser smoke commands. Model active mode, phase, task, pause/resume, and finish in one session state. Compute durations from timestamps with explicit accounting for pauses. Keep the current screens while adding focused tests for mode switches, timer adjustments, optional breaks, and duplicate completion. **Done when** a task stays attached to the intended session and the clock agrees with actual focus and rest time.
2. **Persist preferences, tasks, and sessions.** Keep a typed storage boundary in the app. Start with a versioned, device-local implementation while the session model settles. Add an explicit finish action for Flow and Chill, record breaks and outcomes, and let the user add an optional reflection. When the project needs accounts or cross-device history, implement the same storage operations over Supabase/PostgreSQL with migrations and ownership rules. **Done when** completed sessions and preferences survive a reload, retries do not duplicate records, and users can export and delete their history.
3. **Develop explainable recommendations.** Extract the current rules and test their precedence and time bounds. Add optional difficulty, motivation, and deadline pressure, plus a preference for how often interruptions are welcome. Return a recommended mode, focus duration, break strategy, reason, and rule version. Capture the presented and chosen plans so an override stays visible in the data. Keep manual setup accessible. **Done when** the same inputs yield the same plan, users can edit it, and incomplete inputs still support quick start.
4. **Compose the interface around the session.** Reuse the timer, task, prompt, and reflection components. Let deep work opt into a minimal clock, low-energy sessions pick a small next step, and deadline-driven sessions surface their task and time budget. Offer optional rest, restart, transition, and distraction prompts at natural boundaries. Apply reminder tone and interruption tolerance, and support dismissal or disabling reminders. **Done when** the student can keep working, pause, or opt out through every intervention.
5. **Build insights and research export.** Derive focus and rest totals and mode summaries from recorded sessions. Show an empty state for new users. Keep personal exports distinct from a consented research dataset. For study comparisons, use an explicit manual/adaptive condition and a versioned export schema. **Done when** totals reconcile with sample records and the research export omits identifying free text and account identifiers.
6. **Validate and deploy.** Run browser tests across onboarding, all modes, history, and exports. Check keyboard access, visible focus, both themes, reduced motion, and narrow viewports. With a backend, test data isolation and migrations using test accounts. Document the API, data model, and deployment steps before a pilot.

## Technical and research decisions

- **Keep React, TypeScript, and Vite.** The baseline builds and the existing flows are useful. Separate view rendering from session state and recommendation logic first. That gives timers and rule precedence direct unit tests without rewriting the app shell.
- **Use structured records with a small set of events.** A session stores its planned mode and actual focus and break seconds, timestamps, status, and optional reflection. Events capture meaningful changes such as recommendation shown, accepted, or overridden, mode or duration adjusted, and an intervention offered or dismissed. Use stable IDs and UTC timestamps. Avoid collecting per-second ticks or using wall-clock deltas between start and end as a proxy for all active time.
- **Add Postgres when accounts or research data need a server.** A device-local start keeps the first implementation small and supports offline use. It provides no cross-device sync and can be cleared by browser settings. For Supabase, use separate tables for preferences, tasks, sessions, and session events, with owner-scoped access and a transactional completion write. Keep any research export behind a separate consent and access boundary.
- **Keep personalization deterministic through the pilot baseline.** Version the rules so a result can be reproduced and the manual and adaptive conditions are defined consistently. Explore an LLM later for optional wording only if the deterministic baseline reveals a need and the study design permits sending the relevant data.
- **Design the evaluation around autonomy.** Compare manual and adaptive experiences using behavioral measures such as overrides and dismissals alongside optional self-report on perceived control, interruption burden, and restarting after breaks. Report time spent as activity and use participant feedback to assess whether the session helped. Have the research team define consent, retention, and the export fields before enrollment. Treat linked research IDs as pseudonymous and prefer aggregate outputs for sharing.

## First implementation slice

Bring the verified snapshot into the Haven repository and add a clock unit test and browser smoke coverage before changing session behavior. Then extract the session lifecycle and fix direct mode navigation. Check that the selected mode and active task stay consistent, paused time does not count, an adjusted countdown records elapsed time, and skipping a break creates no break duration. This slice establishes the records that persistence and recommendation evaluation will depend on.
