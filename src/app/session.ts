import type { CheckIn, FocusMode, Recommendation, SessionPlan, StudyCondition } from "./study.ts";

export type SessionOutcome = "completed" | "ended" | "reset";
export type SessionEventKind =
  | "recommendation_shown" | "recommendation_accepted" | "recommendation_overridden"
  | "paused" | "resumed" | "duration_adjusted" | "mode_changed"
  | "break_offered" | "break_started" | "break_skipped" | "break_completed"
  | "nudge_offered" | "nudge_dismissed" | "restart_offered" | "restart_accepted" | "restart_dismissed"
  | "reset_suggestion_requested" | "reset_suggestion_dismissed";

export interface SessionEvent {
  kind: SessionEventKind;
  at: number;
  seconds?: number;
  mode?: FocusMode;
}

export interface SessionContext {
  id: string;
  plan: SessionPlan;
  condition: StudyCondition;
  taskId?: string;
  taskName?: string;
  checkIn?: CheckIn;
  recommendation?: Recommendation;
}

export interface StudySession extends SessionContext {
  startedAt: number;
  endedAt: number;
  focusSeconds: number;
  breakSeconds: number;
  outcome: SessionOutcome;
  events: SessionEvent[];
  reflection?: string;
  feedback?: Partial<Record<"control" | "interruptions" | "restart", number>>;
}

type Phase = "focus" | "break-ready" | "break" | "done";

export interface SessionClock extends SessionContext {
  phase: Phase;
  startedAt: number;
  endedAt: number | null;
  runningSince: number | null;
  focusMs: number;
  breakMs: number;
  focusTargetMs: number;
  breakTargetMs: number;
  outcome: SessionOutcome | null;
  events: SessionEvent[];
}

export function recordEvent(clock: SessionClock, kind: SessionEventKind, now: number, details: Pick<SessionEvent, "seconds" | "mode"> = {}): SessionClock {
  return { ...clock, events: [...clock.events, { kind, at: now, ...details }] };
}

export function startClock(context: SessionContext, now: number, setupEvents: SessionEvent[] = []): SessionClock {
  return {
    ...context, phase: "focus", startedAt: now, endedAt: null, runningSince: now,
    focusMs: 0, breakMs: 0, focusTargetMs: context.plan.minutes * 60_000,
    breakTargetMs: context.plan.rest * 1_000, outcome: null, events: setupEvents,
  };
}

export function elapsed(clock: SessionClock, now: number): { focusMs: number; breakMs: number } {
  const runningMs = clock.runningSince === null ? 0 : Math.max(0, now - clock.runningSince);
  return {
    focusMs: clock.phase === "focus" ? Math.min(clock.focusMs + runningMs, clock.plan.mode === "timer" ? clock.focusTargetMs : Infinity) : clock.focusMs,
    breakMs: clock.phase === "break" ? Math.min(clock.breakMs + runningMs, clock.breakTargetMs) : clock.breakMs,
  };
}

export function remainingSeconds(clock: SessionClock, now: number): number {
  const time = elapsed(clock, now);
  return Math.ceil((clock.phase === "break" || clock.phase === "break-ready" ? clock.breakTargetMs - time.breakMs : clock.focusTargetMs - time.focusMs) / 1_000);
}

export function finishClock(clock: SessionClock, now: number, outcome: SessionOutcome = "completed"): SessionClock {
  if (clock.phase === "done") return clock;
  return { ...clock, ...elapsed(clock, now), phase: "done", runningSince: null, endedAt: now, outcome };
}

export function advanceClock(clock: SessionClock, now: number): SessionClock {
  if (clock.runningSince === null) return clock;
  const time = elapsed(clock, now);
  if (clock.phase === "focus" && clock.plan.mode === "timer" && time.focusMs >= clock.focusTargetMs) {
    const boundary = clock.runningSince + Math.max(0, clock.focusTargetMs - clock.focusMs);
    if (!clock.breakTargetMs) return finishClock(clock, boundary);
    return recordEvent({ ...clock, ...time, phase: "break-ready", runningSince: null }, "break_offered", boundary);
  }
  if (clock.phase === "break" && time.breakMs >= clock.breakTargetMs) {
    const boundary = clock.runningSince + Math.max(0, clock.breakTargetMs - clock.breakMs);
    return recordEvent(finishClock(clock, boundary), "break_completed", boundary);
  }
  return clock;
}

export function pauseClock(clock: SessionClock, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  if (updated.runningSince === null) return updated;
  return recordEvent({ ...updated, ...elapsed(updated, now), runningSince: null }, "paused", now);
}

export function resumeClock(clock: SessionClock, now: number): SessionClock {
  if (clock.runningSince !== null || clock.phase === "done") return clock;
  const startsBreak = clock.phase === "break-ready";
  return recordEvent({ ...clock, runningSince: now, phase: startsBreak ? "break" : clock.phase }, startsBreak ? "break_started" : "resumed", now);
}

export function adjustClock(clock: SessionClock, seconds: number, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  if (updated.phase === "done" || clock.plan.mode !== "timer") return updated;
  const time = elapsed(updated, now);
  const field = updated.phase === "focus" ? "focusTargetMs" : "breakTargetMs";
  const measured = updated.phase === "focus" ? time.focusMs : time.breakMs;
  const target = Math.max(measured, Math.min(180 * 60_000, updated[field] + seconds * 1_000));
  if (target === updated[field]) return updated;
  const adjusted = recordEvent({
    ...updated, ...time, [field]: target,
    runningSince: updated.runningSince === null ? null : now,
  }, "duration_adjusted", now, { seconds: (target - updated[field]) / 1_000 });
  if (target === measured && adjusted.phase === "break-ready") return skipBreak(adjusted, now);
  return advanceClock(adjusted, now);
}

export function skipBreak(clock: SessionClock, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  if (updated.phase !== "break-ready" && updated.phase !== "break") return updated;
  return finishClock(recordEvent(updated, "break_skipped", now), now);
}

export function endClock(clock: SessionClock, now: number, outcome: SessionOutcome): SessionClock {
  const updated = advanceClock(clock, now);
  return finishClock(updated, now, outcome);
}

export function completedSession(clock: SessionClock): StudySession | null {
  if (clock.endedAt === null || clock.outcome === null) return null;
  const { id, plan, condition, taskId, taskName, checkIn, recommendation, startedAt, endedAt, focusMs, breakMs, outcome, events } = clock;
  return { id, plan, condition, taskId, taskName, checkIn, recommendation, startedAt, endedAt, focusSeconds: Math.floor(focusMs / 1_000), breakSeconds: Math.floor(breakMs / 1_000), outcome, events };
}
