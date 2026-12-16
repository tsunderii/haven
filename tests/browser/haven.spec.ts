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
  await page.getByRole("button", { name: "Start break" }).click();
  await page.clock.fastForward(7_000);
  await page.getByRole("button", { name: "Skip break" }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByText("15s focus · 7s rest")).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Make it yours" })).toBeVisible();
});

test("keyboard focus, theme persistence, and optional Flow reminders", async ({ page }) => {
  await page.clock.install();
  await skipOnboarding(page);
  const theme = page.getByRole("button", { name: "Use light theme" });
  await theme.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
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
