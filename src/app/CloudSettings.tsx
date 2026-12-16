import { useEffect, useRef, useState } from "react";
import { cloud, readCloud, writeCloud } from "./cloud";
import type { CloudSnapshot } from "./cloud";
import type { HavenData } from "./data";

const button = "inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-secondary/40 px-4 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary";
type Operation = "upload" | "restore" | "delete";

export function CloudSettings({ data, update, busySession }: {
  data: HavenData;
  update: (updater: (saved: HavenData) => HavenData) => Promise<HavenData>;
  busySession: boolean;
}) {
  const client = cloud;
  const [account, setAccount] = useState<{ id: string; email: string } | null>(null);
  const accountId = useRef<string | null>(null);
  const [email, setEmail] = useState("");
  const [remote, setRemote] = useState<CloudSnapshot | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!cloud) return;
    const { data: { subscription } } = cloud.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if ((user?.id ?? null) !== accountId.current) {
        accountId.current = user?.id ?? null;
        setRemote(null);
        setOperation(null);
      }
      setAccount(user ? { id: user.id, email: user.email ?? "Signed in" } : null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cloud action failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!account || !remote || !operation || busySession) return;
    const id = account.id;
    await run(async () => {
      if (operation === "restore") {
        const latest = await readCloud();
        if (id !== accountId.current) return;
        if (latest.revision !== remote.revision || !latest.snapshot) {
          setRemote(latest);
          setOperation(null);
          setMessage("Cloud data changed. Review the new version before restoring.");
          return;
        }
        const snapshot = latest.snapshot;
        const restored = await update((saved) => JSON.stringify(saved) === JSON.stringify(data) ? snapshot : saved);
        setMessage(restored === snapshot ? "Cloud data restored to this device." : "Device data changed. Review it before restoring.");
      } else {
        const snapshot = operation === "upload" ? data : null;
        const revision = await writeCloud(remote.revision, snapshot);
        if (id !== accountId.current) return;
        setRemote({ revision, snapshot });
        setMessage(snapshot ? "Device data saved to your cloud account." : "Cloud data deleted.");
      }
      setOperation(null);
    });
  }

  if (!client) return null;
  return <section className="space-y-3 border-t border-border pt-4">
    <h3 className="font-serif text-xl">Cloud backup</h3>
    <p className="text-sm text-muted-foreground">Cloud backup is optional. Saving a copy uploads your preferences, tasks, session history, and reflections to your account.</p>
    {!account ? <form className="space-y-2" onSubmit={(event) => {
      event.preventDefault();
      void run(async () => {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href },
        });
        if (error) throw error;
        setMessage("Check your email for the sign-in link. Open it in this browser.");
      });
    }}>
      <label className="grid gap-1.5 text-sm">
        Email address
        <input type="email" autoComplete="email" required className="min-h-11 rounded-xl border border-border bg-background px-3" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <button type="submit" className={button} disabled={busy}>Email a sign-in link</button>
    </form> : <>
      <p className="break-words text-sm">{account.email}</p>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy} onClick={() => void run(async () => {
          const latest = await readCloud();
          if (account.id !== accountId.current) return;
          setRemote(latest);
          setOperation(null);
          setMessage(latest.snapshot ? `Cloud copy available · ${latest.snapshot.sessions.length} sessions.` : "There’s no cloud copy yet.");
        })}>{remote ? "Refresh cloud status" : "Check cloud status"}</button>
        <button className={button} disabled={busy} onClick={() => void run(async () => {
          const { error } = await client.auth.signOut({ scope: "local" });
          if (error) throw error;
          setMessage("Signed out. This device keeps its Haven data.");
        })}>Sign out</button>
      </div>
      {remote && !operation && <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy || busySession} onClick={() => setOperation("upload")}>Save device copy</button>
        {remote.snapshot && <>
          <button className={button} disabled={busy || busySession} onClick={() => setOperation("restore")}>Restore cloud copy</button>
          <button className={button} disabled={busy || busySession} onClick={() => setOperation("delete")}>Delete cloud copy</button>
        </>}
      </div>}
      {operation && <div className="space-y-2 rounded-xl border border-border p-3">
        <p className="text-sm">{operation === "upload" ? "Save this device’s study data to your account? It replaces the existing cloud copy." : operation === "restore" ? "Replace this device’s Haven data with the cloud copy? You can export your current data from History first." : "Delete the copy saved to your account? Data on this device will stay available."}</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={busy || busySession} onClick={() => void confirm()}>Confirm</button>
          <button className={button} disabled={busy} onClick={() => setOperation(null)}>Cancel</button>
        </div>
      </div>}
      {busySession && <p className="text-sm text-muted-foreground">Finish or reset the active session before changing saved data.</p>}
    </>}
    {message && <p className="text-sm" role="status">{message}</p>}
  </section>;
}
