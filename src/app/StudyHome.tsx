import type { RefObject } from "react";
import { ArrowRight, Bookmark, Plus } from "lucide-react";
import { pickUpLastTask } from "./data";
import type { HavenData, StudyStart } from "./data";
import { focusRing, panelClass, primaryButton, secondaryButton } from "./studyStyles";

export function StudyHome({ headingRef, data, onStart, onDemo, onHistory }: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  data: HavenData;
  onStart: (seed?: StudyStart) => void;
  onDemo: () => void;
  onHistory: () => void;
}) {
  const next = pickUpLastTask(data);
  const saved = [...data.sessions].filter((session) => session.cueSaved && session.breakNote)
    .sort((first, second) => second.endedAt - first.endedAt).slice(0, 3);

  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 ref={headingRef} tabIndex={-1} className={`font-serif text-3xl ${focusRing}`}>Today</h2>
      <button className={primaryButton} onClick={() => onStart()}><Plus className="size-4" aria-hidden="true" /> Start new session</button>
    </header>

    {next ? <section className={`space-y-3 ${panelClass}`}>
      <h3 className="font-serif text-xl">Next up</h3>
      {next.taskName && <p className="break-words font-medium">{next.taskName}</p>}
      {next.startingCue && <p className="break-words text-sm text-muted-foreground">{next.startingCue}</p>}
      {next.checkpoint && <p className="break-words text-sm text-muted-foreground">Stopping point · {next.checkpoint}</p>}
      <button className={secondaryButton} onClick={() => onStart(next)}>
        Continue studying <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </section> : <section className={`space-y-3 ${panelClass}`}>
      <h3 className="font-serif text-xl">Ready to study?</h3>
      <p className="text-sm text-muted-foreground">Start a session or try a short example of taking a break and coming back to a task.</p>
      <button className={secondaryButton} onClick={onDemo}>Try a sample session</button>
    </section>}

    <section aria-labelledby="study-cues-heading" className={`space-y-4 ${panelClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="study-cues-heading" className="flex items-center gap-2 font-serif text-xl"><Bookmark className="size-4 text-primary" aria-hidden="true" /> Saved study cues</h3>
        {saved.length > 0 && <button className={secondaryButton} onClick={onHistory}>See history</button>}
      </div>
      {saved.length ? <ul className="space-y-3">
        {saved.map((session) => <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3" key={session.id}>
          <div className="min-w-0 space-y-1">
            <p className="break-words text-sm">{session.breakNote}</p>
            {session.taskName && <p className="break-words text-xs text-muted-foreground">{session.taskName}</p>}
          </div>
          <button className={secondaryButton} onClick={() => onStart({ startingCue: session.breakNote })}>Use this cue</button>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Save a helpful next step from History to reuse it here.</p>}
    </section>
  </section>;
}
