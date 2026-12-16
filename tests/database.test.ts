import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { emptyData } from "../src/app/data.ts";
import { completedSession, endClock, pauseClock, startClock } from "../src/app/session.ts";

const alice = "e1ef6290-06fc-4ab6-b1f0-7a6af7545afe";
const bob = "cc81f427-7dfa-47ce-88f5-1f4f2cf32834";

test("Postgres isolates owners, saves events atomically, rejects stale writes, and deletes copies", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;
      create role anon;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      grant usage on schema auth to authenticated, anon;
      insert into auth.users values ('${alice}'), ('${bob}');
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/20261216000100_haven_storage.sql", import.meta.url), "utf8"));
    const login = async (id: string) => {
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    };
    const read = async () => (await db.query<{ payload: { revision: number; snapshot: unknown } }>("select public.haven_read() as payload")).rows[0].payload;
    const write = (revision: number, payload: unknown) => db.query("select public.haven_write($1, $2::jsonb)", [revision, payload === null ? null : JSON.stringify(payload)]);

    await db.exec("set role anon");
    await assert.rejects(() => read(), /permission denied/);
    await login(alice);
    assert.deepEqual(await read(), { revision: 0, snapshot: null });
    const data = emptyData();
    const running = startClock({
      id: "4950076e-ab88-41db-815f-705930d28d63", condition: "manual",
      plan: { mode: "flow", minutes: 25, rest: 0 }, taskName: "Notes",
    }, 1_000);
    const session = completedSession(endClock(pauseClock(running, 10_000), 11_000, "completed"));
    assert.ok(session);
    data.sessions.push(session);
    data.tasks.push({ id: "dc905af6-8173-431e-a8b3-1970e09c7dce", text: "Notes", duration: 25, completed: true });
    await write(0, data);
    assert.deepEqual(await read(), { revision: 1, snapshot: JSON.parse(JSON.stringify(data)) });
    await assert.rejects(() => write(0, data), /revision conflict/);
    await assert.rejects(() => write(1, { ...data, tasks: [data.tasks[0], data.tasks[0]] }), /duplicate key/);
    assert.equal((await read()).revision, 1);
    await login(bob);
    assert.deepEqual(await read(), { revision: 0, snapshot: null });
    assert.equal((await db.query("select * from public.haven_sessions")).rows.length, 0);
    await assert.rejects(() => db.query("insert into public.haven_workspaces (user_id) values ($1)", [alice]), /row-level security/);
    await write(0, emptyData());
    await login(alice);
    await write(1, null);
    assert.deepEqual(await read(), { revision: 2, snapshot: null });
    assert.equal((await db.query("select * from public.haven_session_events")).rows.length, 0);
    await assert.rejects(() => write(1, data), /revision conflict/);
    await login(bob);
    assert.equal((await read()).revision, 1);
  } finally {
    await db.close();
  }
});
