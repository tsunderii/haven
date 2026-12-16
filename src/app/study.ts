export type FocusMode = "timer" | "flow" | "chill";
export type ReminderTone = "gentle" | "direct" | "motivational" | "minimal" | "cozy" | null;
export type TransitionStyle = "quick" | "long" | "none" | "custom" | null;
export type InterruptionTolerance = "low" | "normal";
export type StudyCondition = "manual" | "adaptive";

export const HABITS = { short: "Short bursts", long: "Long stretches", mixed: "It varies" };
export const CHALLENGES = { start: "Getting started", interruptions: "Keeping my train of thought", switch: "Switching tasks" };
export const PREFERENCES = { structure: "A clear stopping point", flexibility: "Room to keep going", ease: "Less pressure" };
export const TASK_TYPES = { deep: "Writing or problem-solving", practice: "Revision or practice", light: "Light reading or admin", other: "Something else" };
export const ENERGY_LEVELS = { low: "Low", steady: "Steady", high: "High" };
export const INTENTIONS = { start: "Get started gently", finish: "Finish a specific piece", explore: "Explore without a hard stop" };
export const DIFFICULTIES = { easy: "Light", moderate: "Moderate", hard: "Challenging" };
export const MOTIVATIONS = { low: "Low", steady: "Steady", high: "High" };
export const URGENCIES = { soon: "Due soon", today: "Due today", flexible: "Flexible" };

export interface StudyProfile {
  habit: keyof typeof HABITS | "";
  challenge: keyof typeof CHALLENGES | "";
  preference: keyof typeof PREFERENCES | "";
}

export interface CheckIn {
  task: keyof typeof TASK_TYPES;
  minutes: number;
  energy: keyof typeof ENERGY_LEVELS;
  intention: keyof typeof INTENTIONS;
  difficulty?: keyof typeof DIFFICULTIES;
  motivation?: keyof typeof MOTIVATIONS;
  urgency?: keyof typeof URGENCIES;
  context?: "together";
}

export interface SessionPlan {
  mode: FocusMode;
  minutes: number;
  rest: number;
  intention?: CheckIn["intention"];
  layout?: "minimal" | "gentle" | "structured";
}

export interface Suggestion {
  mode: FocusMode;
  reason: string;
}

export interface Recommendation extends Suggestion {
  version: string;
  plan: SessionPlan;
}

export const DEFAULT_PROFILE: StudyProfile = { habit: "", challenge: "", preference: "" };
export const DEFAULT_CHECK_IN: CheckIn = { task: "other", minutes: 30, energy: "steady", intention: "finish" };
export const RECOMMENDATION_VERSION = "haven-v2.2";

export function validMinutes(value: number, fallback = 25): number {
  return Number.isFinite(value) && value > 0 ? Math.max(1, Math.min(180, Math.round(value))) : fallback;
}

export function suggestMode(profile: StudyProfile, input?: CheckIn): Suggestion {
  if (input) {
    if (input.urgency === "soon" || input.urgency === "today")
      return { mode: "timer", reason: "You marked a close deadline. A timed block gives the next step a clear boundary." };
    if (input.intention === "finish" && input.minutes <= 20)
      return { mode: "timer", reason: `You have ${input.minutes} minutes and a specific piece to finish. A countdown gives that work a clear boundary.` };
    if (input.energy === "low" || input.motivation === "low" || input.intention === "start")
      return { mode: "chill", reason: input.energy === "low" || input.motivation === "low" ? "You marked your energy or motivation as low. An open-ended session gives you room to choose one manageable step." : "You want to get started gently. Chill lets you take a first step without a countdown." };
    if (input.context === "together")
      return { mode: "flow", reason: "You’re studying together. Flow gives your group a shared stopping point to decide on, with automatic check-ins turned off." };
    if (input.task === "deep" && input.intention === "explore")
      return { mode: "flow", reason: "You’re exploring a deeper task. A count-up leaves room to follow a thought without a hard stop." };
    if (input.task === "deep" && input.energy === "high" && input.minutes >= 30 && !profile.preference)
      return { mode: "flow", reason: "You marked your energy as high and set aside time for deeper work. Flow leaves room to finish a thought without a countdown." };
    if ((input.task === "light" || input.difficulty === "easy") && input.intention === "explore")
      return { mode: "chill", reason: "You chose lighter work without a hard stop. Chill gives you a simple space to get into it." };
    if ((input.task === "practice" || input.difficulty === "hard") && input.intention === "finish")
      return { mode: "timer", reason: "Your check-in points to a clear goal. A timed block can make this round of work more manageable." };
  }
  if (profile.preference === "structure")
    return { mode: "timer", reason: "You prefer a clear stopping point. Timer gives you a defined focus block and an optional break." };
  if (profile.preference === "ease" || (profile.challenge === "start" && !profile.preference))
    return { mode: "chill", reason: "You indicated that a lower-pressure start could help. Chill gives you a place to begin." };
  if (profile.preference === "flexibility" || profile.challenge === "interruptions" || profile.habit === "long")
    return { mode: "flow", reason: "You indicated that uninterrupted time may suit you. Flow counts up so you can stop when it feels right." };
  if (profile.habit === "short" || profile.challenge === "switch")
    return { mode: "timer", reason: "Based on your study habits or switching challenges, a defined stopping point may make it easier to move on." };
  return { mode: "flow", reason: "Flow gives you a flexible starting point and room to decide when to stop." };
}

export function transitionSeconds(style: TransitionStyle, minutes: number, customSeconds: number, fallback = 60): number {
  switch (style) {
    case "none": return 0;
    case "quick": return minutes <= 30 ? 30 : 60;
    case "long": return minutes <= 30 ? 120 : minutes <= 60 ? 180 : 300;
    case "custom": return Math.max(10, Math.min(600, Math.round(customSeconds || 60)));
    default: return fallback;
  }
}

export function makePlan(mode: FocusMode, input: CheckIn, style: TransitionStyle, customSeconds: number): SessionPlan {
  const minutes = validMinutes(input.minutes);
  const rest = mode === "timer" ? Math.min((minutes - 1) * 60, transitionSeconds(style, minutes, customSeconds, minutes >= 30 ? 300 : 180)) : 0;
  return {
    mode,
    minutes: mode === "timer" ? minutes - Math.ceil(rest / 60) : minutes,
    rest,
    intention: input.intention,
    layout: mode === "flow" && (input.task === "deep" || input.context === "together") ? "minimal" : mode === "chill" ? "gentle" : mode === "timer" && (input.urgency === "soon" || input.urgency === "today") ? "structured" : undefined,
  };
}

export function recommend(profile: StudyProfile, input: CheckIn, style: TransitionStyle, customSeconds: number): Recommendation {
  const suggestion = suggestMode(profile, { ...input, minutes: validMinutes(input.minutes) });
  return { ...suggestion, plan: makePlan(suggestion.mode, input, style, customSeconds), version: RECOMMENDATION_VERSION };
}

export function modeNudge(mode: FocusMode, tone: ReminderTone): string {
  if (tone === "direct") return "Your planned time is up. Pause or keep going.";
  if (tone === "motivational") return "You made time to focus. Take a moment to see what you need next.";
  if (tone === "minimal") return "Pause or keep going.";
  if (tone === "cozy") return "A sip of tea or a little stretch? Only if it feels right.";
  return mode === "chill" ? "How does this pace feel? You can pause or stay with it." : "You’ve been focused for a while. Want to stretch or keep going?";
}
