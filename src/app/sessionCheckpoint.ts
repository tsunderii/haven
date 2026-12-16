import type { SessionClock } from "./session";

const KEY = "haven.active-session.v1";

export function readSessionCheckpoint(): SessionClock | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const clock = JSON.parse(raw) as SessionClock | null;
    if (!clock || typeof clock.id !== "string" || !["timer", "flow", "chill"].includes(clock.plan?.mode)
      || !["focus", "break-ready", "break", "return", "done"].includes(clock.phase)
      || !Number.isFinite(clock.startedAt) || !Number.isFinite(clock.focusTargetMs)
      || !Number.isFinite(clock.breakTargetMs) || !Number.isFinite(clock.focusMs)
      || !Number.isFinite(clock.breakMs) || !Number.isFinite(clock.breakBaseMs)
      || !(clock.runningSince === null || Number.isFinite(clock.runningSince))
      || !Array.isArray(clock.events)) return null;
    return clock;
  } catch {
    return null;
  }
}

export function writeSessionCheckpoint(clock: SessionClock | null): boolean {
  try {
    if (clock) sessionStorage.setItem(KEY, JSON.stringify(clock));
    else sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
