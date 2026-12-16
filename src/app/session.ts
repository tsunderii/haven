import type { CheckIn, FocusMode, Recommendation, SessionPlan, StudyCondition } from "./study.ts";

export type SessionOutcome = "completed" | "ended" | "reset";
export const SESSION_EVENT_KINDS = [
  "recommendation_shown", "recommendation_accepted", "recommendation_overridden",
  "paused", "resumed", "duration_adjusted", "mode_changed", "focus_target_reached", "focus_extended",
  "break_offered", "break_started", "break_skipped", "break_completed", "focus_resumed_after_break",
  "nudge_offered", "nudge_dismissed", "restart_offered", "restart_accepted", "restart_dismissed",
  "reset_suggestion_requested", "reset_suggestion_dismissed",
] as const;
export type SessionEventKind = typeof SESSION_EVENT_KINDS[number];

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
  studyContext?: "together";
  checkpoint?: string;
  startingCue?: string;
  experiment?: { kind: "leave-next-step"; sourceSessionId: string };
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
  breakNote?: string;
  cueSaved?: boolean;
  checkpointReached?: boolean;
  experimentTried?: boolean;
  experimentHelpful?: boolean;
}

type Phase = "focus" | "break-ready" | "break" | "return" | "done";

export const FOCUS_EXTENSION_SECONDS = 5 * 60;
export const OPTIONAL_BREAK_SECONDS = 3 * 60;

export interface SessionClock extends SessionContext {
  phase: Phase;
  startedAt: number;
  endedAt: number | null;
  runningSince: number | null;
  focusMs: number;
  breakMs: number;
  breakBaseMs: number;
  focusTargetMs: number;
  breakTargetMs: number;
  breakEndedAt: number | null;
  breakNote?: string;
  checkpointReached?: boolean;
  experimentTried?: boolean;
  outcome: SessionOutcome | null;
  events: SessionEvent[];
}

export function recordEvent(clock: SessionClock, kind: SessionEventKind, now: number, details: Pick<SessionEvent, "seconds" | "mode"> = {}): SessionClock {
  return { ...clock, events: [...clock.events, { kind, at: now, ...details }] };
}

export function startClock(context: SessionContext, now: number, setupEvents: SessionEvent[] = []): SessionClock {
  return {
    ...context, phase: "focus", startedAt: now, endedAt: null, runningSince: now,
    focusMs: 0, breakMs: 0, breakBaseMs: 0, focusTargetMs: context.plan.minutes * 60_000,
    breakTargetMs: (context.plan.rest || OPTIONAL_BREAK_SECONDS) * 1_000,
    breakEndedAt: null, outcome: null, events: setupEvents,
  };
}

export function elapsed(clock: SessionClock, now: number): { focusMs: number; breakMs: number } {
  const runningMs = clock.runningSince === null ? 0 : Math.max(0, now - clock.runningSince);
  return {
    focusMs: clock.phase === "focus" ? Math.min(clock.focusMs + runningMs, clock.plan.mode === "timer" ? clock.focusTargetMs : Infinity) : clock.focusMs,
    breakMs: clock.phase === "break" ? Math.min(clock.breakMs + runningMs, clock.breakBaseMs + clock.breakTargetMs) : clock.breakMs,
  };
}

export function remainingSeconds(clock: SessionClock, now: number): number {
  const time = elapsed(clock, now);
  return Math.max(0, Math.ceil((clock.phase === "break"
    ? clock.breakBaseMs + clock.breakTargetMs - time.breakMs
    : clock.focusTargetMs - time.focusMs) / 1_000));
}

function finishClock(clock: SessionClock, now: number, outcome: SessionOutcome = "completed"): SessionClock {
  if (clock.phase === "done") return clock;
  return { ...clock, ...elapsed(clock, now), phase: "done", runningSince: null, endedAt: now, outcome };
}

function reachFocusTarget(clock: SessionClock, at: number): SessionClock {
  const waiting: SessionClock = { ...clock, phase: "break-ready", runningSince: null };
  return recordEvent(recordEvent(waiting, "focus_target_reached", at), "break_offered", at);
}

function finishBreak(clock: SessionClock, now: number, kind: "break_completed" | "break_skipped"): SessionClock {
  return recordEvent({
    ...clock, ...elapsed(clock, now), phase: "return", runningSince: null, breakEndedAt: now,
  }, kind, now);
}

export function advanceClock(clock: SessionClock, now: number): SessionClock {
  if (clock.runningSince === null) return clock;
  const time = elapsed(clock, now);
  if (clock.phase === "focus" && clock.plan.mode === "timer" && time.focusMs >= clock.focusTargetMs) {
    const boundary = clock.runningSince + Math.max(0, clock.focusTargetMs - clock.focusMs);
    return reachFocusTarget({ ...clock, ...time }, boundary);
  }
  if (clock.phase === "break" && time.breakMs >= clock.breakBaseMs + clock.breakTargetMs) {
    const boundary = clock.runningSince + Math.max(0, clock.breakBaseMs + clock.breakTargetMs - clock.breakMs);
    return finishBreak(clock, boundary, "break_completed");
  }
  return clock;
}

export function pauseClock(clock: SessionClock, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  if (updated.runningSince === null) return updated;
  return recordEvent({ ...updated, ...elapsed(updated, now), runningSince: null }, "paused", now);
}

export function resumeClock(clock: SessionClock, now: number): SessionClock {
  if (clock.runningSince !== null || (clock.phase !== "focus" && clock.phase !== "break")) return clock;
  return recordEvent({ ...clock, runningSince: now }, "resumed", now);
}

export function offerBreak(clock: SessionClock, now: number): SessionClock {
  const current = advanceClock(clock, now);
  if (current.phase !== "focus") return current;
  return recordEvent({ ...current, ...elapsed(current, now), phase: "break-ready", runningSince: null }, "break_offered", now);
}

export function startBreak(clock: SessionClock, now: number): SessionClock {
  if (clock.phase !== "break-ready") return clock;
  return recordEvent({ ...clock, phase: "break", runningSince: now, breakBaseMs: clock.breakMs }, "break_started", now);
}

export function keepWorking(clock: SessionClock, now: number): SessionClock {
  if (clock.phase !== "break-ready" && clock.phase !== "return") return clock;
  let next: SessionClock = { ...clock, phase: "focus", runningSince: now, breakEndedAt: null };
  if (clock.breakEndedAt !== null) {
    const seconds = Math.max(0, Math.floor((now - clock.breakEndedAt) / 1_000));
    next = recordEvent(next, "focus_resumed_after_break", now, { seconds });
    if (clock.experiment && clock.breakNote?.trim()) next = { ...next, experimentTried: true };
  }
  if (clock.plan.mode === "timer" && clock.focusMs >= clock.focusTargetMs) {
    return recordEvent({ ...next, focusTargetMs: clock.focusMs + FOCUS_EXTENSION_SECONDS * 1_000 }, "focus_extended", now, { seconds: FOCUS_EXTENSION_SECONDS });
  }
  return next;
}

export function adjustClock(clock: SessionClock, seconds: number, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  if ((updated.phase !== "focus" && updated.phase !== "break") || clock.plan.mode !== "timer") return updated;
  const time = elapsed(updated, now);
  const field = updated.phase === "focus" ? "focusTargetMs" : "breakTargetMs";
  const measured = updated.phase === "focus" ? time.focusMs : time.breakMs - updated.breakBaseMs;
  const target = Math.max(measured, Math.min(measured + 180 * 60_000, updated[field] + seconds * 1_000));
  if (target === updated[field]) return updated;
  const adjusted = recordEvent({
    ...updated, ...time, [field]: target,
    runningSince: updated.runningSince === null ? null : now,
  }, "duration_adjusted", now, { seconds: (target - updated[field]) / 1_000 });
  if (target === measured) return adjusted.phase === "focus" ? reachFocusTarget(adjusted, now) : finishBreak(adjusted, now, "break_completed");
  return advanceClock(adjusted, now);
}

export function skipBreak(clock: SessionClock, now: number): SessionClock {
  const updated = advanceClock(clock, now);
  return updated.phase === "break" ? finishBreak(updated, now, "break_skipped") : updated;
}

export function endClock(clock: SessionClock, now: number, outcome: SessionOutcome, checkpointReached = false): SessionClock {
  const updated = advanceClock(clock, now);
  return finishClock(checkpointReached ? { ...updated, checkpointReached: true } : updated, now, outcome);
}

export function completedSession(clock: SessionClock): StudySession | null {
  if (clock.endedAt === null || clock.outcome === null) return null;
  const { id, plan, condition, taskId, taskName, checkIn, recommendation, startedAt, endedAt, focusMs, breakMs, outcome, events,
    studyContext, checkpoint, startingCue, experiment, breakNote, checkpointReached, experimentTried } = clock;
  return { id, plan, condition, taskId, taskName, checkIn, recommendation, startedAt, endedAt, focusSeconds: Math.floor(focusMs / 1_000), breakSeconds: Math.floor(breakMs / 1_000),
    outcome, events, studyContext, checkpoint, startingCue, experiment, breakNote: breakNote?.trim() || undefined, checkpointReached, experimentTried };
}
