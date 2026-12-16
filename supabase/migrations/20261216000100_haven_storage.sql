create table public.haven_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0,
  preferences jsonb,
  updated_at timestamptz not null default now()
);

create table public.haven_tasks (
  user_id uuid not null references public.haven_workspaces(user_id) on delete cascade,
  id uuid not null,
  position integer not null,
  payload jsonb not null,
  primary key (user_id, id)
);

create table public.haven_sessions (
  user_id uuid not null references public.haven_workspaces(user_id) on delete cascade,
  id uuid not null,
  started_at timestamptz not null,
  payload jsonb not null,
  primary key (user_id, id)
);

create table public.haven_session_events (
  user_id uuid not null,
  session_id uuid not null,
  position integer not null,
  payload jsonb not null,
  primary key (user_id, session_id, position),
  foreign key (user_id, session_id) references public.haven_sessions(user_id, id) on delete cascade
);

create table public.haven_transitions (
  user_id uuid not null references public.haven_workspaces(user_id) on delete cascade,
  id uuid not null,
  position integer not null,
  payload jsonb not null,
  primary key (user_id, id)
);

do $$
declare
  relation_name text;
begin
  foreach relation_name in array array[
    'haven_workspaces', 'haven_tasks', 'haven_sessions', 'haven_session_events', 'haven_transitions'
  ]
  loop
    execute format('alter table public.%I enable row level security', relation_name);
    execute format('revoke all on table public.%I from public, anon, authenticated', relation_name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', relation_name);
    execute format(
      'create policy owner_only on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      relation_name
    );
  end loop;
end $$;

create function public.haven_read() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'revision', w.revision,
      'snapshot', case when w.preferences is null then null else jsonb_build_object(
        'version', 1,
        'preferences', w.preferences,
        'tasks', coalesce((
          select jsonb_agg(t.payload order by t.position)
          from public.haven_tasks t where t.user_id = w.user_id
        ), '[]'::jsonb),
        'sessions', coalesce((
          select jsonb_agg(s.payload || jsonb_build_object('events', coalesce((
            select jsonb_agg(e.payload order by e.position)
            from public.haven_session_events e where e.user_id = w.user_id and e.session_id = s.id
          ), '[]'::jsonb)) order by s.started_at desc, s.id)
          from public.haven_sessions s where s.user_id = w.user_id
        ), '[]'::jsonb),
        'transitions', coalesce((
          select jsonb_agg(t.payload order by t.position)
          from public.haven_transitions t where t.user_id = w.user_id
        ), '[]'::jsonb)
      ) end
    )
    from public.haven_workspaces w
    where w.user_id = (select auth.uid())
  ), '{"revision":0,"snapshot":null}'::jsonb);
$$;

create function public.haven_write(expected_revision bigint, input_snapshot jsonb) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  current_revision bigint;
begin
  if owner_id is null then
    raise exception 'Sign in to use Haven cloud storage' using errcode = '42501';
  end if;
  if input_snapshot is not null and (
    input_snapshot->'version' is distinct from '1'::jsonb
    or jsonb_typeof(input_snapshot->'preferences') is distinct from 'object'
    or jsonb_typeof(input_snapshot->'tasks') is distinct from 'array'
    or jsonb_typeof(input_snapshot->'sessions') is distinct from 'array'
    or jsonb_typeof(input_snapshot->'transitions') is distinct from 'array'
  ) then
    raise exception 'Unsupported Haven data format' using errcode = '22023';
  end if;

  insert into public.haven_workspaces(user_id) values (owner_id)
    on conflict (user_id) do nothing;
  select revision into current_revision from public.haven_workspaces where user_id = owner_id for update;
  if current_revision is distinct from expected_revision then
    raise exception 'Haven cloud data revision conflict' using errcode = '40001';
  end if;

  delete from public.haven_tasks where user_id = owner_id;
  delete from public.haven_sessions where user_id = owner_id;
  delete from public.haven_transitions where user_id = owner_id;

  if input_snapshot is not null then
    insert into public.haven_tasks(user_id, id, position, payload)
      select owner_id, (task->>'id')::uuid, ordinal::integer, task
      from jsonb_array_elements(input_snapshot->'tasks') with ordinality as input(task, ordinal);
    insert into public.haven_sessions(user_id, id, started_at, payload)
      select owner_id, (session->>'id')::uuid, to_timestamp((session->>'startedAt')::double precision / 1000), session - 'events'
      from jsonb_array_elements(input_snapshot->'sessions') as input(session);
    insert into public.haven_session_events(user_id, session_id, position, payload)
      select owner_id, (session->>'id')::uuid, ordinal::integer, event
      from jsonb_array_elements(input_snapshot->'sessions') as input(session)
      cross join lateral jsonb_array_elements(session->'events') with ordinality as events(event, ordinal);
    insert into public.haven_transitions(user_id, id, position, payload)
      select owner_id, (transition->>'id')::uuid, ordinal::integer, transition
      from jsonb_array_elements(input_snapshot->'transitions') with ordinality as input(transition, ordinal);
  end if;

  update public.haven_workspaces
  set revision = current_revision + 1, preferences = input_snapshot->'preferences', updated_at = now()
  where user_id = owner_id;
  return current_revision + 1;
end;
$$;

revoke all on function public.haven_read() from public, anon, authenticated;
revoke all on function public.haven_write(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.haven_read() to authenticated;
grant execute on function public.haven_write(bigint, jsonb) to authenticated;
