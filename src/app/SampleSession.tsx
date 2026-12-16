import { useEffect, useRef, useState } from "react";
import { Coffee, Sparkles, X } from "lucide-react";
import { advanceClock, keepWorking, remainingSeconds, skipBreak, startBreak, startClock } from "./session";
import { fieldClass, focusRing, primaryButton, secondaryButton } from "./studyStyles";

const SAMPLE_BOUNDARY = 20 * 60_000;
const clockAtBoundary = () => advanceClock(startClock({
  id: "sample", condition: "manual",
  plan: { mode: "timer", minutes: 20, rest: 180 },
}, 0), SAMPLE_BOUNDARY);

export function SampleSession({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [clock, setClock] = useState(clockAtBoundary);
  const [time, setTime] = useState(SAMPLE_BOUNDARY);
  const [note, setNote] = useState("Draft the opening paragraph");
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => { heading.current?.focus(); }, [clock.phase, resumed]);

  const titles = { focus: "Five more minutes", "break-ready": "Your focus block ended", break: "Take a breath", return: "Ready to come back?", done: "Ready to study?" };
  return <dialog
    ref={dialog}
    aria-labelledby="sample-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl space-y-5 overflow-y-auto rounded-3xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-background/80 sm:p-8"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm text-primary"><Sparkles className="size-4" aria-hidden="true" /> Sample session</p>
        <h2 id="sample-title" ref={heading} tabIndex={-1} className={`font-serif text-3xl ${focusRing}`}>{resumed ? "Back to your task" : titles[clock.phase]}</h2>
      </div>
      <button className={`grid size-11 shrink-0 place-items-center rounded-xl hover:bg-secondary ${focusRing}`} aria-label="Close sample" onClick={onClose}><X className="size-5" /></button>
    </div>
    {resumed ? <>
      <p className="text-sm text-muted-foreground">Your next step stays visible while you finish the task.</p>
      {clock.breakNote && <p className="break-words rounded-xl bg-secondary/45 p-3 text-sm">{clock.breakNote}</p>}
      <button className={primaryButton} onClick={onStart}>Start my own session</button>
    </> : clock.phase === "break-ready" ? <>
      <p className="text-sm text-muted-foreground">You’ve been outlining an essay. Keep going while the ideas are fresh, or leave a note to make it easier to return.</p>
      <label className="block space-y-1.5 text-sm font-medium">
        Next step after the break
        <input className={fieldClass} maxLength={180} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={primaryButton} onClick={() => setClock(keepWorking(clock, time))}>Keep going</button>
        <button className={secondaryButton} onClick={() => setClock(startBreak({ ...clock, breakNote: note.trim() }, time))}>
          <Coffee className="size-4" aria-hidden="true" /> Take a break
        </button>
      </div>
    </> : clock.phase === "focus" ? <>
      <p className="text-sm text-muted-foreground">The focus block continues with your task still in place.</p>
      <button className={primaryButton} onClick={() => {
        const boundary = time + remainingSeconds(clock, time) * 1_000;
        setTime(boundary);
        setClock(advanceClock(clock, boundary));
      }}>Jump to the next stopping point</button>
    </> : clock.phase === "break" ? <>
      <p className="text-sm text-muted-foreground">Skip ahead to the end of this example break.</p>
      <button className={primaryButton} onClick={() => {
        setClock(skipBreak(clock, time + 10_000));
        setTime(time + 10_000);
      }}>End sample break</button>
    </> : <>
      {clock.breakNote && <p className="break-words rounded-xl bg-secondary/45 p-3 text-sm">{clock.breakNote}</p>}
      <button className={primaryButton} onClick={() => { setClock(keepWorking(clock, time)); setResumed(true); }}>Resume this task</button>
    </>}
    <p className="text-xs text-muted-foreground">The sample stays out of your study history.</p>
  </dialog>;
}
