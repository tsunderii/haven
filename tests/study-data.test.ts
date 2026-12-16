import assert from "node:assert/strict";
import { test } from "node:test";
import { addSession, emptyData, readSnapshot, researchExport, restartExperiment, studyTotals } from "../src/app/data.ts";
import { completedSession, endClock, recordEvent, startClock } from "../src/app/session.ts";
import { DEFAULT_CHECK_IN, DEFAULT_PROFILE, makePlan, recommend } from "../src/app/study.ts";

test("recommendations handle optional inputs, precedence, versioning, and tight time limits", () => {
  const deadline = { ...DEFAULT_CHECK_IN, minutes: 1, urgency: "soon", energy: "low" } as const;
  const result = recommend(DEFAULT_PROFILE, deadline, "custom", 600);
  assert.equal(result.mode, "timer");
  assert.equal(result.plan.minutes, 1);
  assert.equal(result.plan.rest, 0);
  assert.match(result.version, /^haven-v2/);
  assert.deepEqual(recommend(DEFAULT_PROFILE, deadline, "custom", 600), result);
  assert.equal(recommend(DEFAULT_PROFILE, { ...DEFAULT_CHECK_IN, motivation: "low" }, null, 60).mode, "chill");
  const deepWork = recommend(DEFAULT_PROFILE, { ...DEFAULT_CHECK_IN, task: "deep", intention: "explore" }, null, 60);
  assert.equal(deepWork.plan.layout, "minimal");
  const together = recommend(DEFAULT_PROFILE, { ...DEFAULT_CHECK_IN, context: "together" }, null, 60);
  assert.equal(together.mode, "flow");
  assert.equal(together.plan.layout, "minimal");
  const plan = makePlan("timer", { ...DEFAULT_CHECK_IN, minutes: 12 }, "quick", 60);
  assert.ok(plan.minutes * 60 + plan.rest <= 12 * 60);
});

test("saved sessions are idempotent and research export omits text, dates, and identifiers", () => {
  const running = startClock({
    id: "private-id", plan: { mode: "flow", minutes: 25, rest: 0 },
    condition: "adaptive", taskId: "school-account-id", taskName: "Private class",
  }, 1_790_000_000_000);
  const offered = recordEvent(running, "nudge_offered", 1_790_000_015_000);
  const record = completedSession(endClock(offered, 1_790_000_090_000, "completed"));
  assert.ok(record);
  const data = emptyData();
  const one = addSession(data, {
    ...record, reflection: "Private reflection", feedback: { control: 5, restart: 1 },
    checkpoint: "Private goal", breakNote: "Private next step",
  });
  const experiment = restartExperiment(one);
  assert.equal(experiment?.sourceSessionId, record.id);
  const tried = addSession(one, { ...record, id: "test-next-session", experiment, experimentTried: true, experimentHelpful: true });
  assert.equal(restartExperiment(tried), undefined);
  assert.equal(restartExperiment({ ...one, preferences: { ...one.preferences, dismissedExperimentSessionId: record.id } }), undefined);
  assert.equal(addSession(one, record), one);
  assert.equal(studyTotals(one.sessions).focusSeconds, 90);
  assert.throws(() => researchExport(one), /opt-in/);
  one.preferences.researchConsent = true;
  const value = researchExport(one);
  assert.equal(value.sessions[0].counts.nudge_offered, 1);
  assert.equal(value.sessions[0].feedback?.control, 5);
  assert.equal(value.sessions[0].checkpointReached, false);
  assert.doesNotMatch(JSON.stringify(value), /Private|private-id|school-account-id|17900000/);
  assert.equal(JSON.stringify(readSnapshot(JSON.parse(JSON.stringify(one)))), JSON.stringify(one));
  assert.throws(() => readSnapshot({ version: 2 }), /format/);
});
