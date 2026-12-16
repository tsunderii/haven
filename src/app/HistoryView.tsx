import { useState } from "react";
import type { RefObject } from "react";
import { Bookmark, Download, History, Trash2, Upload } from "lucide-react";
import { readSnapshot, researchExport, setSavedCue, studyTotals } from "./data";
import type { HavenData } from "./data";
import type { StudySession } from "./session";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/40 px-4 py-2 text-sm font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary";
const modes = { timer: "Timer", flow: "Flow", chill: "Chill" };
const outcomes = { completed: "Completed", ended: "Ended early", reset: "Reset" };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

type Update = (updater: (data: HavenData) => HavenData) => Promise<HavenData>;

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

function downloadJson(filename: string, content: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

const feedbackFields = {
  control: { label: "I felt in control of the session", low: "Disagree", high: "Agree" },
  interruptions: { label: "The interruptions felt disruptive", low: "Disagree", high: "Agree" },
  restart: { label: "Restarting after a break felt easy", low: "Disagree", high: "Agree" },
} as const;

function SessionEntry({ session, update }: { session: StudySession; update: Update }) {
  const [reflection, setReflection] = useState(session.reflection ?? "");
  const [feedback, setFeedback] = useState(session.feedback ?? {});
  const [experimentHelpful, setExperimentHelpful] = useState(session.experimentHelpful);
  const [saved, setSaved] = useState(false);
  const date = dateFormat.format(session.startedAt);
  return (
    <article className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-serif text-xl">{session.taskName || `${modes[session.plan.mode]} session`}</h3>
          <p className="text-sm text-muted-foreground"><time dateTime={new Date(session.startedAt).toISOString()}>{date}</time> · {modes[session.plan.mode]} · {outcomes[session.outcome]}</p>
        </div>
        <p className="text-sm">{duration(session.focusSeconds)} focus · {duration(session.breakSeconds)} rest</p>
      </div>
      {session.recommendation && <p className="text-sm text-muted-foreground">
        Haven suggested {modes[session.recommendation.mode]}. {session.events.some(({ kind }) => kind === "recommendation_overridden") ? "You edited the suggested plan." : "You used the suggested plan."}
      </p>}
      {session.checkpoint && <p className="break-words text-sm text-muted-foreground">
        {session.checkpointReached ? "Stopping point reached" : "Stopping point"}: {session.checkpoint}
      </p>}
      {session.breakNote && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/35 p-3">
        <p className="min-w-0 break-words text-sm">{session.breakNote}</p>
        <button type="button" className={button} aria-pressed={!!session.cueSaved} onClick={() => {
          void update((data) => setSavedCue(data, session.id, !session.cueSaved));
        }}>
          <Bookmark className="size-4" aria-hidden="true" /> {session.cueSaved ? "Remove saved cue" : "Save as study cue"}
        </button>
      </div>}
      <details>
        <summary className="w-fit cursor-pointer rounded text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary">{session.reflection || session.feedback ? "Edit reflection" : "Add a reflection"}</summary>
        <form className="mt-3 grid gap-4" onSubmit={async (event) => {
          event.preventDefault();
          await update((data) => ({
            ...data,
            sessions: data.sessions.map((entry) => entry.id === session.id ? {
              ...entry, reflection: reflection.trim() || undefined,
              feedback: Object.values(feedback).some((value) => value !== undefined) ? feedback : undefined,
              experimentHelpful,
            } : entry),
          }));
          setSaved(true);
        }}>
          <label className="grid gap-1.5 text-sm">
            <span>How did it go? (optional)</span>
            <textarea className={field} rows={3} maxLength={1500} value={reflection} onChange={(event) => { setReflection(event.target.value); setSaved(false); }} />
          </label>
          <fieldset className="grid gap-3">
            <legend className="mb-2 text-sm font-medium">Session feedback (optional)</legend>
            {Object.entries(feedbackFields).map(([key, choice]) => {
              const fieldKey = key as keyof typeof feedbackFields;
              return <label className="grid gap-1.5 text-sm" key={key}>
                <span>{choice.label}</span>
                <select className={field} value={feedback[fieldKey] ?? ""} onChange={(event) => {
                  setFeedback({ ...feedback, [key]: event.target.value ? Number(event.target.value) : undefined });
                  setSaved(false);
                }}>
                  <option value="">Skip</option>
                  <option value={1}>1 · {choice.low}</option>
                  <option value={2}>2</option>
                  <option value={3}>3 · Neutral</option>
                  <option value={4}>4</option>
                  <option value={5}>5 · {choice.high}</option>
                </select>
              </label>;
            })}
          </fieldset>
          {session.experimentTried && <label className="grid gap-1.5 text-sm">
            <span>Did leaving a next step help?</span>
            <select className={field} value={experimentHelpful === undefined ? "" : String(experimentHelpful)} onChange={(event) => {
              setExperimentHelpful(event.target.value ? event.target.value === "true" : undefined);
              setSaved(false);
            }}>
              <option value="">Skip</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={button}>Save reflection</button>
            {saved && <span className="text-sm text-muted-foreground" role="status">Reflection saved.</span>}
          </div>
        </form>
      </details>
    </article>
  );
}

export function HistoryView({ headingRef, data, update, busySession }: {
  headingRef: RefObject<HTMLHeadingElement | null>; data: HavenData; update: Update; busySession: boolean;
}) {
  const { sessions, transitions, preferences } = data;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [backup, setBackup] = useState<HavenData | null>(null);
  const [readingBackup, setReadingBackup] = useState(false);
  const [notice, setNotice] = useState("");
  const totals = studyTotals(sessions);
  const entries = [...sessions].sort((first, second) => second.startedAt - first.startedAt);
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <header>
        <h2 ref={headingRef} tabIndex={-1} className="font-serif text-3xl focus-visible:outline-2 focus-visible:outline-primary">Session history</h2>
        <p className="mt-2 text-sm text-muted-foreground">Review your focus time, breaks, and reflections.</p>
      </header>
      {entries.length > 0 ? <>
        <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
          <div><dt className="text-sm text-muted-foreground">Sessions</dt><dd className="font-serif text-xl">{sessions.length}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Focus time</dt><dd className="font-serif text-xl">{duration(totals.focusSeconds)}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Break time</dt><dd className="font-serif text-xl">{duration(totals.breakSeconds)}</dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">{totals.modes.timer} Timer · {totals.modes.flow} Flow · {totals.modes.chill} Chill</p>
        <div className="grid gap-3">{entries.map((session) => <SessionEntry key={session.id} session={session} update={update} />)}</div>
      </> : <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <History className="mb-3 size-5" aria-hidden="true" /> Your finished sessions will appear here.
      </div>}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h3 className="font-serif text-xl">Your data</h3>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={() => downloadJson("haven-personal-export.json", data)}><Download className="size-4" aria-hidden="true" /> Export my data</button>
          <label className={`${button} relative ${busySession || readingBackup ? "opacity-50" : "cursor-pointer"} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}>
            <Upload className="size-4" aria-hidden="true" /> Import a personal backup
            <input className="sr-only" type="file" accept=".json,application/json" disabled={busySession || readingBackup}
              onChange={async (event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (!file) return;
                setReadingBackup(true);
                setBackup(null);
                setNotice("");
                try {
                  setBackup(readSnapshot(JSON.parse(await file.text())));
                } catch {
                  setNotice("Choose a personal backup from Export my data.");
                } finally {
                  input.value = "";
                  setReadingBackup(false);
                }
              }} />
          </label>
          {(sessions.length > 0 || transitions.length > 0) && <button className={button} onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden="true" /> Clear device history</button>}
        </div>
        {busySession && <p className="text-sm text-muted-foreground">Finish the active session before restoring a backup.</p>}
        {backup && <div className="grid gap-2 rounded-xl border border-border p-3">
          <p className="text-sm">Restore {backup.sessions.length} sessions and {backup.tasks.length} tasks? This replaces this browser’s Haven data. You can export a copy first.</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={busySession} onClick={async () => {
              await update(() => backup);
              setBackup(null);
              setNotice("Backup restored.");
            }}>Restore backup</button>
            <button className={button} onClick={() => setBackup(null)}>Cancel restore</button>
          </div>
        </div>}
        {confirmDelete && <div className="grid gap-2 rounded-xl border border-border p-3">
          <p className="text-sm">Delete finished sessions, transitions, and reflections from this device?</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={async () => {
              await update((saved) => ({ ...saved, sessions: [], transitions: [] }));
              setConfirmDelete(false);
              setNotice("Device history cleared.");
            }}>Delete device history</button>
            <button className={button} onClick={() => setConfirmDelete(false)}>Cancel</button>
          </div>
        </div>}
        <div className="space-y-2 border-t border-border pt-3">
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 accent-primary" checked={preferences.researchConsent} onChange={(event) => {
              const checked = event.target.checked;
              void update((saved) => ({ ...saved, preferences: { ...saved.preferences, researchConsent: checked } }));
            }} />
            Enable research export
          </label>
          <p className="text-sm text-muted-foreground">This download contains durations, study experiences, optional ratings, and counts. It omits names, dates, account identifiers, and anything you typed. You choose whether to share it.</p>
          {preferences.researchConsent && <button className={button} onClick={() => downloadJson("haven-research-export.json", researchExport(data))}>
            <Download className="size-4" aria-hidden="true" /> Download research export
          </button>}
        </div>
        {notice && <p role="status" className="text-sm">{notice}</p>}
      </section>
    </section>
  );
}
