import { DEFAULT_PROFILE } from "./study.ts";
import type { InterruptionTolerance, ReminderTone, StudyCondition, StudyProfile, TransitionStyle } from "./study.ts";
import type { SessionContext, StudySession } from "./session.ts";
import { SESSION_EVENT_KINDS } from "./session.ts";

export type StudyStart = Pick<SessionContext, "taskId" | "taskName" | "checkpoint" | "startingCue">;

export interface ScheduledTask {
  id: string;
  text: string;
  completed: boolean;
  duration: number;
}

export type Atmosphere = "rain" | "cafe" | "forest" | "space" | "minimal";

export interface Preferences {
  onboardingComplete: boolean;
  profile: StudyProfile;
  reminderTone: ReminderTone;
  remindersEnabled: boolean;
  interruptions: InterruptionTolerance;
  transitionStyle: TransitionStyle;
  customTransitionTime: number;
  isDark: boolean;
  atmosphere: Atmosphere;
  condition: StudyCondition;
  researchConsent: boolean;
  dismissedExperimentSessionId?: string;
}

export interface TransitionRecord {
  id: string;
  offeredSeconds: number;
  elapsedSeconds: number;
  outcome: "finished" | "skipped";
  condition: StudyCondition;
}

export interface HavenData {
  version: 1;
  preferences: Preferences;
  tasks: ScheduledTask[];
  sessions: StudySession[];
  transitions: TransitionRecord[];
}

export const STORAGE_KEY = "haven.study-data.v1";

export function emptyData(): HavenData {
  return {
    version: 1,
    preferences: {
      onboardingComplete: false, profile: { ...DEFAULT_PROFILE }, reminderTone: null, remindersEnabled: true,
      interruptions: "normal", transitionStyle: null, customTransitionTime: 60, isDark: true, atmosphere: "rain",
      condition: "adaptive", researchConsent: false,
    },
    tasks: [], sessions: [], transitions: [],
  };
}

export function readSnapshot(raw: unknown): HavenData {
  if (!raw || typeof raw !== "object") throw new Error("Invalid Haven data.");
  const data = raw as Partial<HavenData>;
  if (data.version !== 1 || !data.preferences?.profile || !Array.isArray(data.tasks) || !Array.isArray(data.sessions) || !Array.isArray(data.transitions)) {
    throw new Error("This Haven data format could not be read.");
  }
  if (data.tasks.some((task) => !task || typeof task.id !== "string" || typeof task.text !== "string" || typeof task.completed !== "boolean" || !Number.isFinite(task.duration))
    || data.sessions.some((session) => !session || typeof session.id !== "string" || !session.plan || !["timer", "flow", "chill"].includes(session.plan.mode)
      || !Number.isFinite(session.focusSeconds) || !Number.isFinite(session.breakSeconds) || !Number.isFinite(session.startedAt)
      || !Number.isFinite(session.endedAt) || !Number.isFinite(new Date(session.startedAt).getTime())
      || !Array.isArray(session.events) || session.events.some((event) => !event || !SESSION_EVENT_KINDS.includes(event.kind))
      || [session.taskName, session.checkpoint, session.breakNote, session.startingCue, session.reflection]
        .some((value) => value != null && typeof value !== "string"))) {
    throw new Error("Some Haven records could not be read.");
  }
  const defaults = emptyData().preferences;
  return { ...data, version: 1, preferences: { ...defaults, ...data.preferences, profile: { ...defaults.profile, ...data.preferences.profile } } } as HavenData;
}

export function addSession(data: HavenData, session: StudySession): HavenData {
  if (data.sessions.some(({ id }) => id === session.id)) return data;
  return { ...data, sessions: [session, ...data.sessions] };
}

export function pickUpLastTask(data: HavenData): StudyStart | undefined {
  const last = [...data.sessions].sort((first, second) => second.endedAt - first.endedAt)[0];
  if (last && !last.checkpointReached && last.outcome !== "reset"
    && !data.tasks.some((task) => task.id === last.taskId && task.completed)) {
    const startingCue = last.breakNote || last.startingCue;
    if (last.taskName || last.checkpoint || startingCue) {
      return { taskId: last.taskId, taskName: last.taskName, checkpoint: last.checkpoint, startingCue };
    }
  }
  const next = data.tasks.find((task) => !task.completed);
  return next ? { taskId: next.id, taskName: next.text } : undefined;
}

export function setSavedCue(data: HavenData, id: string, saved: boolean): HavenData {
  return {
    ...data,
    sessions: data.sessions.map((session) => session.id === id && session.breakNote ? { ...session, cueSaved: saved } : session),
  };
}

export function studyTotals(sessions: StudySession[]) {
  return sessions.reduce((totals, session) => {
    totals.focusSeconds += session.focusSeconds;
    totals.breakSeconds += session.breakSeconds;
    totals.modes[session.plan.mode]++;
    return totals;
  }, { focusSeconds: 0, breakSeconds: 0, modes: { timer: 0, flow: 0, chill: 0 } });
}

export function restartExperiment(data: HavenData): StudySession["experiment"] {
  const reflection = [...data.sessions].sort((a, b) => b.endedAt - a.endedAt)
    .find((session) => session.feedback?.restart != null);
  if (!reflection || (reflection.feedback?.restart ?? 5) > 2
    || data.preferences.dismissedExperimentSessionId === reflection.id
    || data.sessions.some((session) => session.experimentTried && session.experiment?.sourceSessionId === reflection.id)) {
    return undefined;
  }
  return { kind: "leave-next-step", sourceSessionId: reflection.id };
}

export function researchExport(data: HavenData) {
  if (!data.preferences.researchConsent) throw new Error("Research export requires opt-in.");
  const sessions = [...data.sessions].sort((left, right) => left.startedAt - right.startedAt);
  return {
    schemaVersion: 2,
    sessions: sessions.map((session, index) => ({
      session: index + 1,
      condition: session.condition,
      recommendedMode: session.recommendation?.mode ?? null,
      ruleVersion: session.recommendation?.version ?? null,
      setup: session.recommendation ? "recommended" : "manual",
      mode: session.plan.mode,
      plannedMinutes: session.plan.minutes,
      plannedBreakSeconds: session.plan.rest,
      focusSeconds: session.focusSeconds,
      breakSeconds: session.breakSeconds,
      outcome: session.outcome,
      context: session.studyContext === "together" ? "together" : null,
      checkpointReached: session.checkpoint ? !!session.checkpointReached : null,
      experiment: session.experiment?.kind === "leave-next-step" ? "leave-next-step" : null,
      experimentTried: session.experiment ? !!session.experimentTried : null,
      experimentHelpful: session.experimentHelpful ?? null,
      restartDelaySeconds: session.events.flatMap(({ kind, seconds }) =>
        kind === "focus_resumed_after_break" && typeof seconds === "number" ? [seconds] : []),
      feedback: session.feedback ? {
        control: session.feedback.control,
        interruptions: session.feedback.interruptions,
        restart: session.feedback.restart,
      } : null,
      counts: session.events.reduce<Partial<Record<StudySession["events"][number]["kind"], number>>>((counts, event) => {
        counts[event.kind] = (counts[event.kind] ?? 0) + 1;
        return counts;
      }, {}),
    })),
    transitions: data.transitions.map(({ offeredSeconds, elapsedSeconds, outcome, condition }) => ({ offeredSeconds, elapsedSeconds, outcome, condition })),
  };
}
