import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function skipOnboarding(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip onboarding" }).click();
  await expect(page.getByRole("heading", { name: "What fits right now?" })).toBeVisible();
}

test("onboarding, schedule and task breaks persist", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Get Started" }).click();
  await page.getByLabel("What kind of support feels right?").selectOption("structure");
  await page.getByRole("button", { name: "Explore focus modes" }).click();
  await expect(page.getByText("You prefer a clear stopping point.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Reminder tone").selectOption("minimal");
  await expect(page.getByText("Pause or keep going.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Quick breaks/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  for (const task of ["Essay draft", "Review notes"]) {
    await page.getByRole("textbox", { name: "Task name" }).fill(task);
    await page.getByRole("button", { name: "Add to Schedule" }).click();
  }
  await page.getByRole("button", { name: "View My Schedule" }).click();
  await page.getByRole("button", { name: "Completed: Essay draft" }).click();
  await expect(page.getByRole("dialog", { name: "Task complete" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(page.getByText("Review notes", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Completed: Essay draft" })).toHaveAttribute("aria-pressed", "true");
});

test("Clock, mode ownership, actual durations, reflections, and research privacy", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  await page.getByLabel("Task name (optional)").fill("Private essay");
  await page.getByText("More context (optional)").click();
  await page.getByLabel("Deadline pressure").selectOption("soon");
  await page.getByRole("button", { name: "See my suggestion" }).click();
  await expect(page.getByRole("heading", { name: "Try Timer Mode" })).toBeVisible();
  await page.getByLabel("Focus mode").selectOption("flow");
  await page.getByRole("button", { name: "Start Flow", exact: true }).click();
  await page.clock.fastForward(5_000);
  await page.getByRole("button", { name: "Timer Mode" }).click();
  await expect(page.getByRole("heading", { name: "Private essay" })).toHaveCount(0);
  await expect(page.getByText("Flow session paused · Private essay")).toBeVisible();
  await page.clock.fastForward(120_000);
  await page.getByRole("button", { name: "Return to session" }).click();
  await expect(page.getByRole("timer")).toHaveText("00:05");
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Private essay" })).toBeVisible();
  await expect(page.getByText("5s focus · 0s rest")).toBeVisible();
  await page.getByText("Add a reflection", { exact: true }).click();
  await page.getByLabel("How did it go? (optional)").fill("A private reflection.");
  await page.getByLabel("I felt in control of the session").selectOption("5");
  await page.getByRole("button", { name: "Save reflection" }).click();
  await expect(page.getByText("Reflection saved.")).toBeVisible();
  await page.getByLabel("Enable research export").check();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download research export" }).click(),
  ]);
  const exported = await readFile((await download.path())!, "utf8");
  expect(exported).not.toContain("Private essay");
  expect(exported).not.toContain("A private reflection");
  expect(JSON.parse(exported).sessions[0]).toMatchObject({ condition: "adaptive", setup: "recommended", mode: "flow", feedback: { control: 5 } });
  await page.reload();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByText("Edit reflection").click();
  await expect(page.getByLabel("How did it go? (optional)")).toHaveValue("A private reflection.");
  await page.getByRole("button", { name: "Clear device history" }).click();
  await page.getByRole("button", { name: "Delete device history" }).click();
  await expect(page.getByText("Your finished sessions will appear here.")).toBeVisible();
});

test("Timer captures adjusted focus and only the rest you take", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  await page.getByRole("button", { name: "Skip to manual setup" }).click();
  await page.getByLabel("Focus block (minutes)").fill("1");
  await page.getByLabel("Optional break (seconds)").fill("30");
  await page.getByRole("button", { name: "Start Timer" }).click();
  await page.clock.fastForward(15_000);
  await page.getByRole("button", { name: "Subtract 1 minutes" }).click();
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.clock.fastForward(7_000);
  await page.getByRole("button", { name: "End break" }).click();
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByText("15s focus · 7s rest")).toBeVisible();
});

test("continuing, restoring and resuming preserve a single session and its stopping point", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  await page.getByRole("button", { name: "Skip to manual setup" }).click();
  await page.getByLabel("Task name (optional)").fill("Essay");
  await page.getByLabel("Stopping point (optional)").fill("Finish the outline");
  await page.getByLabel("Focus block (minutes)").fill("1");
  await page.getByRole("button", { name: "Start Timer" }).click();
  await expect(page).toHaveTitle(/\d+:\d+ · Timer · Haven/);
  await page.clock.fastForward(60_000);
  await expect(page.getByRole("heading", { name: "Focus block complete" })).toBeVisible();
  await page.getByRole("button", { name: "Keep going" }).click();
  await page.clock.fastForward(5_000);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Essay" })).toBeVisible();
  await expect(page.getByText("Stopping point: Finish the outline")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^04:5[0-5]$/);
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByLabel("Next step after the break (optional)").fill("Draft the opening");
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.clock.fastForward(10_000);
  await page.reload();
  await expect(page).toHaveTitle(/02:\d+ · Break · Haven/);
  await page.getByRole("button", { name: "End break" }).click();
  await expect(page.getByText("Your next step: Draft the opening")).toBeVisible();
  await page.clock.fastForward(4_000);
  await page.getByRole("button", { name: "Resume this task" }).click();
  await expect(page.getByText("Your next step: Draft the opening")).toBeVisible();
  await page.getByRole("button", { name: "Reached my stopping point" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Essay" })).toHaveCount(1);
  await expect(page.getByText("Stopping point reached: Finish the outline")).toBeVisible();
  await page.getByLabel("Enable research export").check();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download research export" }).click(),
  ]);
  const raw = await readFile((await download.path())!, "utf8");
  expect(raw).not.toContain("Draft the opening");
  expect(raw).not.toContain("Finish the outline");
  expect(JSON.parse(raw).sessions[0]).toMatchObject({ checkpointReached: true, restartDelaySeconds: [4], counts: { focus_extended: 1 } });
});

test("studying together keeps automatic prompts quiet and reflection suggests an optional experiment", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  await page.getByLabel("Studying together").check();
  await page.getByRole("button", { name: "See my suggestion" }).click();
  await expect(page.getByRole("heading", { name: "Try Flow Mode" })).toBeVisible();
  await page.getByRole("button", { name: "Start Flow" }).click();
  await page.clock.fastForward(31 * 60_000);
  await expect(page.getByText("Studying together · Automatic check-ins are off")).toBeVisible();
  await expect(page.getByText("Want to stretch or keep going?", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByText("Add a reflection", { exact: true }).click();
  await page.getByLabel("Restarting after a break felt easy").selectOption("1");
  await page.getByRole("button", { name: "Save reflection" }).click();
  await expect(page.getByText("Reflection saved.")).toBeVisible();
  await page.getByRole("button", { name: "Check-in", exact: true }).click();
  await expect(page.getByText("You rated restarting as difficult last time.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Try it this session" }).click();
  await page.getByRole("button", { name: "See my suggestion" }).click();
  await page.getByRole("button", { name: "Start Flow" }).click();
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByLabel("Next step after the break (optional)").fill("Reread the prompt");
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByRole("button", { name: "End break" }).click();
  await page.getByRole("button", { name: "Resume this task" }).click();
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByText("Add a reflection", { exact: true }).click();
  await page.getByLabel("Did leaving a next step help?").selectOption("true");
  await page.getByRole("button", { name: "Save reflection" }).last().click();
  await expect(page.getByText("Reflection saved.")).toBeVisible();
});

test("Chill and manual study are usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.install();
  await skipOnboarding(page);
  await page.getByLabel("Energy right now").selectOption("low");
  await page.getByRole("button", { name: "See my suggestion" }).click();
  await expect(page.getByRole("heading", { name: "Try Chill Mode" })).toBeVisible();
  await page.getByRole("button", { name: "Start Chill" }).click();
  await page.getByText("Show elapsed time").click();
  await page.clock.fastForward(5_000);
  await expect(page.getByRole("timer")).toHaveText("00:05");
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "Study preferences" }).click();
  await page.getByLabel("Study experience").selectOption("manual");
  await page.getByRole("button", { name: "New session", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make it yours" })).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: "Start new session" }).click();
  await expect(page.getByRole("heading", { name: "Make it yours" })).toBeVisible();
});

test("keyboard focus, theme persistence, and optional Flow reminders", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  const theme = page.getByRole("button", { name: "Use light theme" });
  await theme.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("haven.study-data.v1") ?? "{}").preferences?.isDark)).toBe(false);
  await page.reload();
  await expect(page.getByRole("button", { name: "Use dark theme" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  const flow = page.getByRole("button", { name: "Flow Mode" });
  await flow.focus();
  await page.keyboard.press("Enter");
  const heading = page.getByRole("heading", { name: "Flow Mode" });
  await expect(heading).toBeFocused();
  expect(await heading.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
  await page.getByRole("button", { name: "Start Flow" }).click();
  await page.clock.fastForward(20 * 60_000);
  await expect(page.getByRole("status").filter({ hasText: "Want to stretch or keep going?" })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Want to stretch or keep going?", { exact: false })).toHaveCount(0);
});

test("the sample runs through extension, a break, and returning without filing a session", async ({ page }) => {
  await page.goto("/?demo=1");
  const sample = page.getByRole("dialog", { name: "Your focus block ended" });
  await expect(sample).toBeVisible();
  await sample.getByRole("button", { name: "Keep going" }).click();
  await expect(page.getByRole("heading", { name: "Five more minutes" })).toBeVisible();
  await page.getByRole("button", { name: "Jump to the next stopping point" }).click();
  await page.getByLabel("Next step after the break").fill("Read the next page");
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByRole("button", { name: "End sample break" }).click();
  await expect(page.getByText("Read the next page", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Resume this task" }).click();
  expect(await page.evaluate(() => localStorage.getItem("haven.study-data.v1"))).toBeNull();
  await page.getByRole("button", { name: "Start my own session" }).click();
  await expect(page.getByRole("heading", { name: "What fits right now?" })).toBeVisible();
  expect(new URL(page.url()).searchParams.has("demo")).toBe(false);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByText("Your finished sessions will appear here.")).toBeVisible();
});

test("Today brings back an unfinished task and saved cues survive a personal backup transfer", async ({ page }) => {
  await skipOnboarding(page);
  await page.getByRole("button", { name: "Skip to manual setup" }).click();
  await page.getByLabel("Task name (optional)").fill("History essay");
  await page.getByLabel("Stopping point (optional)").fill("Finish the outline");
  await page.getByRole("button", { name: "Start Timer" }).click();
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByLabel("Next step after the break (optional)").fill("Find two sources");
  await page.getByRole("button", { name: "Take a break" }).click();
  await page.getByRole("button", { name: "End break" }).click();
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Save as study cue" }).click();
  await expect(page.getByRole("button", { name: "Remove saved cue" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export my data" }).click(),
  ]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: "Continue studying" }).click();
  await expect(page.getByLabel("Task name (optional)")).toHaveValue("History essay");
  await expect(page.getByLabel("Stopping point (optional)")).toHaveValue("Finish the outline");
  await expect(page.getByText("Your next step: Find two sources")).toBeVisible();

  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Clear device history" }).click();
  await page.getByRole("button", { name: "Delete device history" }).click();
  await expect(page.getByText("Your finished sessions will appear here.")).toBeVisible();
  const personalBackup = await readFile((await download.path())!);
  await page.getByLabel("Import a personal backup").setInputFiles({
    name: "haven-personal-export.json", mimeType: "application/json", buffer: personalBackup,
  });
  await page.getByRole("button", { name: "Restore backup" }).click();
  await expect(page.getByText("Backup restored.")).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  const cues = page.getByRole("region", { name: "Saved study cues" });
  await expect(cues.getByText("Find two sources", { exact: true })).toBeVisible();
  await cues.getByRole("button", { name: "Use this cue" }).click();
  await expect(page.getByText("Your next step: Find two sources")).toBeVisible();
});
