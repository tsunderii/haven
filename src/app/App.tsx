import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Settings,
  Moon,
  Sun,
  Coffee,
  Clock,
  Brain,
  Sparkles,
  ChevronRight,
  Plus,
  Minus,
  Check,
  X,
  Music,
  CloudRain,
  Trees,
  Rocket,
  Minimize2,
  PenLine,
  BarChart3,
  Zap,
  Heart,
  Droplet,
  Flower2,
  Calendar,
  TrendingUp,
  Headphones,
  SkipForward,
  SkipBack,
  Volume2,
  Bell,
  BellOff,
  Tv2,
  ListTodo,
  CheckCircle2,
  Circle,
  Flame,
} from "lucide-react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";

type OnboardingScreen = 1 | 2 | 3 | 4 | 5;
type FocusMode = "timer" | "flow" | "chill";
type ReminderTone = "gentle" | "direct" | "motivational" | "minimal" | "cozy" | null;
type TransitionStyle = "quick" | "long" | "none" | "custom" | null;

type ProductivityMode = FocusMode | "setup" | "schedule" | "preferences";
type MoodType = "energized" | "calm" | "focused" | "tired" | "stressed" | "happy";
type AtmosphereType = "cafe" | "rain" | "forest" | "space" | "minimal";

interface Task {
  id: string;
  name: string;
  timeSpent: number;
  isActive: boolean;
  color: string;
}

interface ChillTask {
  id: string;
  label: string;
  done: boolean;
}

interface Session {
  id: string;
  taskName: string;
  duration: number;
  mode: "timer" | "flow" | "chill";
  mood?: MoodType;
  timestamp: Date;
  notes?: string;
}

interface JournalEntry {
  id: string;
  date: Date;
  mood: MoodType;
  howDidItFeel: string;
  distractions: string;
  whatHelped: string;
}

interface LofiTrack {
  title: string;
  vibe: string;
  duration: string;
  color: string;
}

const LOFI_TRACKS: LofiTrack[] = [
  { title: "Autumn Rain Study", vibe: "Warm & cozy", duration: "3:42", color: "from-amber-600 to-orange-700" },
  { title: "Midnight Coffee Shop", vibe: "Mellow & smooth", duration: "4:18", color: "from-stone-600 to-amber-800" },
  { title: "Early Morning Light", vibe: "Soft & hopeful", duration: "3:55", color: "from-rose-500 to-amber-600" },
  { title: "Library Afternoons", vibe: "Focused & still", duration: "5:02", color: "from-teal-600 to-emerald-800" },
  { title: "Candle & Rain", vibe: "Dreamy & nostalgic", duration: "4:31", color: "from-violet-600 to-indigo-800" },
  { title: "Forest Walk Memories", vibe: "Gentle & green", duration: "3:27", color: "from-green-600 to-teal-700" },
];

const CHILL_REMINDERS = [
  "Still flowing? You're doing wonderfully ✨",
  "Breathe in for 4, hold for 4, out for 4 🌿",
  "How's your posture? Roll those shoulders back",
  "Take a tiny sip of something warm ☕",
  "You don't have to rush. The work will get done.",
  "Step away for 2 minutes. Stretch your legs 🚶",
  "Notice one thing you're proud of today 🌟",
  "A glass of water, perhaps? Hydration is self-care 💧",
  "Close your eyes for 30 seconds. Rest them.",
  "You're in your cozy era. Keep going 🍂",
];

const STUDY_SCENES: Record<AtmosphereType, { label: string; emoji: string; gradient: string; elements: string[] }> = {
  cafe: {
    label: "Rainy Café Window",
    emoji: "☕",
    gradient: "from-amber-950 via-orange-950 to-stone-950",
    elements: ["☕", "📚", "🪴", "🕯️", "🍩"],
  },
  rain: {
    label: "Stormy Evening Desk",
    emoji: "🌧️",
    gradient: "from-slate-950 via-blue-950 to-indigo-950",
    elements: ["🌧️", "📖", "🕯️", "🫖", "🪟"],
  },
  forest: {
    label: "Woodland Study Nook",
    emoji: "🌿",
    gradient: "from-emerald-950 via-green-950 to-teal-950",
    elements: ["🍃", "🌿", "📗", "🦋", "🌱"],
  },
  space: {
    label: "Stargazer's Desk",
    emoji: "🌌",
    gradient: "from-indigo-950 via-purple-950 to-violet-950",
    elements: ["⭐", "🌙", "🔭", "📓", "✨"],
  },
  minimal: {
    label: "Clean Morning Desk",
    emoji: "🌅",
    gradient: "from-stone-950 via-zinc-950 to-neutral-950",
    elements: ["🌅", "📋", "✏️", "🪴", "💡"],
  },
};

const MOOD_ICONS: Record<MoodType, { icon: React.ReactNode; color: string }> = {
  energized: { icon: <Zap className="w-5 h-5" />, color: "text-yellow-500" },
  calm: { icon: <Flower2 className="w-5 h-5" />, color: "text-blue-400" },
  focused: { icon: <Brain className="w-5 h-5" />, color: "text-purple-500" },
  tired: { icon: <Coffee className="w-5 h-5" />, color: "text-orange-400" },
  stressed: { icon: <Heart className="w-5 h-5" />, color: "text-red-400" },
  happy: { icon: <Sparkles className="w-5 h-5" />, color: "text-pink-400" },
};

const ATMOSPHERE_CONFIG: Record<
  AtmosphereType,
  { icon: React.ReactNode; label: string; gradient: string }
> = {
  cafe: {
    icon: <Coffee className="w-5 h-5" />,
    label: "Cozy Café",
    gradient: "from-amber-900/20 via-orange-800/10 to-yellow-900/20",
  },
  rain: {
    icon: <CloudRain className="w-5 h-5" />,
    label: "Rainy Window",
    gradient: "from-slate-900/30 via-blue-900/20 to-slate-800/30",
  },
  forest: {
    icon: <Trees className="w-5 h-5" />,
    label: "Forest Path",
    gradient: "from-green-900/20 via-emerald-800/10 to-teal-900/20",
  },
  space: {
    icon: <Rocket className="w-5 h-5" />,
    label: "Night Sky",
    gradient: "from-indigo-900/30 via-purple-900/20 to-blue-900/30",
  },
  minimal: {
    icon: <Minimize2 className="w-5 h-5" />,
    label: "Minimalist",
    gradient: "from-background via-muted/10 to-background",
  },
};

// --- Animated atmosphere overlays for Chill Mode ---
function ChillAtmosphereOverlay({ atmosphere }: { atmosphere: AtmosphereType }) {
  if (atmosphere === "rain") {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(30)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-px bg-blue-300/20 rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              height: `${12 + Math.random() * 20}px`,
            }}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: "110vh", opacity: [0, 0.6, 0] }}
            transition={{
              duration: 1.5 + Math.random() * 1.5,
              repeat: Infinity,
              delay: Math.random() * 3,
              ease: "linear",
            }}
          />
        ))}
      </div>
    );
  }

  if (atmosphere === "forest") {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {["🍃", "🍂", "🌿", "🍁"].map((leaf, i) =>
          [...Array(4)].map((_, j) => (
            <motion.div
              key={`${i}-${j}`}
              className="absolute text-lg select-none"
              style={{ left: `${Math.random() * 100}%` }}
              initial={{ y: -40, opacity: 0, rotate: 0 }}
              animate={{ y: "105vh", opacity: [0, 0.5, 0], rotate: 360 }}
              transition={{
                duration: 6 + Math.random() * 6,
                repeat: Infinity,
                delay: Math.random() * 8,
                ease: "linear",
              }}
            >
              {leaf}
            </motion.div>
          ))
        )}
      </div>
    );
  }

  if (atmosphere === "space") {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(40)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-white rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{ opacity: [0.2, 1, 0.2], scale: [1, 1.5, 1] }}
            transition={{
              duration: 2 + Math.random() * 4,
              repeat: Infinity,
              delay: Math.random() * 4,
            }}
          />
        ))}
      </div>
    );
  }

  if (atmosphere === "cafe") {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute text-amber-300/20 text-4xl select-none"
            style={{ left: `${10 + i * 16}%`, bottom: "5%" }}
            animate={{ y: [0, -40, 0], opacity: [0, 0.3, 0], scale: [1, 0.7, 0.4] }}
            transition={{
              duration: 3 + Math.random() * 2,
              repeat: Infinity,
              delay: i * 0.8,
            }}
          >
            ˜
          </motion.div>
        ))}
      </div>
    );
  }

  return null;
}

// --- Cozy Desk Scene ---
function CozySideScene({ atmosphere }: { atmosphere: AtmosphereType }) {
  const scene = STUDY_SCENES[atmosphere];
  return (
    <div className={`relative w-full h-56 rounded-2xl overflow-hidden bg-gradient-to-b ${scene.gradient}`}>
      <ChillAtmosphereOverlay atmosphere={atmosphere} />
      {/* Desk surface */}
      <div className="absolute bottom-0 left-0 right-0 h-16 bg-stone-800/60 border-t border-white/5" />
      {/* Lamp glow */}
      <motion.div
        className="absolute top-4 right-8 w-24 h-24 rounded-full blur-2xl opacity-30"
        style={{ background: atmosphere === "space" ? "#6366f1" : "#fbbf24" }}
        animate={{ opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 3, repeat: Infinity }}
      />
      {/* Scene elements on desk */}
      <div className="absolute bottom-3 left-0 right-0 flex items-end justify-center gap-4 px-6">
        {scene.elements.map((emoji, i) => (
          <motion.span
            key={i}
            className="text-2xl select-none"
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 2.5 + i * 0.3, repeat: Infinity, delay: i * 0.2 }}
          >
            {emoji}
          </motion.span>
        ))}
      </div>
      {/* Label */}
      <div className="absolute top-3 left-4">
        <span className="text-xs text-white/50 font-medium tracking-wider uppercase">
          {scene.label}
        </span>
      </div>
    </div>
  );
}

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  duration: number; // in minutes
  scheduledTime?: string; // optional time slot like "9:00 AM"
}

const HABITS = { short: "Short bursts", long: "Long stretches", mixed: "It varies" };
const CHALLENGES = { start: "Getting started", interruptions: "Keeping my train of thought", switch: "Switching tasks" };
const PREFERENCES = { structure: "A clear stopping point", flexibility: "Room to keep going", ease: "Less pressure" };
const TASK_TYPES = { deep: "Writing or problem-solving", practice: "Revision or practice", light: "Light reading or admin", other: "Something else" };
const ENERGY_LEVELS = { low: "Low", steady: "Steady", high: "High" };
const INTENTIONS = { start: "Get started gently", finish: "Finish a specific piece", explore: "Explore without a hard stop" };

type StudyProfile = {
  habit: keyof typeof HABITS | "";
  challenge: keyof typeof CHALLENGES | "";
  preference: keyof typeof PREFERENCES | "";
};
type CheckIn = {
  task: keyof typeof TASK_TYPES;
  minutes: number;
  energy: keyof typeof ENERGY_LEVELS;
  intention: keyof typeof INTENTIONS;
};
type Suggestion = { mode: FocusMode; reason: string };
type SessionPlan = { mode: FocusMode; minutes: number; rest: number; intention?: CheckIn["intention"] };
const DEFAULT_CHECK_IN: CheckIn = { task: "other", minutes: 30, energy: "steady", intention: "finish" };
const MODE_DETAILS = {
  timer: { label: "Timer", icon: Clock, description: "A Pomodoro-style countdown with an optional break." },
  flow: { label: "Flow", icon: Brain, description: "Count up and stop at a natural pause." },
  chill: { label: "Chill", icon: Headphones, description: "A quiet, low-pressure space at your own pace." },
};
const FOCUS_MODES: FocusMode[] = ["timer", "flow", "chill"];
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const primaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-95 disabled:opacity-60 ${focusRing}`;
const secondaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/40 px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary ${focusRing}`;
const fieldClass = `block min-h-11 w-full min-w-0 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground ${focusRing}`;
const panelClass = "rounded-3xl border border-border/70 bg-card p-5 sm:p-7";

function suggestMode(profile: StudyProfile, input?: CheckIn): Suggestion {
  if (input) {
    if (input.intention === "finish" && input.minutes <= 20)
      return { mode: "timer", reason: `You have ${input.minutes} minutes and a specific piece to finish. A countdown gives that work a clear boundary.` };
    if (input.energy === "low" || input.intention === "start")
      return { mode: "chill", reason: input.energy === "low" ? "You marked your energy as low. An open-ended session gives you room to do what feels manageable." : "You want to get started gently. Chill lets you take a first step without a countdown." };
    if (input.task === "deep" && input.intention === "explore")
      return { mode: "flow", reason: "You’re exploring a deeper task. A count-up leaves room to follow a thought without a hard stop." };
    if (input.task === "deep" && input.energy === "high" && input.minutes >= 30 && !profile.preference)
      return { mode: "flow", reason: "You marked your energy as high and set aside time for deeper work. Flow leaves room to finish a thought without a countdown." };
    if (input.task === "light" && input.intention === "explore")
      return { mode: "chill", reason: "You chose light work without a hard stop. Chill keeps the space simple while you get into it." };
    if (input.task === "practice" && input.intention === "finish")
      return { mode: "timer", reason: "You’re revising or practicing with a clear goal. A timed block helps you set a boundary for this round." };
  }
  if (profile.preference === "structure")
    return { mode: "timer", reason: "You prefer a clear stopping point. Timer gives you a defined focus block and lets you decide whether to rest afterward." };
  if (profile.preference === "ease" || (profile.challenge === "start" && !profile.preference))
    return { mode: "chill", reason: "You indicated that a lower-pressure start could help. Chill gives you a place to begin without a deadline." };
  if (profile.preference === "flexibility" || profile.challenge === "interruptions" || profile.habit === "long")
    return { mode: "flow", reason: "You indicated that uninterrupted time may suit you. Flow counts up so you can stop when it feels right." };
  if (profile.habit === "short" || profile.challenge === "switch")
    return { mode: "timer", reason: "Based on your study habits or switching challenges, a defined stopping point may make it easier to move on." };
  return { mode: "flow", reason: "There’s no strong signal for a countdown or a lighter setup, so Flow is a flexible starting point." };
}

function makePlan(mode: FocusMode, input: CheckIn, style: TransitionStyle, customSeconds: number): SessionPlan {
  const rest = style === "none" ? 0 : Math.min(
    (input.minutes - 1) * 60,
    style === "quick" ? (input.minutes <= 30 ? 30 : 60)
      : style === "long" ? (input.minutes <= 30 ? 120 : input.minutes <= 60 ? 180 : 300)
      : style === "custom" ? customSeconds : input.minutes >= 30 ? 300 : 180,
  );
  return { mode, minutes: mode === "timer" ? input.minutes - Math.ceil(rest / 60) : input.minutes, rest: mode === "timer" ? rest : 0, intention: input.intention };
}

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
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<OnboardingScreen>(1);
  const [profile, setProfile] = useState<StudyProfile>({ habit: "", challenge: "", preference: "" });
  const [onboardingSuggestion, setOnboardingSuggestion] = useState(false);
  const [reminderTone, setReminderTone] = useState<ReminderTone>(null);
  const [transitionStyle, setTransitionStyle] = useState<TransitionStyle>(null);
  const [customTransitionTime, setCustomTransitionTime] = useState<number>(60);
  const [todoItems, setTodoItems] = useState<TodoItem[]>([]);
  const [newTodoText, setNewTodoText] = useState("");
  const [newTodoDuration, setNewTodoDuration] = useState<number>(30);

  // Transition modal state
  const [showTransitionModal, setShowTransitionModal] = useState(false);
  const [completedTaskName, setCompletedTaskName] = useState("");
  const [nextTaskName, setNextTaskName] = useState("");
  const [transitionCountdown, setTransitionCountdown] = useState(0);
  const transitionDialog = useRef<HTMLDialogElement>(null);

  // Main app state
  const [currentView, setCurrentView] = useState<ProductivityMode>("setup");
  const [isDark, setIsDark] = useState(true);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [atmosphere, setAtmosphere] = useState<AtmosphereType>("rain");

  // Timer state
  const [isRunning, setIsRunning] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(25 * 60);
  const [workDuration, setWorkDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(300);
  const [isBreak, setIsBreak] = useState(false);

  // Flow mode state
  const [flowTime, setFlowTime] = useState(0);
  const [showFlowNudge, setShowFlowNudge] = useState(false);
  const [flowNudgeMessage, setFlowNudgeMessage] = useState("");
  const [currentTask, setCurrentTask] = useState<Task | null>(null);

  // Setup state
  const [taskName, setTaskName] = useState("");
  const [checkIn, setCheckIn] = useState<CheckIn>(DEFAULT_CHECK_IN);
  const [setupStep, setSetupStep] = useState<"check-in" | "review" | "manual">("check-in");
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [activePlan, setActivePlan] = useState<SessionPlan | null>(null);
  const [scheduledTask, setScheduledTask] = useState<TodoItem | null>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const requestedHeadingFocus = useRef(false);

  // Journal state
  const [currentMood, setCurrentMood] = useState<MoodType>("calm");
  const [isCustomMood, setIsCustomMood] = useState(false);
  const [customMoodText, setCustomMoodText] = useState("");

  // Chill mode state
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [chillElapsed, setChillElapsed] = useState(0);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [showChillReminder, setShowChillReminder] = useState(false);
  const [chillReminderMsg, setChillReminderMsg] = useState("");
  const [chillTasks, setChillTasks] = useState<ChillTask[]>([
    { id: "c1", label: "Read for 20 mins", done: false },
    { id: "c2", label: "Write in journal", done: false },
    { id: "c3", label: "Tidy my workspace", done: false },
  ]);
  const [newChillTask, setNewChillTask] = useState("");
  const [showVideoMode, setShowVideoMode] = useState(false);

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

  // Timer logic
  useEffect(() => {
    if (!isRunning || currentView !== "timer") return;
    const timer = setTimeout(() => {
      if (timeRemaining <= 1) handleTimerComplete();
      else setTimeRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isRunning, currentView, timeRemaining, isBreak, workDuration, breakDuration, currentTask]);

  // Flow mode tracking
  useEffect(() => {
    if (isRunning && currentView === "flow") {
      const interval = setInterval(() => {
        setFlowTime((prev) => prev + 1);
        if (remindersEnabled && flowTime + 1 === (activePlan?.mode === "flow" ? activePlan.minutes : 20) * 60) {
          setFlowNudgeMessage(getReminderPreview());
          setShowFlowNudge(true);
        }
        if (currentTask) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === currentTask.id ? { ...t, timeSpent: t.timeSpent + 1 } : t
            )
          );
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isRunning, currentView, flowTime, currentTask, activePlan, remindersEnabled, reminderTone]);

  // Chill keeps time without a deadline.
  useEffect(() => {
    if (isRunning && currentView === "chill") {
      const interval = setInterval(() => {
        setChillElapsed((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isRunning, currentView]);

  // Chill mode reminders
  useEffect(() => {
    if (currentView === "chill" && isRunning && remindersEnabled && chillElapsed === (activePlan?.mode === "chill" ? activePlan.minutes : 20) * 60) {
      setChillReminderMsg(getReminderPreview());
      setShowChillReminder(true);
    }
  }, [currentView, remindersEnabled, chillElapsed, activePlan]);

  const triggerTestReminder = () => {
    const msg = CHILL_REMINDERS[Math.floor(Math.random() * CHILL_REMINDERS.length)];
    setChillReminderMsg(msg);
    setShowChillReminder(true);
    setTimeout(() => setShowChillReminder(false), 7000);
  };

  const handleTimerComplete = () => {
    setIsRunning(false);
    if (!isBreak) {
      if (currentTask) {
        const session: Session = {
          id: Date.now().toString(),
          taskName: currentTask.name,
          duration: workDuration * 60,
          mode: "timer",
          timestamp: new Date(),
        };
        setSessions((prev) => [session, ...prev]);
      }
      setIsBreak(breakDuration > 0);
      setTimeRemaining(breakDuration > 0 ? breakDuration : 0);
    } else {
      setIsBreak(false);
      setTimeRemaining(workDuration * 60);
    }
  };

  const startSession = () => {
    if (currentView === "timer" && !isBreak && timeRemaining === 0) setTimeRemaining(workDuration * 60);
    if (!activePlan && !currentTask && tasks.length > 0) {
      const firstTask = tasks[0];
      setCurrentTask(firstTask);
      setTasks((prev) =>
        prev.map((t) => (t.id === firstTask.id ? { ...t, isActive: true } : { ...t, isActive: false }))
      );
    }
    setIsRunning(true);
  };

  const pauseSession = () => setIsRunning(false);

  const resetSession = () => {
    setIsRunning(false);
    if (currentView === "timer") {
      setTimeRemaining(workDuration * 60);
      setIsBreak(false);
    } else {
      setFlowTime(0);
      setShowFlowNudge(false);
    }
  };

  const adjustTime = (deltaMinutes: number) => {
    setTimeRemaining((prev) => Math.max(0, prev + deltaMinutes * 60));
  };

  const updateWorkDuration = (val: number) => {
    const clamped = Math.max(1, val);
    setWorkDuration(clamped);
    if (!isRunning && !isBreak) setTimeRemaining(clamped * 60);
  };

  const updateBreakDuration = (val: number) => {
    const clamped = Math.max(1, val);
    setBreakDuration(clamped);
    if (!isRunning && isBreak) setTimeRemaining(clamped * 60);
  };

  const openCheckIn = (item?: TodoItem) => {
    setIsRunning(false);
    requestedHeadingFocus.current = true;
    setScheduledTask(item ?? null);
    setTaskName(item?.text ?? "");
    setCheckIn({ ...DEFAULT_CHECK_IN, minutes: item?.duration ?? DEFAULT_CHECK_IN.minutes });
    setSetupStep("check-in");
    setPlan(null);
    setCurrentView("setup");
    if (currentView === "setup" && setupStep === "check-in") {
      stepHeading.current?.focus();
      requestedHeadingFocus.current = false;
    }
  };

  const openPlan = (step: "review" | "manual") => {
    requestedHeadingFocus.current = true;
    const mode = step === "review" ? suggestMode(profile, checkIn).mode : "timer";
    setPlan(step === "review"
      ? makePlan(mode, checkIn, transitionStyle, customTransitionTime)
      : { mode, minutes: Math.max(1, Math.min(180, checkIn.minutes || 25)), rest: 0 });
    setSetupStep(step);
  };

  const launchPlan = (nextPlan: SessionPlan) => {
    const name = taskName.trim();
    if (name) {
      const id = scheduledTask?.id ?? crypto.randomUUID();
      const task: Task = { id, name, timeSpent: tasks.find((item) => item.id === id)?.timeSpent ?? 0, isActive: true, color: "bg-chart-1" };
      setTasks((prev) => [task, ...prev.filter((item) => item.id !== id).map((item) => ({ ...item, isActive: false }))]);
      setCurrentTask(task);
    } else {
      setCurrentTask(null);
    }
    requestedHeadingFocus.current = true;
    setActivePlan(nextPlan);
    setWorkDuration(nextPlan.minutes);
    setBreakDuration(nextPlan.rest);
    setTimeRemaining(nextPlan.minutes * 60);
    setIsBreak(false);
    setFlowTime(0);
    setShowFlowNudge(false);
    setChillElapsed(0);
    setShowChillReminder(false);
    setIsRunning(true);
    setCurrentView(nextPlan.mode);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const getTotalTimeToday = (): number =>
    tasks.reduce((total, task) => total + task.timeSpent, 0);

  const prevTrack = () =>
    setCurrentTrackIndex((i) => (i === 0 ? LOFI_TRACKS.length - 1 : i - 1));
  const nextTrack = () =>
    setCurrentTrackIndex((i) => (i === LOFI_TRACKS.length - 1 ? 0 : i + 1));

  const toggleChillTask = (id: string) =>
    setChillTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  const addChillTask = () => {
    if (!newChillTask.trim()) return;
    setChillTasks((prev) => [
      ...prev,
      { id: Date.now().toString(), label: newChillTask.trim(), done: false },
    ]);
    setNewChillTask("");
  };

  const removeChillTask = (id: string) =>
    setChillTasks((prev) => prev.filter((t) => t.id !== id));

  const currentTrack = LOFI_TRACKS[currentTrackIndex];
  const trackElapsedPercent = Math.min((chillElapsed / 60) * 5, 100);

  const NAV_TABS = [
    { id: "setup", label: "Check-in", icon: Sparkles },
    { id: "schedule", label: "Schedule", icon: Calendar },
    { id: "chill", label: "Chill Mode", icon: Headphones },
    { id: "flow", label: "Flow Mode", icon: Brain },
    { id: "timer", label: "Timer Mode", icon: Clock },
  ] as const;

  const nextScreen = () => {
    if (currentScreen < 5) {
      requestedHeadingFocus.current = true;
      setCurrentScreen((prev) => (prev + 1) as OnboardingScreen);
    }
  };

  const getTransitionDuration = (taskDuration: number): number => {
    if (transitionStyle === "none") return 0;
    if (transitionStyle === "custom") return customTransitionTime;

    // Quick transitions: 30 sec for short tasks, 60 sec for longer
    if (transitionStyle === "quick") {
      return taskDuration <= 30 ? 30 : 60;
    }

    // Long transitions: scale with task duration
    if (transitionStyle === "long") {
      if (taskDuration <= 30) return 120; // 2 minutes
      if (taskDuration <= 60) return 180; // 3 minutes
      return 300; // 5 minutes for 60+ min tasks
    }

    return 60;
  };

  const handleTaskComplete = (taskId: string) => {
    // Mark task as complete
    toggleTodoItem(taskId);

    // Find next task
    const currentIndex = todoItems.findIndex(t => t.id === taskId);
    const completedTask = todoItems[currentIndex];
    const nextTask = todoItems.slice(currentIndex + 1).find((item) => !item.completed);

    if (completedTask && !completedTask.completed && nextTask && transitionStyle && transitionStyle !== "none") {
      setCompletedTaskName(completedTask.text);
      setNextTaskName(nextTask.text);

      // Calculate transition duration based on task length
      const duration = getTransitionDuration(completedTask.duration);
      setTransitionCountdown(duration);
      setShowTransitionModal(true);
    }
  };

  const skipTransition = () => {
    setShowTransitionModal(false);
    setTransitionCountdown(0);
  };

  // Countdown timer for transitions
  useEffect(() => {
    if (showTransitionModal) transitionDialog.current?.showModal();
    else transitionDialog.current?.close();
  }, [showTransitionModal]);

  useEffect(() => {
    if (transitionCountdown > 0 && showTransitionModal) {
      const timer = setTimeout(() => {
        setTransitionCountdown(prev => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (transitionCountdown === 0 && showTransitionModal) {
      const timer = setTimeout(() => {
        setShowTransitionModal(false);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [transitionCountdown, showTransitionModal]);

  const addTodoItem = () => {
    if (!newTodoText.trim()) return;
    setTodoItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        text: newTodoText.trim(),
        completed: false,
        duration: newTodoDuration
      },
    ]);
    setNewTodoText("");
    setNewTodoDuration(30);
  };

  const updateTodoDuration = (id: string, duration: number) => {
    setTodoItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, duration } : item
      )
    );
  };

  const toggleTodoItem = (id: string) => {
    setTodoItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const removeTodoItem = (id: string) => {
    setTodoItems((prev) => prev.filter((item) => item.id !== id));
  };

  const completeOnboarding = () => {
    // Convert todo items to tasks
    const newTasks: Task[] = todoItems
      .filter((item) => !item.completed)
      .map((item, index) => ({
        id: item.id,
        name: item.text,
        timeSpent: 0,
        isActive: index === 0,
        color: `bg-chart-${(index % 5) + 1}` as Task["color"],
      }));

    setTasks(newTasks);
    if (newTasks.length > 0) {
      setCurrentTask(newTasks[0]);
    }

    requestedHeadingFocus.current = true;
    if (todoItems.length > 0) setCurrentView("schedule");
    else openCheckIn();

    setOnboardingComplete(true);
  };

  const getTotalScheduledTime = (): number => {
    return todoItems.reduce((total, item) => total + (item.completed ? 0 : item.duration), 0);
  };

  const getCompletedScheduledTime = (): number => {
    return todoItems.reduce((total, item) => total + (item.completed ? item.duration : 0), 0);
  };

  const getReminderPreview = (): string => {
    switch (reminderTone) {
      case "gentle":
        return "You've been focused for a while. Want to stretch or keep going?";
      case "direct":
        return "Your planned time is up. Pause if you’d like, or keep going.";
      case "motivational":
        return "You made time to focus. Take a moment to see what you need next.";
      case "minimal":
        return "Pause or keep going.";
      case "cozy":
        return "A sip of tea or a little stretch? Only if it feels right.";
      default:
        return "You've been focused for a while. Want to stretch or keep going?";
    }
  };

  const suggestion = suggestMode(profile, checkIn);
  const reminderSettings = (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className={`size-5 accent-primary ${focusRing}`} checked={remindersEnabled} onChange={(event) => {
          setRemindersEnabled(event.target.checked);
          if (!event.target.checked) {
            setShowFlowNudge(false);
            setShowChillReminder(false);
          }
        }} />
        Offer optional in-app check-ins
      </label>
      {remindersEnabled && <>
        <ChoiceField label="Reminder tone" options={{ gentle: "Gentle", direct: "Direct", motivational: "Encouraging", minimal: "Minimal", cozy: "Cozy" }} value={reminderTone ?? "gentle"} onChange={(tone) => setReminderTone(tone || null)} />
        <p className="rounded-xl bg-secondary/40 p-3 text-sm text-muted-foreground">{getReminderPreview()}</p>
      </>}
    </div>
  );

  const transitionSettings = (
    <div className="space-y-3">
      <ChoiceField label="Break preference" options={{ quick: "Quick · 30–60 seconds", long: "Long · 2–5 minutes", none: "No break", custom: "Custom length" }} value={transitionStyle ?? ""} onChange={(style) => setTransitionStyle(style || null)} optional />
      {transitionStyle === "custom" && (
        <Field label="Custom break (seconds)">
          <input type="number" min={10} max={600} value={customTransitionTime} onChange={(event) => setCustomTransitionTime(Math.max(10, Math.min(600, Number(event.target.value))))} className={fieldClass} />
        </Field>
      )}
      <p className="text-sm text-muted-foreground">Quick and long breaks scale with the work block. Breaks are always optional.</p>
    </div>
  );

  // If onboarding is complete, show the full app
  if (onboardingComplete) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full bg-background text-foreground overflow-hidden relative">
        {/* Atmosphere Background */}
        <div
          className={`fixed inset-0 bg-gradient-to-br ${ATMOSPHERE_CONFIG[atmosphere].gradient} pointer-events-none transition-all duration-1000`}
        />

        {/* Floating particles */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-foreground/10 rounded-full"
              initial={{
                x: Math.random() * window.innerWidth,
                y: Math.random() * window.innerHeight,
              }}
              animate={{
                y: [null, Math.random() * window.innerHeight],
                x: [null, Math.random() * window.innerWidth],
              }}
              transition={{
                duration: 20 + Math.random() * 20,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          ))}
        </div>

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
                onClick={() => setIsDark(!isDark)}
                aria-label={isDark ? "Use light theme" : "Use dark theme"}
                className={`grid size-11 place-items-center rounded-xl hover:bg-accent/50 ${focusRing}`}
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                onClick={() => { requestedHeadingFocus.current = true; setIsRunning(false); setCurrentView("preferences"); }}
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
                    setIsRunning(false);
                    if (view.id === "setup") openCheckIn();
                    else {
                      requestedHeadingFocus.current = true;
                      setCurrentView(view.id);
                    }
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

            {/* Content Views - keeping all the original views */}
            <AnimatePresence mode="popLayout">
              {currentView === "setup" && (
                <section key="setup" className={`mx-auto max-w-xl space-y-5 ${panelClass}`}>
                  <div className="space-y-2">
                    <div className="mb-3 inline-flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Sparkles className="size-5" aria-hidden="true" /></div>
                    <p className="text-sm font-medium text-primary">{setupStep === "check-in" ? "Before you begin" : setupStep === "review" ? "Your suggested session" : "Manual setup"}</p>
                    <h2 ref={stepHeading} tabIndex={-1} className={`text-3xl font-serif ${focusRing}`}>
                      {setupStep === "check-in" ? "What fits right now?" : setupStep === "review" ? `Try ${MODE_DETAILS[suggestion.mode].label} Mode` : "Make it yours"}
                    </h2>
                    <p className="text-sm text-muted-foreground">{setupStep === "check-in" ? "A quick check-in helps Haven suggest a starting point. You can skip it and set up your own session." : setupStep === "review" ? "Based on your check-in and study preferences. This is a suggestion, not a rule." : "Choose the mode and timing yourself. No recommendation needed."}</p>
                  </div>
                  {setupStep === "check-in" ? (
                    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); openPlan("review"); }}>
                      <Field label="Task name (optional)">
                        <input className={fieldClass} maxLength={120} placeholder="e.g. Draft my history essay" value={taskName} onChange={(event) => setTaskName(event.target.value)} />
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <ChoiceField label="Task type" options={TASK_TYPES} value={checkIn.task} onChange={(task) => { if (task) setCheckIn({ ...checkIn, task }); }} />
                        <Field label="Time available (minutes)">
                          <input className={fieldClass} type="number" required min={1} max={180} value={checkIn.minutes || ""} onChange={(event) => setCheckIn({ ...checkIn, minutes: Number(event.target.value) })} />
                        </Field>
                        <ChoiceField label="Energy right now" options={ENERGY_LEVELS} value={checkIn.energy} onChange={(energy) => { if (energy) setCheckIn({ ...checkIn, energy }); }} />
                        <ChoiceField label="Study intention" options={INTENTIONS} value={checkIn.intention} onChange={(intention) => { if (intention) setCheckIn({ ...checkIn, intention }); }} />
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button className={primaryButton} type="submit">See my suggestion <ChevronRight className="size-4" aria-hidden="true" /></button>
                        <button className={secondaryButton} type="button" onClick={() => openPlan("manual")}>Skip to manual setup</button>
                      </div>
                    </form>
                  ) : plan && (
                    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); launchPlan(plan); }}>
                      {setupStep === "review" && (
                        <div className="space-y-2 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                          <p className="text-sm font-medium">Why {MODE_DETAILS[suggestion.mode].label}?</p>
                          <p className="text-sm text-muted-foreground">{suggestion.reason}</p>
                        </div>
                      )}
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
                        {plan.mode === "timer" ? (plan.rest > 0 ? `${plan.minutes} min focus, then up to ${formatTime(plan.rest)} of rest if you choose. Set the break to 0 to leave it out.` : "No break queued. You can still pause whenever you like.") : "This is a guide, not a limit. The session won’t stop when you reach it."}
                        {setupStep === "review" && plan.minutes * 60 + plan.rest > checkIn.minutes * 60 && ` Your edited plan is longer than the ${checkIn.minutes} minutes you set aside.`}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button className={primaryButton} type="submit"><Play className="size-4" aria-hidden="true" /> Start {MODE_DETAILS[plan.mode].label}</button>
                        <button className={secondaryButton} type="button" onClick={() => { requestedHeadingFocus.current = true; setSetupStep("check-in"); }}>Back to check-in</button>
                      </div>
                    </form>
                  )}
                </section>
              )}
              {currentView === "preferences" && (
                <section key="preferences" className={`mx-auto max-w-xl space-y-6 ${panelClass}`}>
                  <div>
                    <h2 ref={stepHeading} tabIndex={-1} className={`text-3xl font-serif ${focusRing}`}>Study preferences</h2>
                    <p className="mt-2 text-sm text-muted-foreground">Change or clear these anytime. Choices stay in this open app session.</p>
                  </div>
                  <StudyProfileFields profile={profile} onChange={setProfile} />
                  <div className="space-y-2 border-t border-border pt-4"><h3 className="font-serif text-xl">Reminders</h3>{reminderSettings}</div>
                  <div className="space-y-2 border-t border-border pt-4"><h3 className="font-serif text-xl">Transitions</h3>{transitionSettings}</div>
                </section>
              )}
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
                          <div className="text-xs text-muted-foreground">Total scheduled</div>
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
                                        <span>{item.duration} minutes</span>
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
                        <span className="text-sm font-medium">{isBreak ? "Break Time" : "Focus Time"}</span>
                      </div>
                      <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif mb-2 ${focusRing}`}>
                        {isBreak ? "Take a breath" : currentTask?.name ?? "Timer Mode"}
                      </h2>
                      <p className="text-muted-foreground">
                        {isBreak ? "Rest if you’d like, or skip back to focus." : activePlan?.mode === "timer" && activePlan.intention ? `Intention: ${INTENTIONS[activePlan.intention]}` : "A clear window for whatever you’re working on."}
                      </p>
                    </div>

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
                            className={isBreak ? "text-accent" : "text-primary"}
                            strokeDasharray={`${Math.min(timeRemaining / (isBreak ? Math.max(1, breakDuration) : workDuration * 60), 1) * (2 * Math.PI * 120)} ${2 * Math.PI * 120}`}
                            strokeLinecap="round"
                            style={{ transition: "stroke-dasharray 0.5s ease" }}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                          <div className="text-2xl font-light font-mono tracking-tight sm:text-6xl" role="timer">{formatTime(timeRemaining)}</div>
                          <div className="px-2 text-center text-sm text-muted-foreground">
                            {isBreak ? `of ${formatTime(breakDuration)} rest` : `of ${workDuration}m focus`}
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
                          onClick={startSession}
                          className="px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Play className="w-5 h-5" />
                          <span>{isBreak ? "Start break" : "Start"}</span>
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
                      <button onClick={resetSession} aria-label="Reset timer" className={secondaryButton}>
                        <RotateCcw className="w-5 h-5" />
                      </button>
                      {isBreak && <button className={secondaryButton} onClick={resetSession}>Skip break</button>}
                    </div>
                  </div>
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
                      <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif mb-2 ${focusRing}`}>{currentTask?.name ?? "Flow Mode"}</h2>
                      <p className="text-muted-foreground">{activePlan?.mode === "flow" ? `${activePlan.minutes} minutes in mind. Stop when it feels right.` : "Work at your own pace and stop at a natural pause."}</p>
                    </div>

                    <div className="text-center mb-12">
                      <div className="text-5xl sm:text-7xl font-light mb-4 font-mono tracking-tight" role="timer">{formatTime(flowTime)}</div>
                      <div className="text-sm text-muted-foreground">Time in flow</div>
                    </div>

                    <div className="flex items-center justify-center gap-4 mb-12">
                      {!isRunning ? (
                        <button
                          onClick={startSession}
                          className="px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-medium shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                        >
                          <Play className="w-5 h-5" />
                          <span>Start Flow</span>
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
                      <button onClick={resetSession} aria-label="Reset flow" className={secondaryButton}>
                        <RotateCcw className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {showFlowNudge && remindersEnabled && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
                      <p className="text-sm" role="status">{flowNudgeMessage}</p>
                      <button onClick={() => setShowFlowNudge(false)} className={secondaryButton}>Dismiss</button>
                    </div>
                  )}
                  {!activePlan && tasks.length > 0 && <div className="mt-6 backdrop-blur-xl bg-card/50 border border-border/50 rounded-2xl p-6">
                    <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Today's Tasks
                    </h3>
                    <div className="space-y-2">
                      {tasks.map((task) => (
                        <div
                          key={task.id}
                          className={`p-3 rounded-xl flex items-center justify-between transition-all ${
                            task.isActive ? "bg-primary/20 border border-primary/30" : "bg-secondary/30"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${task.color}`} />
                            <span className="text-sm">{task.name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground">{formatDuration(task.timeSpent)}</span>
                        </div>
                      ))}
                    </div>
                  </div>}
                </motion.div>
              )}
              {currentView === "chill" && (
                <section key="chill" className={`mx-auto max-w-2xl space-y-5 text-center ${panelClass}`}>
                  <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary"><Headphones className="size-6" aria-hidden="true" /></div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-primary">Chill Mode</p>
                    <h2 ref={stepHeading} tabIndex={-1} className={`break-words text-3xl font-serif ${focusRing}`}>{currentTask?.name ?? "Ease into it"}</h2>
                    <p className="text-sm text-muted-foreground">{activePlan?.mode === "chill" ? `${activePlan.minutes} minutes in mind, with no countdown or hard stop.` : "A quiet place to begin. Go at a pace that feels right."}</p>
                  </div>
                  <details className="rounded-2xl bg-secondary/40 p-3">
                    <summary className={`cursor-pointer rounded-xl py-3 text-sm ${focusRing}`}>Show elapsed time</summary>
                    <p className="py-2 font-mono text-3xl" role="timer">{formatTime(chillElapsed)}</p>
                  </details>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button className={primaryButton} onClick={() => setIsRunning(!isRunning)}>{isRunning ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}{isRunning ? "Pause" : chillElapsed > 0 ? "Resume" : "Start Chill"}</button>
                    <button className={secondaryButton} onClick={() => { setIsRunning(false); setChillElapsed(0); setShowChillReminder(false); }}>Reset</button>
                  </div>
                  {showChillReminder && remindersEnabled && (
                    <div className="grid justify-items-center gap-2 rounded-2xl border border-border p-3">
                      <p className="text-sm" role="status">{chillReminderMsg}</p>
                      <button onClick={() => setShowChillReminder(false)} className={secondaryButton}>Dismiss</button>
                    </div>
                  )}
                </section>
              )}
            </AnimatePresence>

            {/* Transition Modal */}
            <dialog ref={transitionDialog} aria-labelledby="transition-heading" onCancel={skipTransition}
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
                        {completedTaskName}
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
                        <p className="text-sm font-medium text-foreground">{nextTaskName}</p>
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
                      onClick={skipTransition}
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
        <AnimatePresence mode="popLayout">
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
              <button className={`mt-3 ${secondaryButton}`} onClick={completeOnboarding}>Skip onboarding</button>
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
              ) : <StudyProfileFields profile={profile} onChange={setProfile} />}
              <div className="flex flex-wrap gap-2">
                <button className={primaryButton} onClick={onboardingSuggestion ? nextScreen : () => {
                  requestedHeadingFocus.current = true;
                  setOnboardingSuggestion(true);
                }}>{onboardingSuggestion ? "Continue" : "Explore focus modes"}<ChevronRight className="size-4" aria-hidden="true" /></button>
                {onboardingSuggestion ? <button className={secondaryButton} onClick={() => {
                  requestedHeadingFocus.current = true;
                  setOnboardingSuggestion(false);
                }}>Change answers</button> : <button className={secondaryButton} onClick={() => {
                  setProfile({ habit: "", challenge: "", preference: "" });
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
                    onClick={() => setTransitionStyle(transition.id as TransitionStyle)}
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
                        onChange={(e) => setCustomTransitionTime(Math.max(10, Math.min(600, Number(e.target.value))))}
                        min={10}
                        max={600}
                        className={fieldClass}
                      />
                      <div className="flex flex-wrap gap-2">
                        {[30, 60, 90, 120].map((time) => (
                          <button
                            key={time}
                            onClick={() => setCustomTransitionTime(time)}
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
        </AnimatePresence>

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
