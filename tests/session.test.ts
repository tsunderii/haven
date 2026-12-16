import assert from "node:assert/strict";
import { test } from "node:test";
import { adjustClock, advanceClock, completedSession, elapsed, endClock, keepWorking, offerBreak, pauseClock, resumeClock, skipBreak, startBreak, startClock } from "../src/app/session.ts";
import type { FocusMode } from "../src/app/study.ts";

function start(mode: FocusMode = "timer", rest = 30) {
  return startClock({ id: "test", plan: { mode, minutes: 1, rest }, condition: "adaptive", taskName: "Notes" }, 1_000);
}

test("a delayed callback stops Timer at its deadline and offers a break with zero rest recorded", () => {
  const active = start();
  const waiting = advanceClock(active, 95_000);
  assert.equal(waiting.phase, "break-ready");
  assert.equal(waiting.events[0].at, 61_000);
  const completed = endClock(waiting, 100_000, "completed");
  assert.equal(completedSession(completed)?.focusSeconds, 60);
  assert.equal(completedSession(completed)?.breakSeconds, 0);
  assert.equal(advanceClock(completed, 200_000), completed);
});

test("Timer measures adjusted focus, paused time, and elapsed rest separately", () => {
  const extended = adjustClock(start(), 60, 11_000);
  const paused = pauseClock(extended, 21_000);
  const resumed = resumeClock(paused, 221_000);
  const offer = advanceClock(resumed, 350_000);
  assert.equal(offer.focusMs, 120_000);
  const rest = startBreak(offer, 355_000);
  const pausedRest = pauseClock(rest, 362_000);
  const waiting = skipBreak(pausedRest, 390_000);
  assert.equal(waiting.phase, "return");
  const ended = endClock(waiting, 400_000, "completed");
  assert.equal(completedSession(ended)?.focusSeconds, 120);
  assert.equal(completedSession(ended)?.breakSeconds, 7);
  assert.equal(completedSession(ended)?.plan.minutes, 1);
});

test("shortening a running block records work until the adjustment", () => {
  const shorter = adjustClock(start("timer", 0), -60, 26_500);
  assert.equal(shorter.phase, "break-ready");
  const record = completedSession(endClock(shorter, 26_500, "completed"));
  assert.equal(record?.focusSeconds, 25);
  assert.equal(record?.endedAt, 26_500);
  assert.equal(record?.outcome, "completed");
});

test("a zero-break Timer can extend focus and return from multiple breaks without charging decision time", () => {
  const original = start("timer", 0);
  const ready = advanceClock(original, 90_000);
  assert.equal(ready.phase, "break-ready");
  const continued = keepWorking(ready, 100_000);
  assert.equal(continued.id, original.id);
  assert.equal(continued.focusTargetMs, 360_000);
  assert.equal(continued.events.at(-1)?.kind, "focus_extended");

  const firstBreak = startBreak(offerBreak(continued, 110_000), 112_000);
  const earlyReturn = skipBreak(firstBreak, 122_000);
  const resumed = keepWorking(earlyReturn, 130_000);
  assert.equal(resumed.focusTargetMs, 360_000);
  assert.equal(resumed.events.at(-1)?.seconds, 8);

  const secondBreak = startBreak(offerBreak(resumed, 140_000), 150_000);
  const returnAfterDeadline = advanceClock(secondBreak, 400_000);
  assert.equal(returnAfterDeadline.breakEndedAt, 330_000);
  const finished = completedSession(endClock(returnAfterDeadline, 410_000, "completed", true));
  assert.equal(finished?.focusSeconds, 80);
  assert.equal(finished?.breakSeconds, 190);
  assert.equal(finished?.checkpointReached, true);
});

test("Flow and Chill keep counting after their target and support finishing", () => {
  for (const mode of ["flow", "chill"] as const) {
    const running = advanceClock(start(mode, 0), 90_000);
    assert.equal(running.phase, "focus");
    assert.equal(elapsed(running, 90_000).focusMs, 89_000);
    const session = completedSession(endClock(running, 94_000, "completed"));
    assert.equal(session?.focusSeconds, 93);
    assert.equal(session?.breakSeconds, 0);
  }
});

test("separately started modes have independent tasks", () => {
  const flow = pauseClock(start("flow", 0), 10_000);
  const timer = startClock({ id: "another", plan: { mode: "timer", minutes: 25, rest: 0 }, condition: "manual" }, 15_000);
  assert.equal(timer.taskName, undefined);
  assert.equal(timer.focusMs, 0);
  assert.equal(flow.taskName, "Notes");
  assert.equal(elapsed(flow, 30_000).focusMs, 9_000);
});
