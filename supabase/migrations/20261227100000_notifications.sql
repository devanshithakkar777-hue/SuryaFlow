-- Notifications inside the app. Adds to the schema only, after 20261227080000.
--
-- Made from task_events by a trigger, so a message exists only for something that was recorded.
-- Nothing is sent outside the app. Reading a message changes nothing about the work it is about.

create table public.notifications (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  recipient_id uuid not null,
  application_id uuid not null,
  task_id uuid not null,
  kind text not null check (kind in
    ('task_assigned', 'task_moved', 'task_rescheduled', 'task_returned', 'task_reopened', 'task_cancelled',
     'task_blocked', 'task_to_check')),
  -- Only the title. Notes, reasons and customer details stay behind the task's own access rule.
  title text not null,
  -- One message for each person, task and save, whatever that save changed.
  event_key text not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  unique (recipient_id, event_key),
  -- Recipient, application and task belong to the same company.
  foreign key (org_id, recipient_id) references public.profiles (org_id, id),
  foreign key (org_id, application_id, task_id) references public.tasks (org_id, application_id, id)
);
create index notifications_inbox_idx on public.notifications (recipient_id, id desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated, service_role;
grant select on public.notifications to authenticated, service_role;
-- Your own messages only. The office cannot read a technician's inbox either.
create policy own_messages on public.notifications for select to authenticated
  using (org_id = (select private.current_org()) and recipient_id = (select auth.uid()));

create function private.notify_task_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_kind text;
  v_to uuid[];
begin
  select * into v_task from public.tasks where org_id = new.org_id and id = new.task_id;

  if new.kind in ('created', 'assigned') then
    v_kind := 'task_assigned';
    v_to := array[new.to_value::uuid];
  elsif new.kind in ('due_date', 'visit') then
    v_kind := 'task_rescheduled';
    v_to := array[v_task.assignee_id];
  elsif new.kind = 'review' and new.to_value = 'returned' then
    v_kind := 'task_returned';
    v_to := array[v_task.assignee_id];
  elsif new.kind = 'status' and new.to_value = 'open' and new.from_value in ('done', 'cancelled') then
    v_kind := 'task_reopened';
    v_to := array[v_task.assignee_id];
  -- A rule names no person. Nobody needs to hear that a problem went away.
  elsif new.kind = 'status' and new.to_value = 'cancelled' and new.actor_id is not null then
    v_kind := 'task_cancelled';
    v_to := array[v_task.assignee_id];
  elsif new.kind = 'status' and (new.to_value = 'blocked' or (new.to_value = 'done' and v_task.review = 'waiting')) then
    v_kind := case new.to_value when 'blocked' then 'task_blocked' else 'task_to_check' end;
    -- The person who looks after the application, or the owners if that person has left.
    select array_agg(p.id) into v_to from public.profiles p
      join public.applications a on a.org_id = p.org_id and a.id = new.application_id
      left join public.profiles carer on carer.org_id = a.org_id and carer.id = a.owner_id and carer.is_active
      where p.org_id = new.org_id and p.id = carer.id
         or (p.org_id = new.org_id and carer.id is null and p.role = 'owner');
  end if;

  insert into public.notifications (org_id, recipient_id, application_id, task_id, kind, title, event_key)
  select new.org_id, p.id, new.application_id, new.task_id, v_kind, v_task.title,
         new.task_id || ':' || pg_catalog.pg_current_xact_id()::text
    from public.profiles p
    -- Nobody is told about what they did themselves.
    where v_kind is not null and p.org_id = new.org_id and p.id = any (v_to) and p.is_active
      and p.id is distinct from auth.uid()
  on conflict do nothing;

  -- The person who had the task until now.
  if new.kind = 'assigned' and new.from_value is not null then
    insert into public.notifications (org_id, recipient_id, application_id, task_id, kind, title, event_key)
    select new.org_id, p.id, new.application_id, new.task_id, 'task_moved', v_task.title,
           new.task_id || ':' || pg_catalog.pg_current_xact_id()::text
      from public.profiles p
      where p.org_id = new.org_id and p.id = new.from_value::uuid and p.is_active and p.id is distinct from auth.uid()
    on conflict do nothing;
  end if;
  return null;
end $$;
create trigger notify after insert on public.task_events
  for each row execute function private.notify_task_event();

-- Marks one message, or all of them, as read. Repeating it changes nothing.
create function public.mark_notifications_read(p_id bigint default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
    where recipient_id = auth.uid() and org_id = private.current_org() and read_at is null
      and (p_id is null or id = p_id);
$$;
revoke all on function public.mark_notifications_read(bigint) from public, anon;
grant execute on function public.mark_notifications_read(bigint) to authenticated;
revoke all on function private.notify_task_event() from public, anon, authenticated;
