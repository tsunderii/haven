import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Play, Pause, RotateCcw, Settings, Moon, Sun, Coffee, Clock, Brain, Sparkles,
  ChevronRight, Plus, Minus, Check, X, Calendar, Headphones, ListTodo, CheckCircle2,
  Circle, History, House, Square, Leaf,
} from "lucide-react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import {
  DEFAULT_CHECK_IN, HABITS, CHALLENGES, PREFERENCES, TASK_TYPES, ENERGY_LEVELS,
  INTENTIONS, DIFFICULTIES, MOTIVATIONS, URGENCIES, makePlan, suggestMode, recommend,
  modeNudge, transitionSeconds, validMinutes,
} from "./study";
import type {
  CheckIn, FocusMode, Recommendation, SessionPlan, StudyProfile, StudyCondition,
} from "./study";
import {
  adjustClock, advanceClock, completedSession, elapsed, endClock, keepWorking, offerBreak, pauseClock,
  recordEvent, remainingSeconds, resumeClock, skipBreak, startBreak, startClock,
} from "./session";
import type { SessionClock, SessionContext, SessionEvent } from "./session";
import { addSession, restartExperiment } from "./data";
import { readSessionCheckpoint, writeSessionCheckpoint } from "./sessionCheckpoint";
import type { Atmosphere, Preferences, ScheduledTask, StudyStart } from "./data";
import { hasSavedSession, useHavenData } from "./useHavenData";
import { HistoryView } from "./HistoryView";
import { CloudSettings } from "./CloudSettings";
import { SampleSession } from "./SampleSession";
import { StudyHome } from "./StudyHome";
import { fieldClass, focusRing, panelClass, primaryButton, secondaryButton } from "./studyStyles";

type OnboardingScreen = 1 | 2 | 3 | 4 | 5;
type ProductivityMode = FocusMode | "today" | "setup" | "schedule" | "preferences" | "history";

const ATMOSPHERES: Record<Atmosphere, string> = {
  rain: "Rainy window", cafe: "Cozy café", forest: "Woodland", space: "Night sky", minimal: "Off",
};
const ATMOSPHERE_GRADIENTS: Record<Atmosphere, string> = {
  rain: "from-slate-900/30 via-blue-900/20 to-slate-800/30",
  cafe: "from-amber-900/20 via-orange-800/10 to-yellow-900/20",
  forest: "from-emerald-900/20 via-green-900/10 to-teal-900/20",
  space: "from-indigo-900/20 via-purple-900/10 to-blue-900/30",
  minimal: "",
};

const MODE_DETAILS = {
  timer: { label: "Timer", icon: Clock, description: "A Pomodoro-style countdown with an optional break." },
  flow: { label: "Flow", icon: Brain, description: "Count up and stop at a natural pause." },
  chill: { label: "Chill", icon: Headphones, description: "A quiet, low-pressure space at your own pace." },
};
const FOCUS_MODES: FocusMode[] = ["timer", "flow", "chill"];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-sm font-medium"><span>{label}</span>{children}</label>;
}

function ChoiceField<T extends string>({ label, options, value, onChange, optional = false }: {
  label: string; options: Record<T, string>; value: T | ""; onChange: (value: T | "") => void; optional?: boolean;
}) {
  return (
    <Field label={label}>
      <select className={fieldClass} value={value} onChange={(event) => onChange(event.target.value as T | "")}>
        {optional && <option value="">No preference yet</option>}
        {(Object.keys(options) as T[]).map((key) => <option key={key} value={key}>{options[key]}</option>)}
      </select>
    </Field>
  );
}

function StudyProfileFields({ profile, onChange }: { profile: StudyProfile; onChange: (profile: StudyProfile) => void }) {
  return (
    <div className="grid gap-4">
      <ChoiceField label="How do you usually study?" options={HABITS} value={profile.habit} onChange={(habit) => onChange({ ...profile, habit })} optional />
      <ChoiceField label="What tends to get in the way?" options={CHALLENGES} value={profile.challenge} onChange={(challenge) => onChange({ ...profile, challenge })} optional />
      <ChoiceField label="What kind of support feels right?" options={PREFERENCES} value={profile.preference} onChange={(preference) => onChange({ ...profile, preference })} optional />
    </div>
  );
}

export default function App() {
  const { data, update, storageMessage } = useHavenData();
  const { preferences, tasks: todoItems } = data;
  const {
    onboardingComplete, profile, reminderTone, transitionStyle, customTransitionTime,
    isDark, atmosphere, interruptions, remindersEnabled, condition,
  } = preferences;
  const setPreference = <Key extends keyof Preferences>(key: Key, value: Preferences[Key]) => {
    void update((saved) => ({ ...saved, preferences: { ...saved.preferences, [key]: value } }));
  };

  const [currentScreen, setCurrentScreen] = useState<OnboardingScreen>(1);
  const [sampleOpen, setSampleOpen] = useState(() => new URLSearchParams(location.search).get("demo") === "1");
  const [onboardingSuggestion, setOnboardingSuggestion] = useState(false);
  const [newTodoText, setNewTodoText] = useState("");
  const [newTodoDuration, setNewTodoDuration] = useState(30);
  const [transition, setTransition] = useState<{
    id: string; completed: string; next: string; seconds: number; endsAt: number; condition: StudyCondition;
  } | null>(null);
  const transitionRef = useRef(transition);
  const transitionDialog = useRef<HTMLDialogElement>(null);
  const [recovered] = useState(readSessionCheckpoint);
  const [clock, setClock] = useState<SessionClock | null>(() =>
    recovered?.phase === "done" || data.sessions.some(({ id }) => id === recovered?.id) ? null : recovered);
  const [currentView, setCurrentView] = useState<ProductivityMode>(clock?.plan.mode ?? "today");
  const clockRef = useRef(clock);
  const [now, setNow] = useState(Date.now);
  const [idleMinutes, setIdleMinutes] = useState(recovered?.plan.mode === "timer" ? recovered.plan.minutes : 25);
  const [idleRest, setIdleRest] = useState<number | null>(recovered?.plan.mode === "timer" ? recovered.plan.rest : null);
  const [notice, setNotice] = useState("");
  const [checkpointWarning, setCheckpointWarning] = useState(false);
  const [checkpoint, setCheckpoint] = useState("");
  const [startingCue, setStartingCue] = useState("");
  const [experiment, setExperiment] = useState<SessionContext["experiment"]>();
  const recoveredCompletion = useRef(recovered?.phase === "done" ? recovered : null);
  const [taskName, setTaskName] = useState("");
  const [checkIn, setCheckIn] = useState<CheckIn>(DEFAULT_CHECK_IN);
  const [setupStep, setSetupStep] = useState<"check-in" | "review" | "manual">(condition === "manual" ? "manual" : "check-in");
  const [plan, setPlan] = useState<SessionPlan | null>(() => condition === "manual" ? { mode: "timer", minutes: DEFAULT_CHECK_IN.minutes, rest: 0 } : null);
  const [suggestion, setSuggestion] = useState<Recommendation | null>(null);
  const [recommendedAt, setRecommendedAt] = useState<number | null>(null);
  const [scheduledTask, setScheduledTask] = useState<ScheduledTask | null>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const requestedHeadingFocus = useRef(false);

  const active = clock?.plan.mode === currentView ? clock : null;
  const activePlan = active?.plan;
  const isRunning = !!active && active.runningSince !== null;
  const workDuration = activePlan?.minutes ?? idleMinutes;
  const timeRemaining = active ? remainingSeconds(active, now) : idleMinutes * 60;
  const elapsedSeconds = active ? Math.floor(elapsed(active, now).focusMs / 1_000) : 0;
  const transitionCountdown = transition ? Math.ceil(Math.max(0, transition.endsAt - now) / 1_000) : 0;
  const nextExperiment = condition === "adaptive" && checkIn.context !== "together" ? restartExperiment(data) : undefined;
  const showNudge = active?.phase === "focus" && active.studyContext !== "together" && remindersEnabled && interruptions !== "low"
    && active.events.some(({ kind }) => kind === "nudge_offered") && !active.events.some(({ kind }) => kind === "nudge_dismissed");
  const lastResetEvent = active?.events.slice().reverse().find(({ kind }) => kind === "reset_suggestion_requested" || kind === "reset_suggestion_dismissed");
  const showResetSuggestion = lastResetEvent?.kind === "reset_suggestion_requested";

  function saveClock(next: SessionClock | null) {
    setCheckpointWarning(!writeSessionCheckpoint(next));
    const finished = next && completedSession(next);
    if (finished) {
      void update((saved) => addSession(saved, finished)).then(() => {
        const stored = readSessionCheckpoint();
        if (stored?.id === finished.id && stored.phase === "done" && hasSavedSession(finished.id)) writeSessionCheckpoint(null);
      });
      setNotice(finished.outcome === "reset" ? "Session reset. Time so far was saved." : "Session saved to History.");
    }
    clockRef.current = finished ? null : next;
    setClock(clockRef.current);
  }

  useEffect(() => {
    const stored = recoveredCompletion.current;
    if (!stored) return;
    recoveredCompletion.current = null;
    saveClock(stored);
  }, [update]);

  useEffect(() => {
    if (clock && data.sessions.some(({ id }) => id === clock.id)) {
      writeSessionCheckpoint(null);
      clockRef.current = null;
      setClock(null);
    }
  }, [clock, data.sessions]);

  function changeClock(change: (current: SessionClock, timestamp: number) => SessionClock) {
    const current = clockRef.current;
    if (!current) return;
    const timestamp = Date.now();
    const next = change(current, timestamp);
    if (next !== current) saveClock(next);
    setNow(timestamp);
  }

  const pauseSession = () => changeClock((current, timestamp) => pauseClock(current, timestamp));

  function navigate(view: ProductivityMode) {
    pauseSession();
    requestedHeadingFocus.current = true;
    setCurrentView(view);
    setNotice("");
  }

  function openCheckIn(item?: ScheduledTask, seed?: StudyStart) {
    navigate("setup");
    setScheduledTask(item ?? null);
    setTaskName(item?.text ?? seed?.taskName ?? "");
    setCheckpoint(seed?.checkpoint ?? "");
    setStartingCue(seed?.startingCue ?? "");
    setExperiment(undefined);
    const input = { ...DEFAULT_CHECK_IN, minutes: item?.duration ?? DEFAULT_CHECK_IN.minutes };
    setCheckIn(input);
    setSetupStep(condition === "manual" ? "manual" : "check-in");
    setPlan(condition === "manual" ? { mode: "timer", minutes: input.minutes, rest: 0 } : null);
    setSuggestion(null);
    setRecommendedAt(null);
    if (currentView === "setup" && setupStep === (condition === "manual" ? "manual" : "check-in")) {
      stepHeading.current?.focus();
      requestedHeadingFocus.current = false;
    }
  }

  function closeSample() {
    const url = new URL(location.href);
    if (url.searchParams.has("demo")) {
      url.searchParams.delete("demo");
      history.replaceState(history.state, "", url);
    }
    setSampleOpen(false);
  }

  function openPlan(step: "review" | "manual") {
    requestedHeadingFocus.current = true;
    const result = step === "review" ? recommend(profile, checkIn, transitionStyle, customTransitionTime) : null;
    setSuggestion(result);
    setRecommendedAt(result ? Date.now() : null);
    setPlan(result?.plan ?? { mode: "timer", minutes: validMinutes(checkIn.minutes), rest: 0 });
    setSetupStep(step);
  }

  function startNewSession(context: Omit<SessionContext, "id">, events: SessionEvent[] = []) {
    const timestamp = Date.now();
    const previous = clockRef.current;
    if (previous) saveClock(endClock(previous, timestamp, "ended"));
    setNotice("");
    setNow(timestamp);
    saveClock(startClock({ ...context, id: crypto.randomUUID() }, timestamp, events));
    requestedHeadingFocus.current = true;
    setCurrentView(context.plan.mode);
  }

  function launchPlan(nextPlan: SessionPlan) {
    const recommendation = setupStep === "review" ? suggestion ?? undefined : undefined;
    const timestamp = Date.now();
    const events: SessionEvent[] = [];
    if (recommendation) {
      const changed = nextPlan.mode !== recommendation.mode || nextPlan.minutes !== recommendation.plan.minutes || nextPlan.rest !== recommendation.plan.rest;
      events.push({ kind: "recommendation_shown", at: recommendedAt ?? timestamp, mode: recommendation.mode });
      events.push({ kind: changed ? "recommendation_overridden" : "recommendation_accepted", at: timestamp, mode: nextPlan.mode });
      if (nextPlan.mode !== recommendation.mode) events.push({ kind: "mode_changed", at: timestamp, mode: nextPlan.mode });
    }
    if (nextPlan.mode === "timer") {
      setIdleMinutes(nextPlan.minutes);
      setIdleRest(nextPlan.rest);
    }
    startNewSession({
      plan: nextPlan, condition,
      taskId: scheduledTask?.id, taskName: taskName.trim() || undefined,
      checkIn: recommendation ? checkIn : undefined, recommendation,
      checkpoint: checkpoint.trim() || undefined, studyContext: checkIn.context, experiment,
      startingCue: startingCue.trim() || undefined,
    }, events);
  }

  function startSession(mode: FocusMode) {
    if (clockRef.current?.plan.mode === mode) {
      changeClock(resumeClock);
      return;
    }
    startNewSession({
      plan: { mode, minutes: mode === "timer" ? idleMinutes : 20, rest: mode === "timer" ? idleRest ?? transitionSeconds(transitionStyle, idleMinutes, customTransitionTime, 300) : 0 },
      condition,
    });
  }

  function adjustTime(deltaMinutes: number) {
    if (active) changeClock((current, timestamp) => adjustClock(current, deltaMinutes * 60, timestamp));
    else setIdleMinutes((minutes) => Math.max(1, Math.min(180, minutes + deltaMinutes)));
  }

  function formatTime(seconds: number) {
    return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  }

  useEffect(() => {
    if (clock?.runningSince == null && !transition) return;
    const tick = () => {
      const timestamp = Date.now();
      setNow(timestamp);
      const current = clockRef.current;
      if (current?.runningSince != null) {
        let next = advanceClock(current, timestamp);
        const allowNudge = next.condition === "adaptive" && next.studyContext !== "together"
          && remindersEnabled && interruptions !== "low" && next.plan.layout !== "minimal";
        if (next.phase === "focus" && next.plan.mode !== "timer" && allowNudge
          && elapsed(next, timestamp).focusMs >= next.focusTargetMs && !next.events.some(({ kind }) => kind === "nudge_offered")) {
          next = recordEvent(next, "nudge_offered", timestamp);
        }
        if (next !== current) saveClock(next);
      }
      const offered = transitionRef.current;
      if (offered && timestamp >= offered.endsAt) endTransition("finished");
    };
    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [clock?.runningSince, transition, remindersEnabled, interruptions, update]);

  useEffect(() => {
    if (!clock) {
      document.title = "Haven · A space to focus";
      return;
    }
    const mode = MODE_DETAILS[clock.plan.mode].label;
    if (clock.phase === "break-ready") document.title = "Break options · Haven";
    else if (clock.phase === "return") document.title = "Ready to resume · Haven";
    else {
      const countsDown = clock.phase === "break" || clock.plan.mode === "timer";
      const seconds = countsDown ? remainingSeconds(clock, now) : Math.floor(elapsed(clock, now).focusMs / 1_000);
      const prefix = clock.runningSince === null ? "Paused · " : "";
      document.title = `${prefix}${formatTime(seconds)} · ${clock.phase === "break" ? "Break" : mode} · Haven`;
    }
  }, [clock, now]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDark]);

  useEffect(() => {
    if (!requestedHeadingFocus.current || !stepHeading.current) return;
    stepHeading.current.focus();
    requestedHeadingFocus.current = false;
  }, [currentView, setupStep, currentScreen, onboardingSuggestion, onboardingComplete]);

  const NAV_TABS = [
    { id: "today", label: "Today", icon: House },
    { id: "setup", label: condition === "manual" ? "New session" : "Check-in", icon: Sparkles },
    { id: "schedule", label: "Schedule", icon: Calendar },
    { id: "chill", label: "Chill Mode", icon: Headphones },
    { id: "flow", label: "Flow Mode", icon: Brain },
    { id: "timer", label: "Timer Mode", icon: Clock },
    { id: "history", label: "History", icon: History },
  ] as const;

  useEffect(() => {
    if (transition) transitionDialog.current?.showModal();
    else transitionDialog.current?.close();
  }, [transition]);

  function nextScreen() {
    if (currentScreen < 5) {
      requestedHeadingFocus.current = true;
      setCurrentScreen((previous) => (previous + 1) as OnboardingScreen);
    }
  }

  function getTransitionDuration(duration: number) {
    return transitionSeconds(transitionStyle, duration, customTransitionTime);
  }

  function endTransition(outcome: "finished" | "skipped") {
    const offered = transitionRef.current;
    if (!offered) return;
    transitionRef.current = null;
    setTransition(null);
    void update((saved) => ({
      ...saved,
      transitions: [...saved.transitions, {
        id: offered.id, offeredSeconds: offered.seconds,
        elapsedSeconds: Math.max(0, Math.min(offered.seconds, Math.floor((Date.now() - offered.endsAt) / 1_000 + offered.seconds))),
        outcome, condition: offered.condition,
      }],
    }));
  }

  async function handleTaskComplete(taskId: string) {
    const index = todoItems.findIndex(({ id }) => id === taskId);
    const task = todoItems[index];
    if (!task) return;
    const saved = await update((previous) => ({
      ...previous,
      tasks: previous.tasks.map((item) => item.id === taskId ? { ...item, completed: !task.completed } : item),
    }));
    const savedIndex = saved.tasks.findIndex(({ id }) => id === taskId);
    const next = saved.tasks.slice(savedIndex + 1).find((item) => !item.completed);
    if (savedIndex >= 0 && !task.completed && next && transitionStyle && transitionStyle !== "none"
      && !transitionRef.current && clockRef.current?.studyContext !== "together") {
      const seconds = getTransitionDuration(task.duration);
      const timestamp = Date.now();
      const offer = { id: crypto.randomUUID(), completed: task.text, next: next.text, seconds, endsAt: timestamp + seconds * 1_000, condition };
      pauseSession();
      setNow(timestamp);
      transitionRef.current = offer;
      setTransition(offer);
    }
  }

  function addTodoItem() {
    const text = newTodoText.trim();
    if (!text) return;
    const task = { id: crypto.randomUUID(), text, completed: false, duration: newTodoDuration };
    void update((saved) => ({ ...saved, tasks: [...saved.tasks, task] }));
    setNewTodoText("");
    setNewTodoDuration(30);
  }

  function updateTodoDuration(id: string, duration: number) {
    void update((saved) => ({
      ...saved, tasks: saved.tasks.map((task) => task.id === id ? { ...task, duration } : task),
    }));
  }

  function removeTodoItem(id: string) {
    void update((saved) => ({ ...saved, tasks: saved.tasks.filter((task) => task.id !== id) }));
  }

  function completeOnboarding() {
    if (todoItems.length > 0) navigate("schedule");
    else openCheckIn();
    setPreference("onboardingComplete", true);
  }

  const getTotalScheduledTime = (): number => {
    return todoItems.reduce((total, item) => total + (item.completed ? 0 : item.duration), 0);
  };

  const reminderPreview = modeNudge("flow", reminderTone);
  function finishSession(reached = false) {
    changeClock((clock, time) => {
      const current = advanceClock(clock, time);
      const finishedFocus = current.events.some(({ kind }) => kind === "focus_target_reached");
      const outcome = current.plan.mode === "timer" && !finishedFocus && !reached ? "ended" : "completed";
      return endClock(current, time, outcome, reached);
    });
  }

  const endingButtons = active && <>
    {active.checkpoint && <button className={secondaryButton} onClick={() => finishSession(true)}>Reached my stopping point</button>}
    <button className={secondaryButton} onClick={() => finishSession()}>
      <Square className="size-4" aria-hidden="true" /> Finish session
    </button>
  </>;
  const finishButtons = active && <>
    <button className={secondaryButton} onClick={() => changeClock(offerBreak)}>Take a break</button>
    {endingButtons}
    {!showResetSuggestion && <button className={secondaryButton} onClick={() => changeClock((current, timestamp) => recordEvent(pauseClock(current, timestamp), "reset_suggestion_requested", timestamp))}>
      <Leaf className="size-4" aria-hidden="true" /> I need a reset
    </button>}
  </>;
  const resumedStep = active?.events.some(({ kind }) => kind === "focus_resumed_after_break") && active.breakNote?.trim();
  const nextStep = active?.phase === "focus" && (resumedStep || active.startingCue);
  const sessionGoal = active && (active.checkpoint || active.studyContext === "together" || nextStep) && (
    <div className="mt-3 space-y-1 text-sm text-muted-foreground">
      {active.checkpoint && <p className="break-words">Stopping point: {active.checkpoint}</p>}
      {nextStep && <p className="break-words">Your next step: {nextStep}</p>}
      {active.studyContext === "together" && <p>Studying together · Automatic check-ins are off</p>}
    </div>
  );
  const supportPanel = active?.phase === "focus" && (showNudge || showResetSuggestion) && (
    <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm" role="status">{showResetSuggestion ? "Let your attention settle. Pick one small step to return to when you’re ready." : modeNudge(active.plan.mode, reminderTone)}</p>
      <button className={secondaryButton} onClick={() => changeClock((current, timestamp) => recordEvent(current, showResetSuggestion ? "reset_suggestion_dismissed" : "nudge_dismissed", timestamp))}>Dismiss</button>
    </section>
  );
  const focusSetupFields = (
    <>
      {startingCue && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
        <p className="break-words text-sm">Your next step: {startingCue}</p>
        <button type="button" className={secondaryButton} onClick={() => setStartingCue("")}>Remove cue</button>
      </div>}
      <Field label="Stopping point (optional)">
        <input className={fieldClass} maxLength={160} placeholder="e.g. Finish the outline" value={checkpoint} onChange={(event) => setCheckpoint(event.target.value)} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className={`size-5 accent-primary ${focusRing}`} checked={checkIn.context === "together"} onChange={(event) => {
          const together = event.target.checked;
          setCheckIn({ ...checkIn, context: together ? "together" : undefined });
          if (together) setExperiment(undefined);
        }} />
        Studying together
      </label>
    </>
  );
  const breakPanel = active && active.phase !== "focus" && (
    <section aria-label="Break controls" className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-4 text-left sm:p-5">
      {active.phase === "break-ready" && <>
        <div role="status">
          <h3 className="font-serif text-xl">{active.focusMs >= active.focusTargetMs && active.plan.mode === "timer" ? "Focus block complete" : "Ready for a break?"}</h3>
          {active.plan.mode === "timer" && active.focusMs >= active.focusTargetMs && <p className="mt-1 text-sm text-muted-foreground">Keep going adds five minutes to this session.</p>}
        </div>
        <Field label="Next step after the break (optional)">
          <input className={fieldClass} maxLength={180} placeholder="e.g. Draft the first paragraph" value={active.breakNote ?? ""} onChange={(event) => {
            const breakNote = event.target.value;
            changeClock((current) => ({ ...current, breakNote }));
          }} />
        </Field>
        {active.experiment && <p className="text-sm text-muted-foreground">Try leaving one small next step before you rest.</p>}
        <div className="flex flex-wrap gap-2">
          <button className={primaryButton} onClick={() => changeClock(keepWorking)}>Keep going</button>
          <button className={secondaryButton} onClick={() => changeClock(startBreak)}>Take a break</button>
          {endingButtons}
        </div>
      </>}
      {active.phase === "break" && <>
        <h3 className="font-serif text-xl">Take a breath</h3>
        <p className="font-mono text-3xl" role="timer">{formatTime(remainingSeconds(active, now))}</p>
        <div className="flex flex-wrap gap-2">
          <button className={primaryButton} onClick={isRunning ? pauseSession : () => changeClock(resumeClock)}>{isRunning ? "Pause break" : "Resume break"}</button>
          <button className={secondaryButton} onClick={() => changeClock(skipBreak)}>End break</button>
          {active.plan.mode === "timer" && <>
            <button className={secondaryButton} onClick={() => adjustTime(-1)}>−1 min rest</button>
            <button className={secondaryButton} onClick={() => adjustTime(1)}>+1 min rest</button>
          </>}
          {endingButtons}
        </div>
      </>}
      {active.phase === "return" && <>
        <h3 className="font-serif text-xl">Ready to return?</h3>
        {active.breakNote?.trim() && <p className="break-words text-sm">Your next step: {active.breakNote.trim()}</p>}
        {active.plan.mode === "timer" && active.focusMs >= active.focusTargetMs && <p className="text-sm text-muted-foreground">Resuming gives you five more minutes to focus.</p>}
        <div className="flex flex-wrap gap-2">
          <button className={primaryButton} onClick={() => changeClock(keepWorking)}>Resume this task</button>
          {endingButtons}
        </div>
      </>}
    </section>
  );

  const reminderSettings = (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className={`size-5 accent-primary ${focusRing}`} checked={remindersEnabled} onChange={(event) => setPreference("remindersEnabled", event.target.checked)} />
        Offer optional in-app check-ins
      </label>
      {remindersEnabled && <>
        <ChoiceField label="Reminder tone" options={{ gentle: "Gentle", direct: "Direct", motivational: "Encouraging", minimal: "Minimal", cozy: "Cozy" }} value={reminderTone ?? "gentle"} onChange={(tone) => setPreference("reminderTone", tone || null)} />
        <ChoiceField label="Interruptions" options={{ normal: "Offer a check-in at the time I set", low: "Keep sessions quiet" }} value={interruptions} onChange={(next) => next && setPreference("interruptions", next)} />
        <p className="rounded-xl bg-secondary/40 p-3 text-sm text-muted-foreground">{reminderPreview}</p>
      </>}
    </div>
  );

  const transitionSettings = (
    <div className="space-y-3">
      <ChoiceField label="Break preference" options={{ quick: "Quick · 30–60 seconds", long: "Long · 2–5 minutes", none: "No break", custom: "Custom length" }} value={transitionStyle ?? ""} onChange={(style) => setPreference("transitionStyle", style || null)} optional />
      {transitionStyle === "custom" && (
        <Field label="Custom break (seconds)">
          <input type="number" min={10} max={600} value={customTransitionTime} onChange={(event) => setPreference("customTransitionTime", Math.max(10, Math.min(600, Number(event.target.value))))} className={fieldClass} />
        </Field>
      )}
      <p className="text-sm text-muted-foreground">Quick and long breaks scale with the work block. Breaks are always optional.</p>
    </div>
  );

  const sampleSession = sampleOpen && <SampleSession onClose={closeSample} onStart={() => {
    closeSample();
    if (!onboardingComplete) setPreference("onboardingComplete", true);
    openCheckIn();
  }} />;

  // If onboarding is complete, show the full app
  if (onboardingComplete) {
    return (
      <MotionConfig reducedMotion="user">
      {sampleSession}
      <div className="min-h-screen w-full bg-background text-foreground overflow-hidden relative">
        {/* Atmosphere Background */}
        {atmosphere !== "minimal" && activePlan?.layout !== "minimal" && <div
          className={`fixed inset-0 bg-gradient-to-br ${ATMOSPHERE_GRADIENTS[atmosphere]} pointer-events-none transition-all duration-1000`}
        />}

        {/* Main Container */}
        <div className="relative z-10">
          {/* Top Navigation */}
          <motion.nav
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="flex items-center justify-between px-6 py-4 backdrop-blur-xl bg-card/30 border-b border-border/50"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: '#D4C4B0' }}>
                <Sparkles className="w-5 h-5 text-stone-800" />
              </div>
              <div>
                <h1 className="text-lg font-serif">Haven</h1>
                <p className="text-xs text-muted-foreground">Focus, gently.</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPreference("isDark", !isDark)}
                aria-label={isDark ? "Use light theme" : "Use dark theme"}
                className={`grid size-11 place-items-center rounded-xl hover:bg-accent/50 ${focusRing}`}
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                onClick={() => navigate("preferences")}
                aria-label="Study preferences"
                aria-pressed={currentView === "preferences"}
                className={`grid size-11 place-items-center rounded-xl hover:bg-accent/50 ${focusRing}`}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </motion.nav>

          {/* Main Content Area */}
          <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 sm:py-8">
            {/* View Tabs */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="mb-6 flex flex-wrap gap-2"
            >
              {NAV_TABS.map((view) => (
                <button
                  key={view.id}
                  onClick={() => {
                    if (currentView === view.id) return;
                    if (view.id === "setup") openCheckIn();
                    else navigate(view.id);
                  }}
                  aria-current={currentView === view.id ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 px-3 py-2.5 rounded-xl whitespace-nowrap ${focusRing} ${
                    currentView === view.id
                      ? "bg-primary text-primary-foreground shadow-lg"
                      : "bg-card/50 backdrop-blur-sm hover:bg-accent/50"
                  }`}
                >
                  <view.icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{view.label}</span>
                </button>
              ))}
            </motion.div>

            {checkpointWarning && <p className="mb-4 rounded-xl border border-border bg-card p-3 text-sm" role="alert">This browser could not save the active timer for a refresh.</p>}
            {storageMessage && <p className="mb-4 rounded-xl border border-border bg-card p-3 text-sm" role="alert">{storageMessage}</p>}
            {notice && <p className="mb-4 text-sm text-muted-foreground" role="status">{notice}</p>}
            {clock && !active && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
              <p className="text-sm">{MODE_DETAILS[clock.plan.mode].label} session paused{clock.taskName ? ` · ${clock.taskName}` : ""}</p>
              <button className={secondaryButton} onClick={() => navigate(clock.plan.mode)}>Return to session</button>
            </div>}
            <>
              {currentView === "today" && <StudyHome
                key="today" headingRef={stepHeading} data={data}
                onStart={(seed) => openCheckIn(todoItems.find((task) => task.id === seed?.taskId && !task.completed), seed)}
                onDemo={() => setSampleOpen(true)}
                onHistory={() => navigate("history")}
              />}
              {currentView === "setup" && (
                <section key="setup" className={`mx-auto max-w-xl space-y-5 ${panelClass}`}>
                  <div className="space-y-2">
                    <div className="mb-3 inline-flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Sparkles className="size-5" aria-hidden="true" /></div>
                    <p className="text-sm font-medium text-primary">{setupStep === "check-in" ? "Before you begin" : setupStep === "review" ? "Your suggested session" : "Manual setup"}</p>
                    <h2 ref={stepHeading} tabIndex={-1} className={`text-3xl font-serif ${focusRing}`}>
                      {setupStep === "check-in" ? "What fits right now?" : setupStep === "review" && suggestion ? `Try ${MODE_DETAILS[suggestion.mode].label} Mode` : "Make it yours"}
                    </h2>
                    <p className="text-sm text-muted-foreground">{setupStep === "check-in" ? "A quick check-in helps Haven suggest a starting point. You can skip it and set up your own session." : setupStep === "review" ? "Based on your check-in and study preferences. This is a suggestion, not a rule." : "Choose the mode and timing yourself. No recommendation needed."}</p>
                  </div>
                  {setupStep === "check-in" ? (
                    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); openPlan("review"); }}>
                      {nextExperiment && <div className="space-y-2 rounded-xl border border-border p-3">
                        <p className="text-sm">You rated restarting as difficult last time. Try leaving yourself one small next step before a break.</p>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={secondaryButton} onClick={() => setExperiment(experiment ? undefined : nextExperiment)}>{experiment ? "Remove from this session" : "Try it this session"}</button>
                          <button type="button" className={secondaryButton} onClick={() => {
                            setPreference("dismissedExperimentSessionId", nextExperiment.sourceSessionId);
                            setExperiment(undefined);
                          }}>Dismiss suggestion</button>
                        </div>
                      </div>}
                      <Field label="Task name (optional)">
                        <input className={fieldClass} maxLength={120} placeholder="e.g. Draft my history essay" value={taskName} onChange={(event) => setTaskName(event.target.value)} />
                      </Field>
                      {focusSetupFields}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <ChoiceField label="Task type" options={TASK_TYPES} value={checkIn.task} onChange={(task) => { if (task) setCheckIn({ ...checkIn, task }); }} />
                        <Field label="Time available (minutes)">
                          <input className={fieldClass} type="number" required min={1} max={180} value={checkIn.minutes || ""} onChange={(event) => setCheckIn({ ...checkIn, minutes: Number(event.target.value) })} />
                        </Field>
                        <ChoiceField label="Energy right now" options={ENERGY_LEVELS} value={checkIn.energy} onChange={(energy) => { if (energy) setCheckIn({ ...checkIn, energy }); }} />
                        <ChoiceField label="Study intention" options={INTENTIONS} value={checkIn.intention} onChange={(intention) => { if (intention) setCheckIn({ ...checkIn, intention }); }} />
                      </div>
                      <details className="rounded-xl border border-border p-3">
                        <summary className={`cursor-pointer rounded ${focusRing}`}>More context (optional)</summary>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <ChoiceField label="Difficulty" options={DIFFICULTIES} value={checkIn.difficulty ?? ""} optional onChange={(value) => setCheckIn({ ...checkIn, difficulty: value || undefined })} />
                          <ChoiceField label="Motivation" options={MOTIVATIONS} value={checkIn.motivation ?? ""} optional onChange={(value) => setCheckIn({ ...checkIn, motivation: value || undefined })} />
                          <ChoiceField label="Deadline pressure" options={URGENCIES} value={checkIn.urgency ?? ""} optional onChange={(value) => setCheckIn({ ...checkIn, urgency: value || undefined })} />
                        </div>
                      </details>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button className={primaryButton} type="submit">See my suggestion <ChevronRight className="size-4" aria-hidden="true" /></button>
                        <button className={secondaryButton} type="button" onClick={() => openPlan("manual")}>Skip to manual setup</button>
                      </div>
                    </form>
                  ) : plan && (
                    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); launchPlan(plan); }}>
                      {setupStep === "review" && suggestion && (
                        <div className="space-y-2 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                          <p className="text-sm font-medium">Why {MODE_DETAILS[suggestion.mode].label}?</p>
                          <p className="text-sm text-muted-foreground">{suggestion.reason}</p>
                        </div>
                      )}
                      {setupStep === "manual" && <Field label="Task name (optional)">
                        <input className={fieldClass} maxLength={120} value={taskName} onChange={(event) => setTaskName(event.target.value)} />
                      </Field>}
                      {setupStep === "manual" && focusSetupFields}
                      {setupStep === "review" && checkpoint.trim() && <p className="break-words text-sm">Stopping point: {checkpoint.trim()}</p>}
                      {setupStep === "review" && startingCue && <p className="break-words text-sm">Your next step: {startingCue}</p>}
                      {setupStep === "review" && checkIn.context === "together" && <p className="text-sm text-muted-foreground">Studying together · Automatic check-ins are off</p>}
                      {experiment && <p className="text-sm text-muted-foreground">Experiment for this session: leave one next step before a break.</p>}
                      <ChoiceField label="Focus mode" options={{ timer: "Timer (Pomodoro)", flow: "Flow", chill: "Chill" }} value={plan.mode} onChange={(mode) => {
                        if (mode) setPlan(setupStep === "review" ? makePlan(mode, checkIn, transitionStyle, customTransitionTime) : { ...plan, mode, rest: 0 });
                      }} />
                      <p className="text-sm text-muted-foreground">{MODE_DETAILS[plan.mode].description}</p>
                      <div className={`grid gap-3 ${plan.mode === "timer" ? "sm:grid-cols-2" : ""}`}>
                        <Field label={plan.mode === "timer" ? "Focus block (minutes)" : "Time in mind (minutes)"}>
                          <input className={fieldClass} type="number" required min={1} max={180} value={plan.minutes || ""} onChange={(event) => setPlan({ ...plan, minutes: Number(event.target.value) })} />
                        </Field>
                        {plan.mode === "timer" && <Field label="Optional break (seconds)">
                          <input className={fieldClass} type="number" required min={0} max={1800} value={plan.rest} onChange={(event) => setPlan({ ...plan, rest: Number(event.target.value) })} />
                        </Field>}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {plan.mode === "timer" ? (plan.rest > 0 ? `${plan.minutes} min focus, then up to ${formatTime(plan.rest)} of rest if you choose. Set the break to 0 to decide later.` : "You can decide whether to take a short break when the block ends.") : "This is a guide, not a limit. The session won’t stop when you reach it."}
                        {setupStep === "review" && plan.minutes * 60 + plan.rest > checkIn.minutes * 60 && ` Your edited plan is longer than the ${checkIn.minutes} minutes you set aside.`}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button className={primaryButton} type="submit"><Play className="size-4" aria-hidden="true" /> Start {MODE_DETAILS[plan.mode].label}</button>
                        {condition === "adaptive" && <button className={secondaryButton} type="button" onClick={() => { requestedHeadingFocus.current = true; setSetupStep("check-in"); }}>Back to check-in</button>}
                      </div>
                    </form>
                  )}
                </section>
              )}
              {currentView === "preferences" && (
                <section key="preferences" className={`mx-auto max-w-xl space-y-6 ${panelClass}`}>
                  <div>
                    <h2 ref={stepHeading} tabIndex={-1} className={`text-3xl font-serif ${focusRing}`}>Study preferences</h2>
                    <p className="mt-2 text-sm text-muted-foreground">Your preferences are saved on this device.</p>
                  </div>
                  <ChoiceField label="Study experience" options={{ adaptive: "Adaptive check-ins", manual: "Manual setup" }} value={condition} onChange={(next) => {
                    if (!next) return;
                    setPreference("condition", next);
                    setSetupStep(next === "manual" ? "manual" : "check-in");
                    setPlan(next === "manual" ? { mode: "timer", minutes: 25, rest: 0 } : null);
                  }} />
                  <StudyProfileFields profile={profile} onChange={(next) => setPreference("profile", next)} />
                  <ChoiceField label="Ambient background" options={ATMOSPHERES} value={atmosphere} onChange={(next) => next && setPreference("atmosphere", next)} />
                  <div className="space-y-2 border-t border-border pt-4"><h3 className="font-serif text-xl">Reminders</h3>{reminderSettings}</div>
                  <div className="space-y-2 border-t border-border pt-4"><h3 className="font-serif text-xl">Transitions</h3>{transitionSettings}</div>
                  <CloudSettings data={data} update={update} busySession={!!clock || !!transition} />
                </section>
              )}
              {currentView === "history" && <HistoryView
                key="history" headingRef={stepHeading} data={data} update={update} busySession={!!clock || !!transition}
              />}
              {/* SCHEDULE VIEW */}
              {currentView === "schedule" && (
                <motion.div
                  key="schedule"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="max-w-6xl mx-auto"
                >
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 ref={stepHeading} tabIndex={-1} className={`text-2xl font-serif mb-2 ${focusRing}`}>Your Schedule</h2>
                      <p className="text-muted-foreground">Plan your focus sessions and track progress</p>
                    </div>
                    <button className={primaryButton} onClick={() => openCheckIn()}><Sparkles className="size-4" aria-hidden="true" /> New session</button>
                  </div>

                  {/* Progress Overview */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-2xl p-5">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-chart-1/20 flex items-center justify-center">
                          <ListTodo className="w-5 h-5 text-chart-1" />
                        </div>
                        <div>
                          <div className="text-2xl font-light">{todoItems.filter(t => !t.completed).length}</div>
                          <div className="text-xs text-muted-foreground">Tasks remaining</div>
                        </div>
                      </div>
                    </div>

                    <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-2xl p-5">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-chart-2/20 flex items-center justify-center">
                          <Clock className="w-5 h-5 text-chart-2" />
                        </div>
                        <div>
                          <div className="text-2xl font-light">{getTotalScheduledTime()} min</div>
                          <div className="text-xs text-muted-foreground">Remaining scheduled</div>
                        </div>
                      </div>
                    </div>

                    <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-2xl p-5">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-chart-3/20 flex items-center justify-center">
                          <CheckCircle2 className="w-5 h-5 text-chart-3" />
                        </div>
                        <div>
                          <div className="text-2xl font-light">{todoItems.filter(t => t.completed).length}</div>
                          <div className="text-xs text-muted-foreground">Completed</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Timeline Visual */}
                  <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-3xl p-6 mb-6">
                    <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-primary" />
                      Today's Timeline
                    </h3>

                    {todoItems.length > 0 ? (
                      <div className="space-y-3">
                        {todoItems.map((item, index) => {
                          const previousTime = todoItems
                            .slice(0, index)
                            .reduce((sum, t) => sum + t.duration, 0);
                          const nextTask = todoItems[index + 1];
                          const isLastTask = index === todoItems.length - 1;

                          return (
                            <div key={item.id} className="relative">
                              <div className="flex items-center gap-3">
                                {/* Time indicator */}
                                <div className="w-12 text-sm text-muted-foreground shrink-0 sm:w-16">
                                  {Math.floor(previousTime / 60)}h {previousTime % 60}m
                                </div>

                                {/* Task block */}
                                <div
                                  className={`min-w-0 flex-1 p-2 sm:p-4 rounded-2xl transition-all ${
                                    item.completed
                                      ? "bg-primary/10 border border-primary/20"
                                      : "bg-gradient-to-r from-card to-secondary/30 border border-border/30"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                    <button
                                      onClick={() => handleTaskComplete(item.id)}
                                      aria-label={`Completed: ${item.text}`}
                                      aria-pressed={item.completed}
                                      className={`grid size-11 shrink-0 place-items-center rounded-xl ${focusRing}`}
                                    >
                                      {item.completed ? (
                                        <CheckCircle2 className="w-5 h-5 text-primary" />
                                      ) : (
                                        <Circle className="w-5 h-5 text-muted-foreground hover:text-primary transition-colors" />
                                      )}
                                    </button>

                                    <div className="min-w-24 flex-1">
                                      <div className={`break-words font-medium ${item.completed ? "line-through text-muted-foreground" : ""}`}>
                                        {item.text}
                                      </div>
                                      <div className="text-sm text-muted-foreground mt-1 flex flex-wrap items-center gap-2">
                                        <select aria-label={`Duration for ${item.text}`} className={`w-auto ${fieldClass}`} value={item.duration} onChange={(event) => updateTodoDuration(item.id, Number(event.target.value))}>
                                          {[15, 30, 45, 60, 90].map((duration) => <option key={duration} value={duration}>{duration} min</option>)}
                                        </select>
                                        {!item.completed && nextTask && (
                                          <span className="hidden break-words lg:inline">
                                            → Next: {nextTask.text}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Progress bar */}
                                    <div className="hidden w-24 h-2 bg-secondary rounded-full overflow-hidden md:block">
                                      <div
                                        className="h-full bg-primary transition-all"
                                        style={{
                                          width: item.completed ? "100%" : "0%",
                                        }}
                                      />
                                    </div>

                                    {!item.completed && (
                                      <button onClick={() => openCheckIn(item)} aria-label={`Plan session for ${item.text}`} className={secondaryButton}>
                                        <Play className="w-4 h-4" aria-hidden="true" /> Plan session
                                      </button>
                                    )}

                                    <button
                                      onClick={() => removeTodoItem(item.id)}
                                      aria-label={`Remove ${item.text}`}
                                      className={`grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-destructive ${focusRing}`}
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Transition break indicator */}
                              {!isLastTask && transitionStyle && transitionStyle !== "none" && (
                                <div className="flex items-center gap-3 my-2">
                                  <div className="w-16 shrink-0"></div>
                                  <div className="flex-1 flex items-center gap-2 px-4 py-2 rounded-lg bg-accent/10 border border-accent/20 text-xs text-muted-foreground">
                                    <Coffee className="w-3 h-3 text-accent" />
                                    {transitionStyle === "quick" && `${getTransitionDuration(item.duration)}s quick break`}
                                    {transitionStyle === "long" && `${Math.floor(getTransitionDuration(item.duration) / 60)}m ${getTransitionDuration(item.duration) % 60}s break`}
                                    {transitionStyle === "custom" && `${customTransitionTime}s custom break`}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* End time */}
                        <div className="flex items-center gap-3 pl-16">
                          <div className="text-xs text-muted-foreground">
                            Estimated end: {Math.floor(getTotalScheduledTime() / 60)}h {getTotalScheduledTime() % 60}m
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>No tasks scheduled yet. Add your first task below!</p>
                      </div>
                    )}
                  </div>

                  {/* Add New Task */}
                  <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-3xl p-6">
                    <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-primary" />
                      Add New Task
                    </h3>

                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-3">
                        <input
                          type="text"
                          value={newTodoText}
                          onChange={(e) => setNewTodoText(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addTodoItem()}
                          placeholder="What do you want to work on?"
                          aria-label="New schedule task"
                          maxLength={120}
                          className={`${fieldClass} flex-1`}
                        />
                        <button
                          onClick={addTodoItem}
                          className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium hover:brightness-95 transition-all"
                        >
                          Add
                        </button>
                      </div>

                      {/* Duration selector */}
                      <div>
                        <label className="text-xs text-muted-foreground mb-2 block">Duration</label>
                        <div className="flex gap-2 flex-wrap">
                          {[15, 30, 45, 60, 90].map((duration) => (
                            <button
                              key={duration}
                              onClick={() => setNewTodoDuration(duration)}
                              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                newTodoDuration === duration
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary/50 text-muted-foreground hover:bg-secondary"
                              }`}
                            >
                              {duration} min
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TIMER MODE */}
              {currentView === "timer" && (
                <motion.div
                  key="timer"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="max-w-4xl mx-auto"
                >
                  <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-3xl p-4 shadow-2xl sm:p-12">
                    <div className="text-center mb-10">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/50 mb-6">
                        <Clock className="w-4 h-4 text-primary" />
                        <span className="text-sm font-medium">Focus Time</span>
                      </div>
                      <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif mb-2 ${focusRing}`}>
                        {active?.taskName ?? "Timer Mode"}
                      </h2>
                      <p className="text-muted-foreground">
                        {activePlan?.layout === "structured" ? "Choose the next piece you want to finish before the deadline." : activePlan?.intention ? `Intention: ${INTENTIONS[activePlan.intention]}` : "A clear window for whatever you’re working on."}
                      </p>
                      {sessionGoal}
                    </div>

                    {breakPanel || <>
                    <div className="flex items-center justify-center gap-2 mb-10 sm:gap-6">
                      <div className="flex flex-col gap-2">
                        {[-5, -1].map((delta) => (
                          <button
                            key={delta}
                            onClick={() => adjustTime(delta)}
                            aria-label={`Subtract ${Math.abs(delta)} minutes`}
                            className={`flex min-h-11 items-center gap-1 rounded-xl bg-secondary/50 px-2 text-sm font-medium ${focusRing}`}
                          >
                            <Minus className="w-3 h-3" />
                            {Math.abs(delta)}m
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full min-w-0 max-w-64">
                        <svg viewBox="0 0 256 256" className="w-full -rotate-90" aria-hidden="true">
                          <circle cx="128" cy="128" r="120" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/20" />
                          <circle
                            cx="128"
                            cy="128"
                            r="120"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="8"
                            className="text-primary"
                            strokeDasharray={`${Math.min(timeRemaining / Math.max(1, active ? active.focusTargetMs / 1_000 : workDuration * 60), 1) * (2 * Math.PI * 120)} ${2 * Math.PI * 120}`}
                            strokeLinecap="round"
                            style={{ transition: "stroke-dasharray 0.5s ease" }}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                          <div className="text-2xl font-light font-mono tracking-tight sm:text-6xl" role="timer">{formatTime(timeRemaining)}</div>
                          <div className="px-2 text-center text-sm text-muted-foreground">
                            of {formatTime(active ? Math.ceil(active.focusTargetMs / 1_000) : workDuration * 60)} focus
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        {[1, 5].map((delta) => (
                          <button
                            key={delta}
                            onClick={() => adjustTime(delta)}
                            aria-label={`Add ${delta} minutes`}
                            className={`flex min-h-11 items-center gap-1 rounded-xl bg-secondary/50 px-2 text-sm font-medium ${focusRing}`}
                          >
                            <Plus className="w-3 h-3" />
                            {delta}m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                      {!isRunning ? (
                        <button
                          onClick={() => startSession("timer")}
                          className="px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Play className="w-5 h-5" />
                          <span>{active ? "Resume" : "Start"}</span>
                        </button>
                      ) : (
                        <button
                          onClick={pauseSession}
                          className="px-8 py-4 rounded-2xl bg-secondary text-secondary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Pause className="w-5 h-5" />
                          <span>Pause</span>
                        </button>
                      )}
                      <button onClick={() => changeClock((current, timestamp) => endClock(current, timestamp, "reset"))} aria-label="Reset timer" className={secondaryButton} disabled={!active}>
                        <RotateCcw className="w-5 h-5" />
                      </button>
                      {finishButtons}
                    </div>
                    </>}
                  </div>
                  {supportPanel}
                </motion.div>
              )}

              {/* FLOW MODE */}
              {currentView === "flow" && (
                <motion.div
                  key="flow"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="max-w-4xl mx-auto"
                >
                  <div className="backdrop-blur-xl bg-card/50 border border-border/50 rounded-3xl p-5 shadow-2xl sm:p-12">
                    <div className="text-center mb-12">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/50 mb-6">
                        <Brain className="w-4 h-4 text-primary" />
                        <span className="text-sm font-medium">Flow Mode</span>
                      </div>
                      <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif mb-2 ${focusRing}`}>{active?.taskName ?? "Flow Mode"}</h2>
                      <p className="text-muted-foreground">{activePlan?.mode === "flow" ? `${activePlan.minutes} minutes in mind. Stop when it feels right.` : "Work at your own pace and stop at a natural pause."}</p>
                      {sessionGoal}
                    </div>

                    {breakPanel || <>
                    <div className="text-center mb-12">
                      <div className="text-5xl sm:text-7xl font-light mb-4 font-mono tracking-tight" role="timer">{formatTime(elapsedSeconds)}</div>
                      <div className="text-sm text-muted-foreground">Time in flow</div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
                      {!isRunning ? (
                        <button
                          onClick={() => startSession("flow")}
                          className="px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Play className="w-5 h-5" />
                          <span>{active ? "Resume Flow" : "Start Flow"}</span>
                        </button>
                      ) : (
                        <button
                          onClick={pauseSession}
                          className="px-8 py-4 rounded-2xl bg-secondary text-secondary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Pause className="w-5 h-5" />
                          <span>Pause</span>
                        </button>
                      )}
                      <button onClick={() => changeClock((current, timestamp) => endClock(current, timestamp, "reset"))} aria-label="Reset flow" className={secondaryButton} disabled={!active}>
                        <RotateCcw className="w-5 h-5" />
                      </button>
                      {finishButtons}
                    </div>
                    </>}
                  </div>
                  {supportPanel}
                </motion.div>
              )}
              {currentView === "chill" && (
                <section key="chill" className={`mx-auto max-w-2xl space-y-5 text-center ${panelClass}`}>
                  <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Headphones className="size-6" aria-hidden="true" /></div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-primary">Chill Mode</p>
                    <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif ${focusRing}`}>{active?.taskName ?? "Ease into it"}</h2>
                    <p className="text-sm text-muted-foreground">{activePlan?.mode === "chill" ? `${activePlan.minutes} minutes in mind, with no countdown or hard stop.` : "A quiet place to begin. Go at a pace that feels right."}</p>
                  </div>
                  {sessionGoal}
                  {breakPanel || <>
                  <details className="rounded-2xl bg-secondary/40 p-3">
                    <summary className={`cursor-pointer rounded-xl py-3 text-sm ${focusRing}`}>Show elapsed time</summary>
                    <p className="py-2 font-mono text-3xl" role="timer">{formatTime(elapsedSeconds)}</p>
                  </details>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button className={primaryButton} onClick={isRunning ? pauseSession : () => startSession("chill")}>{isRunning ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}{isRunning ? "Pause" : active ? "Resume" : "Start Chill"}</button>
                    <button className={secondaryButton} disabled={!active} onClick={() => changeClock((current, timestamp) => endClock(current, timestamp, "reset"))}>Reset</button>
                    {finishButtons}
                  </div>
                  </>}
                  {activePlan?.layout === "gentle" && <p className="text-sm text-muted-foreground">Pick one small step you can do at your own pace.</p>}
                  {supportPanel}
                </section>
              )}
            </>

            {/* Transition Modal */}
            <dialog ref={transitionDialog} aria-labelledby="transition-heading" onCancel={() => endTransition("skipped")}
              className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md max-h-[calc(100dvh_-_2rem)] overflow-y-auto bg-card text-foreground border border-border rounded-3xl p-5 sm:p-8 shadow-2xl backdrop:bg-background/80">
                    {/* Completion celebration */}
                    <div className="text-center mb-6">
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.2, type: "spring" }}
                        className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4"
                      >
                        <CheckCircle2 className="w-8 h-8 text-primary" />
                      </motion.div>
                      <h3 id="transition-heading" className="text-xl font-serif mb-2">Task complete</h3>
                      <p className="text-sm text-muted-foreground line-through">
                        {transition?.completed}
                      </p>
                    </div>

                    {/* Transition guidance */}
                    <div className="mb-6">
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-accent/10 to-primary/10 border border-accent/20 mb-4">
                        <div className="flex items-start gap-3">
                          <Coffee className="w-6 h-6 text-accent shrink-0" />
                          <div className="flex-1">
                            {transitionStyle === "quick" && (
                              <>
                                <p className="text-sm font-medium mb-1">Quick reset</p>
                                <p className="text-xs text-muted-foreground">
                                  Take a moment to breathe and clear your mind
                                </p>
                              </>
                            )}
                            {transitionStyle === "long" && (
                              <>
                                <p className="text-sm font-medium mb-1">Extended break</p>
                                <p className="text-xs text-muted-foreground">
                                  Stretch, hydrate, or take a short walk. Give your brain time to reset.
                                </p>
                              </>
                            )}
                            {transitionStyle === "custom" && (
                              <>
                                <p className="text-sm font-medium mb-1">Custom break time</p>
                                <p className="text-xs text-muted-foreground">
                                  Use this time however works best for you
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Next task preview */}
                      <div className="p-4 rounded-2xl bg-secondary/30 border border-border/30">
                        <p className="text-xs text-muted-foreground mb-2">Up next:</p>
                        <p className="text-sm font-medium text-foreground">{transition?.next}</p>
                      </div>
                    </div>

                    {/* Countdown */}
                    {transitionCountdown > 0 ? (
                      <div className="text-center mb-6">
                        <motion.div
                          key={transitionCountdown}
                          initial={{ scale: 1.2, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="text-5xl font-light text-primary mb-2"
                        >
                          {transitionCountdown}
                        </motion.div>
                        <p className="text-xs text-muted-foreground">seconds remaining</p>
                      </div>
                    ) : (
                      <div className="text-center mb-6">
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring" }}
                          className="text-primary mb-2"
                        >
                          <Sparkles className="w-8 h-8 mx-auto" />
                        </motion.div>
                        <p className="text-sm font-medium">Ready for your next task!</p>
                      </div>
                    )}

                    {/* Actions */}
                    <button
                      onClick={() => endTransition(transitionCountdown > 0 ? "skipped" : "finished")}
                      className={`w-full ${primaryButton}`}
                    >
                      {transitionCountdown > 0 ? "Skip Break" : "Continue"}
                    </button>
            </dialog>
          </main>
        </div>
      </div>
      </MotionConfig>
    );
  }

  // Otherwise show onboarding
  return (
    <MotionConfig reducedMotion="user">
    {sampleSession}
    <div className="min-h-screen w-full bg-gradient-to-br from-background via-secondary/20 to-accent/30 flex items-center justify-center p-4">
      {/* Mobile container */}
      <div className="w-full max-w-md mx-auto py-6">
        {currentScreen !== 1 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Haven · Step {currentScreen - 1} of 4</span>
            <button className={secondaryButton} onClick={() => {
              requestedHeadingFocus.current = true;
              if (currentScreen === 2 && onboardingSuggestion) setOnboardingSuggestion(false);
              else setCurrentScreen((currentScreen - 1) as OnboardingScreen);
            }}>Back</button>
          </div>
        )}
        <>
          {/* Screen 1: Welcome */}
          {currentScreen === 1 && (
            <motion.div
              key="screen1"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center text-center"
            >
              {/* Illustration */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.5 }}
                className="mb-8 relative"
              >
                <div className="w-48 h-48 rounded-full bg-gradient-to-br from-primary/20 to-accent/30 flex items-center justify-center backdrop-blur-sm border border-border/30 shadow-2xl">
                  {/* Abstract shapes */}
                  <motion.div
                    animate={{
                      rotate: [0, 360],
                      scale: [1, 1.05, 1],
                    }}
                    transition={{
                      duration: 20,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="absolute inset-0 opacity-30"
                  >
                    <div className="absolute top-8 left-8 w-12 h-12 rounded-full bg-chart-1/40 blur-md" />
                    <div className="absolute bottom-12 right-10 w-16 h-16 rounded-full bg-chart-2/40 blur-md" />
                    <div className="absolute top-16 right-8 w-10 h-10 rounded-full bg-chart-3/40 blur-md" />
                  </motion.div>

                  {/* Timer icon */}
                  <motion.div
                    animate={{
                      y: [0, -8, 0],
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >
                    <Clock className="w-20 h-20 text-primary" strokeWidth={1.5} />
                  </motion.div>
                </div>
              </motion.div>

              {/* App name */}
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                ref={stepHeading}
                tabIndex={-1}
                className={`text-4xl font-serif text-foreground mb-3 ${focusRing}`}
              >
                Haven
              </motion.h1>

              {/* Headline */}
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-2xl font-serif text-foreground mb-4"
              >
                Focus in a way that fits you.
              </motion.h2>

              {/* Subtext */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="text-muted-foreground text-base mb-12 max-w-xs"
              >
                Plan your tasks, protect your flow, and take better breaks.
              </motion.p>

              {/* Get Started button */}
              <motion.button
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                onClick={nextScreen}
                className="w-full py-4 px-6 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl hover:brightness-95 transition-all flex items-center justify-center gap-2"
              >
                <span>Get Started</span>
                <ChevronRight className="w-5 h-5" />
              </motion.button>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button className={secondaryButton} onClick={() => setSampleOpen(true)}>Try a sample session</button>
                <button className={secondaryButton} onClick={completeOnboarding}>Skip onboarding</button>
              </div>
            </motion.div>
          )}

          {/* Screen 2: Learn about the student's study habits before suggesting a mode */}
          {currentScreen === 2 && (
            <motion.div
              key="screen2"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className={`space-y-5 ${panelClass}`}
            >
              <div className="space-y-2">
                <p className="text-sm font-medium text-primary">Your study rhythm</p>
                <h2 ref={stepHeading} tabIndex={-1} className={`text-3xl font-serif ${focusRing}`}>
                  {onboardingSuggestion ? "A place to start" : "How do you like to study?"}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {onboardingSuggestion ? "Haven will check what fits each time. All three modes are always available." : "Tell us what usually works for you. Every answer is optional, and you can change them later."}
                </p>
              </div>
              {onboardingSuggestion ? (
                <ul className="space-y-2">
                  {FOCUS_MODES.map((mode) => {
                    const { label, icon: Icon, description } = MODE_DETAILS[mode];
                    const result = suggestMode(profile);
                    return (
                      <li key={mode} className={`flex gap-3 rounded-2xl border p-3 ${mode === result.mode ? "border-primary bg-primary/10" : "border-border"}`}>
                        <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                        <div className="space-y-1 text-sm">
                          <p className="font-medium">{label}{mode === result.mode && " · Suggested starting point"}</p>
                          <p className="text-muted-foreground">{description}</p>
                          {mode === result.mode && <p className="pt-1">{result.reason}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : <StudyProfileFields profile={profile} onChange={(next) => setPreference("profile", next)} />}
              <div className="flex flex-wrap gap-2">
                <button className={primaryButton} onClick={onboardingSuggestion ? nextScreen : () => {
                  requestedHeadingFocus.current = true;
                  setOnboardingSuggestion(true);
                }}>{onboardingSuggestion ? "Continue" : "Explore focus modes"}<ChevronRight className="size-4" aria-hidden="true" /></button>
                {onboardingSuggestion ? <button className={secondaryButton} onClick={() => {
                  requestedHeadingFocus.current = true;
                  setOnboardingSuggestion(false);
                }}>Change answers</button> : <button className={secondaryButton} onClick={() => {
                  setPreference("profile", { habit: "", challenge: "", preference: "" });
                  requestedHeadingFocus.current = true;
                  setOnboardingSuggestion(true);
                }}>Skip questions</button>}
              </div>
            </motion.div>
          )}

          {/* Screen 3: Customize Your Reminders */}
          {currentScreen === 3 && (
            <motion.div
              key="screen3"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <div className="text-center mb-8">
                <h2 ref={stepHeading} tabIndex={-1} className={`text-2xl font-serif text-foreground mb-2 ${focusRing}`}>
                  What kind of reminders help you?
                </h2>
                <p className="text-muted-foreground text-sm">
                  Choose a tone for optional in-app check-ins, or turn them off.
                </p>
              </div>

              <div className={panelClass}>{reminderSettings}</div>
              <button className={`w-full ${primaryButton}`} onClick={nextScreen}>Continue <ChevronRight className="size-4" aria-hidden="true" /></button>
            </motion.div>
          )}

          {/* Screen 4: Task Transitions */}
          {currentScreen === 4 && (
            <motion.div
              key="screen4"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <div className="text-center mb-8">
                <h2 ref={stepHeading} tabIndex={-1} className={`text-2xl font-serif text-foreground mb-2 ${focusRing}`}>
                  How do you handle task transitions?
                </h2>
                <p className="text-muted-foreground text-sm">
                  Switching between tasks can be hard. Choose your break style.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    id: "quick",
                    label: "Quick breaks",
                    description: "Short breaks that scale with task length (30-60 seconds)",
                  },
                  {
                    id: "long",
                    label: "Long breaks",
                    description: "Extended breaks based on how long you worked (2-5 minutes)",
                  },
                  {
                    id: "none",
                    label: "No transition breaks",
                    description: "Switch between tasks immediately",
                  },
                  {
                    id: "custom",
                    label: "Custom break time",
                    description: "Set your own break duration",
                  },
                ].map((transition) => (
                  <motion.button
                    key={transition.id}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setPreference("transitionStyle", transition.id as Preferences["transitionStyle"])}
                    aria-pressed={transitionStyle === transition.id}
                    className={`w-full p-4 rounded-2xl text-left transition-all ${focusRing} ${
                      transitionStyle === transition.id
                        ? "bg-primary/15 border-2 border-primary shadow-lg"
                        : "bg-card/80 backdrop-blur-sm border-2 border-border/30 hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          transitionStyle === transition.id ? "bg-primary/20" : "bg-secondary/50"
                        }`}
                      >
                        <Coffee
                          className={`w-5 h-5 ${
                            transitionStyle === transition.id ? "text-primary" : "text-muted-foreground"
                          }`}
                        />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-foreground mb-1">{transition.label}</h3>
                        <p className="text-sm text-muted-foreground">{transition.description}</p>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Custom time input */}
              <AnimatePresence>
                {transitionStyle === "custom" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-3"
                  >
                    <label htmlFor="onboarding-custom-break" className="block text-sm font-medium text-foreground">
                      Break duration (seconds)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        id="onboarding-custom-break"
                        type="number"
                        value={customTransitionTime}
                        onChange={(e) => setPreference("customTransitionTime", Math.max(10, Math.min(600, Number(e.target.value))))}
                        min={10}
                        max={600}
                        className={fieldClass}
                      />
                      <div className="flex flex-wrap gap-2">
                        {[30, 60, 90, 120].map((time) => (
                          <button
                            key={time}
                            onClick={() => setPreference("customTransitionTime", time)}
                            aria-pressed={customTransitionTime === time}
                            className={`min-h-11 px-3 py-2 rounded-lg text-sm ${focusRing} ${
                              customTransitionTime === time
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary/50 text-muted-foreground hover:bg-secondary"
                            }`}
                          >
                            {time}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <p className="text-sm text-muted-foreground">A pause can help you switch gears. You can always skip it.</p>
              <button className={`w-full ${primaryButton}`} onClick={nextScreen}>Continue <ChevronRight className="size-4" aria-hidden="true" /></button>
            </motion.div>
          )}

          {/* Screen 5: Build Your Focus Schedule */}
          {currentScreen === 5 && (

            <motion.div
              key="screen5"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <div className="text-center mb-6">
                <h2 ref={stepHeading} tabIndex={-1} className={`text-2xl font-serif text-foreground mb-2 ${focusRing}`}>
                  Build your focus schedule
                </h2>
                <p className="text-muted-foreground text-sm">
                  Add tasks with durations to plan your day
                </p>
              </div>

              {/* Add task input */}
              <div className="space-y-3 mb-4">
                <input
                  type="text"
                  value={newTodoText}
                  onChange={(e) => setNewTodoText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addTodoItem()}
                  placeholder="e.g., Write essay introduction"
                  aria-label="Task name"
                  maxLength={120}
                  className={fieldClass}
                />

                {/* Duration selector */}
                <div>
                  <p className="text-sm text-muted-foreground mb-2">How long?</p>
                  <div className="flex gap-2">
                    {[15, 30, 45, 60].map((duration) => (
                      <button
                        key={duration}
                        onClick={() => setNewTodoDuration(duration)}
                        aria-pressed={newTodoDuration === duration}
                        className={`min-h-11 flex-1 py-2.5 rounded-xl text-sm font-medium ${focusRing} ${
                          newTodoDuration === duration
                            ? "bg-primary text-primary-foreground shadow-md"
                            : "bg-card/80 backdrop-blur-sm border border-border/30 text-foreground hover:border-primary/50"
                        }`}
                      >
                        {duration}m
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={addTodoItem}
                  className={`w-full ${secondaryButton}`}
                >
                  <Plus className="w-4 h-4" />
                  Add to Schedule
                </button>
              </div>

              {/* Todo items with timeline preview */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-medium text-foreground">
                    Your Schedule ({todoItems.length} {todoItems.length === 1 ? 'task' : 'tasks'})
                  </label>
                  {todoItems.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      Total: {getTotalScheduledTime()} min
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  <AnimatePresence>
                    {todoItems.map((item, index) => {
                      const previousTime = todoItems
                        .slice(0, index)
                        .reduce((sum, t) => sum + t.duration, 0);

                      return (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          className="bg-card/80 backdrop-blur-sm border border-border/30 rounded-xl p-3 group"
                        >
                          <div className="flex items-start gap-3">
                            <div className="text-xs text-muted-foreground w-12 shrink-0 pt-1">
                              {Math.floor(previousTime / 60)}h {previousTime % 60}m
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="break-words text-sm font-medium text-foreground mb-1">
                                {item.text}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                  <Clock className="w-3 h-3" />
                                  {item.duration} min
                                </div>
                                {/* Duration adjustment */}
                                <select aria-label={`Duration for ${item.text}`} value={item.duration} onChange={(event) => updateTodoDuration(item.id, Number(event.target.value))} className={`w-auto ${fieldClass}`}>
                                  {[15, 30, 45, 60].map((dur) => <option key={dur} value={dur}>{dur} min</option>)}
                                </select>
                              </div>
                            </div>
                            <button
                              onClick={() => removeTodoItem(item.id)}
                              aria-label={`Remove ${item.text}`}
                              className={`grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-destructive ${focusRing}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                {todoItems.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground text-sm bg-card/50 rounded-2xl border border-border/30">
                    Add your first task above to get started
                  </div>
                )}
              </div>

              {/* Timeline preview */}
              {todoItems.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4"
                >
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-accent/15 border border-primary/20">
                    <div className="flex items-center gap-3 mb-3">
                      <Calendar className="w-5 h-5 text-primary" />
                      <div>
                        <p className="text-sm font-medium text-foreground">Your day at a glance</p>
                        <p className="text-xs text-muted-foreground">
                          Estimated completion: {Math.floor(getTotalScheduledTime() / 60)}h {getTotalScheduledTime() % 60}m from now
                        </p>
                      </div>
                    </div>
                    {/* Visual timeline bar */}
                    <div className="flex gap-1 h-2 rounded-full overflow-hidden bg-secondary/50">
                      {todoItems.map((item, index) => (
                        <div
                          key={item.id}
                          className={["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][index % 5]}
                          style={{
                            flex: item.duration,
                          }}
                          title={`${item.text} (${item.duration}m)`}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Start Button */}
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: todoItems.length > 0 ? 1 : 0.4 }}
                disabled={todoItems.length === 0}
                onClick={completeOnboarding}
                className="w-full py-4 px-6 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl hover:brightness-95 transition-all flex items-center justify-center gap-2 disabled:cursor-not-allowed"
              >
                <Calendar className="w-5 h-5" />
                <span>View My Schedule</span>
              </motion.button>

              {/* Skip link */}
              <div className="text-center">
                <button
                  onClick={completeOnboarding}
                  className={`${secondaryButton} border-transparent bg-transparent`}
                >
                  I'll add tasks later
                </button>
              </div>
            </motion.div>
          )}
        </>

        {/* Progress Dots */}
        <div className="flex justify-center gap-2 mt-8" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((screen) => (
            <motion.div
              key={screen}
              initial={false}
              className={`h-2 rounded-full ${currentScreen === screen ? "w-6 bg-primary" : "w-2 bg-muted"}`}
            />
          ))}
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}
