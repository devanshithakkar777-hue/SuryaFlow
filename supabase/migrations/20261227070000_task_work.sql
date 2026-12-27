-- Field work: planned visits, checklists, required files, office review and a task history.
-- Adds to the schema only. Starts from the functions of 20261226001500.
-- Lock order everywhere: application first, then task.

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------

alter table public.tasks
  add column priority text not null default 'normal' check (priority in ('normal', 'high')),
  add column category text not null default 'other' check (category in
    ('site_visit', 'installation', 'inspection', 'quality_check', 'documents', 'follow_up', 'handover', 'other')),
  -- The task cannot be marked done before a file is attached to it.
  add column evidence_required boolean not null default false,
  -- When somebody plans to be on site. due_on stays the day the work must be finished.
  add column visit_on date,
  add column visit_from time,
  add column visit_to time,
  add column blocker text check (blocker in
    ('customer_away', 'no_access', 'material_missing', 'weather', 'safety', 'other')),
  -- What the technician reported on finishing. Never an official decision.
  add column outcome text check (outcome in ('completed', 'follow_up')),
  -- The office's own check of finished field work.
  add column review text check (review in ('waiting', 'accepted', 'returned')),
  add column reviewed_by uuid,
  add column reviewed_at timestamptz,
  add column version int not null default 1,
  add foreign key (org_id, reviewed_by) references public.profiles (org_id, id),
  add constraint tasks_visit_window check (
    (visit_from is null and visit_to is null)
    or (visit_on is not null and visit_from is not null and (visit_to is null or visit_to > visit_from))),
  add constraint tasks_blocker_state check (blocker is null or status = 'blocked'),
  add constraint tasks_review_state check (review is distinct from 'waiting' or status = 'done');

create index tasks_review_idx on public.tasks (org_id) where review = 'waiting';

-- Clears what only makes sense in the state being left, so every writer keeps the row consistent.
create function private.prepare_task_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'blocked' then new.blocker := null; end if;
  if new.status <> 'done' then
    new.outcome := null;
    if new.review is distinct from 'returned' then
      new.review := null; new.reviewed_by := null; new.reviewed_at := null;
    end if;
  end if;
  new.version := old.version + 1;
  return new;
end $$;
create trigger prepare before update on public.tasks
  for each row when (old.* is distinct from new.*) execute function private.prepare_task_update();

-- ---------------------------------------------------------------------------
-- Task history
-- ---------------------------------------------------------------------------
-- audit_log keeps every column change for the owner. This is the readable history of one task,
-- with reasons, and the record that notifications are made from.

create table public.task_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  task_id uuid not null,
  kind text not null check (kind in
    ('created', 'status', 'note', 'assigned', 'due_date', 'visit', 'edited', 'review')),
  from_value text,
  to_value text,
  reason text,
  -- Null when the server acted.
  actor_id uuid,
  at timestamptz not null default clock_timestamp(),
  foreign key (org_id, application_id, task_id) references public.tasks (org_id, application_id, id),
  foreign key (org_id, actor_id) references public.profiles (org_id, id)
);
create index task_events_task_idx on public.task_events (org_id, task_id, id);

create trigger append_only before update or delete on public.task_events
  for each row execute function private.forbid_change();

-- Written by a trigger, so no code path can change a task without leaving a line here.
-- A function gives its reason through the transaction-local setting; without one, a new note is it.
create function private.record_task_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := nullif(current_setting('suryaflow.task_reason', true), '');
  v_actor uuid := (select id from public.profiles where id = auth.uid() and org_id = new.org_id);
begin
  if tg_op = 'INSERT' then
    insert into public.task_events (org_id, application_id, task_id, kind, to_value, actor_id)
      values (new.org_id, new.application_id, new.id, 'created', new.assignee_id::text, v_actor);
    return new;
  end if;
  if v_reason is null and new.progress_note is distinct from old.progress_note then
    v_reason := new.progress_note;
  end if;

  insert into public.task_events (org_id, application_id, task_id, kind, from_value, to_value, reason, actor_id)
  select new.org_id, new.application_id, new.id, c.kind, c.from_value, c.to_value, v_reason, v_actor
  from (values
    ('review', old.review, new.review, new.review in ('accepted', 'returned') and new.review is distinct from old.review),
    ('status', old.status::text, new.status::text,
      new.status <> old.status and not (new.review is not distinct from 'returned' and old.review is distinct from 'returned')),
    ('note', null, null, new.status = old.status and
      (new.progress_note is distinct from old.progress_note or new.blocker is distinct from old.blocker)),
    ('assigned', old.assignee_id::text, new.assignee_id::text, new.assignee_id is distinct from old.assignee_id),
    ('due_date', old.due_on::text, new.due_on::text, new.due_on is distinct from old.due_on),
    ('visit', concat_ws(' ', old.visit_on, old.visit_from, old.visit_to), concat_ws(' ', new.visit_on, new.visit_from, new.visit_to),
      (new.visit_on, new.visit_from, new.visit_to) is distinct from (old.visit_on, old.visit_from, old.visit_to)),
    ('edited', null, null, (new.title, new.instructions, new.priority, new.category, new.evidence_required)
      is distinct from (old.title, old.instructions, old.priority, old.category, old.evidence_required))
  ) as c(kind, from_value, to_value, changed)
  where c.changed;
  return new;
end $$;
create trigger record_event after insert or update on public.tasks
  for each row execute function private.record_task_event();

-- ---------------------------------------------------------------------------
-- Checklists
-- ---------------------------------------------------------------------------
-- The installer's own working lists. They are not official requirements, and finishing one
-- never changes the stage of an application.

create function private.valid_checklist(p_items jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 40 then false
    else (select bool_and(coalesce(
      item ->> 'section' in ('site_preparation', 'installation', 'quality_review', 'evidence', 'handover')
      and length(trim(item ->> 'label')) between 3 and 160
      and jsonb_typeof(item -> 'required') = 'boolean', false)) from jsonb_array_elements(p_items) item) end
$$;

create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  name text not null check (length(trim(name)) between 3 and 80),
  items jsonb not null check (private.valid_checklist(items)),
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index checklist_templates_name_idx on public.checklist_templates (org_id, lower(name));
create trigger touch before update on public.checklist_templates
  for each row execute function private.touch_updated_at();

-- Copied from a template when it is put on a task, so editing the template never rewrites past work.
create table public.task_checklist_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  task_id uuid not null,
  position int not null,
  section text not null,
  label text not null,
  is_required boolean not null,
  state text not null default 'todo' check (state in ('todo', 'done', 'not_needed')),
  note text,
  updated_by uuid,
  updated_at timestamptz,
  unique (task_id, position),
  foreign key (org_id, application_id, task_id) references public.tasks (org_id, application_id, id),
  foreign key (org_id, updated_by) references public.profiles (org_id, id),
  check (state <> 'not_needed' or length(trim(note)) >= 3)
);

create trigger audit after insert or update or delete on public.checklist_templates
  for each row execute function private.write_audit();
create trigger audit after update or delete on public.task_checklist_items
  for each row execute function private.write_audit();

-- ---------------------------------------------------------------------------
-- Who can read what
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['task_events', 'checklist_templates', 'task_checklist_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('revoke truncate on public.%I from service_role', t);
  end loop;
end $$;

create policy office_reads on public.checklist_templates for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
-- The task's own policy decides: the office, or the technician it is assigned to now.
create policy read_with_task on public.task_events for select to authenticated
  using (org_id = (select private.current_org())
         and exists (select 1 from public.tasks t where t.org_id = task_events.org_id and t.id = task_id));
create policy read_with_task on public.task_checklist_items for select to authenticated
  using (org_id = (select private.current_org())
         and exists (select 1 from public.tasks t where t.org_id = task_checklist_items.org_id and t.id = task_id));

-- Changed: a technician sees the field files of the tasks they hold now, whoever added them, and
-- no longer keeps their own uploads once the task is given to someone else.
drop policy read_documents on public.documents;
create policy read_documents on public.documents for select to authenticated
  using (org_id = (select private.current_org())
         and ((select private.is_office())
              or (task_id is not null
                  and exists (select 1 from public.document_types d where d.code = document_type and d.field_can_upload)
                  and exists (select 1 from public.tasks t where t.org_id = documents.org_id and t.id = task_id
                                and t.assignee_id = (select auth.uid())))));

-- ---------------------------------------------------------------------------
-- Writes
-- ---------------------------------------------------------------------------

create function private.check_version(p_task public.tasks, p_expected int) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_expected is not null and p_expected <> p_task.version then
    raise exception 'Someone else has just changed this task. Reload the page and check it.';
  end if;
end $$;

-- Changed: plans a visit, sets priority, category and required files, puts a checklist on the task,
-- and asks for a reason where a change affects work under way.
drop function public.save_task(uuid, text, text, uuid, date, uuid);
create function public.save_task(
  p_application_id uuid, p_title text, p_instructions text default null,
  p_assignee_id uuid default null, p_due_on date default null, p_id uuid default null,
  p_priority text default 'normal', p_category text default 'other', p_evidence_required boolean default false,
  p_visit_on date default null, p_visit_from time default null, p_visit_to time default null,
  p_checklist_id uuid default null, p_reason text default null, p_expected_version int default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_status public.application_status;
  v_task public.tasks;
  v_role public.staff_role;
  v_reason text := nullif(trim(p_reason), '');
  v_today date := private.today_in_india();
  v_items jsonb;
  v_id uuid;
begin
  select status into v_status from public.applications
    where org_id = v_org and id = p_application_id for update;
  if v_status is null or v_status not in ('open', 'on_hold') then
    raise exception 'Tasks can only be added or changed on a live application.';
  end if;
  if p_id is not null then
    select * into v_task from public.tasks
      where org_id = v_org and application_id = p_application_id and id = p_id for update;
    if v_task.id is null then raise exception 'That task was not found.'; end if;
    if v_task.status in ('done', 'cancelled') then
      raise exception 'This task is closed. Reopen it before changing it.';
    end if;
    perform private.check_version(v_task, p_expected_version);
  end if;

  if p_assignee_id is not null then
    select role into v_role from public.profiles where org_id = v_org and id = p_assignee_id and is_active;
    if v_role is null and p_assignee_id is distinct from v_task.assignee_id then
      raise exception 'Choose an active team member.';
    end if;
  end if;
  if p_due_on < v_today and p_due_on is distinct from v_task.due_on then
    raise exception 'The due date cannot be in the past.';
  end if;
  if p_visit_on < v_today and p_visit_on is distinct from v_task.visit_on then
    raise exception 'The visit cannot be planned in the past.';
  end if;
  if (p_visit_from is not null or p_visit_to is not null) and p_visit_on is null then
    raise exception 'Choose the day of the visit.';
  end if;
  if p_visit_to is not null and (p_visit_from is null or p_visit_to <= p_visit_from) then
    raise exception 'The visit must end after it starts.';
  end if;
  if v_reason is null and v_task.status in ('in_progress', 'blocked')
     and p_assignee_id is distinct from v_task.assignee_id then
    raise exception 'Work has started on this task. Say why someone else takes over.';
  end if;
  if v_reason is null and v_task.due_on < v_today and (p_due_on is null or p_due_on > v_task.due_on) then
    raise exception 'This task is overdue. Say why it gets a later date.';
  end if;
  if p_checklist_id is not null then
    select items into v_items from public.checklist_templates
      where org_id = v_org and id = p_checklist_id and is_active;
    if v_items is null then raise exception 'That checklist was not found.'; end if;
    if exists (select 1 from public.task_checklist_items where org_id = v_org and task_id = p_id) then
      raise exception 'This task already has a checklist.';
    end if;
  end if;

  perform set_config('suryaflow.task_reason', coalesce(v_reason, ''), true);
  if p_id is null then
    insert into public.tasks
      (org_id, application_id, title, instructions, is_field_task, assignee_id, due_on, created_by,
       priority, category, evidence_required, visit_on, visit_from, visit_to)
    values (v_org, p_application_id, trim(p_title), nullif(trim(p_instructions), ''),
            coalesce(v_role = 'field', false), p_assignee_id, p_due_on, auth.uid(),
            p_priority, p_category, p_evidence_required, p_visit_on, p_visit_from, p_visit_to)
    returning id into v_id;
  else
    update public.tasks set title = trim(p_title), instructions = nullif(trim(p_instructions), ''),
      -- A technician whose access is off is still a technician.
      is_field_task = case when p_assignee_id is not distinct from v_task.assignee_id then is_field_task
                           else coalesce(v_role = 'field', false) end,
      assignee_id = p_assignee_id, due_on = p_due_on, priority = p_priority, category = p_category,
      evidence_required = p_evidence_required, visit_on = p_visit_on, visit_from = p_visit_from, visit_to = p_visit_to
      where id = p_id returning id into v_id;
  end if;
  if v_items is not null then
    insert into public.task_checklist_items (org_id, application_id, task_id, position, section, label, is_required)
    select v_org, p_application_id, v_id, i.n, i.item ->> 'section', trim(i.item ->> 'label'), (i.item ->> 'required')::boolean
      from jsonb_array_elements(v_items) with ordinality as i(item, n);
  end if;
  perform set_config('suryaflow.task_reason', '', true);
  return v_id;
end $$;

-- Changed: a repeated update is accepted without a second entry, finishing needs the required
-- checklist items and file, and a technician's finished work waits for the office to look at it.
drop function public.set_task_status(uuid, public.task_status, text);
create function public.set_task_status(
  p_id uuid, p_status public.task_status, p_note text default null,
  p_blocker text default null, p_outcome text default null, p_expected_version int default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_office boolean := private.is_office();
  v_application_id uuid;
  v_status public.application_status;
  v_task public.tasks;
  v_note text := nullif(trim(p_note), '');
  v_open int;
begin
  if v_org is null then
    raise exception 'Sign in to update tasks' using errcode = 'insufficient_privilege';
  end if;
  select application_id into v_application_id from public.tasks
    where org_id = v_org and id = p_id and (v_office or assignee_id = auth.uid());
  select status into v_status from public.applications
    where org_id = v_org and id = v_application_id for update;
  select * into v_task from public.tasks
    where org_id = v_org and id = p_id and (v_office or assignee_id = auth.uid()) for update;
  if v_task.id is null then raise exception 'That task was not found.'; end if;

  -- The same tap sent twice, for example after a lost connection.
  if v_task.status = p_status and (
       (p_status = 'done' and v_task.completed_by = auth.uid() and v_note is not distinct from v_task.completion_note)
       or (p_status = 'blocked' and v_note = v_task.progress_note and p_blocker is not distinct from v_task.blocker)
       or (p_status not in ('done', 'blocked') and (v_note is null or v_note = v_task.progress_note))) then
    return;
  end if;

  if not v_office and (v_task.status in ('done', 'cancelled') or p_status in ('open', 'cancelled')) then
    raise exception 'Ask the office to make that change.';
  end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its tasks.';
  end if;
  if v_task.status in ('done', 'cancelled') and p_status <> 'open' then
    raise exception 'This task is closed. Reopen it first.';
  end if;
  perform private.check_version(v_task, p_expected_version);
  if p_status = 'blocked' and coalesce(length(v_note), 0) < 3 then
    raise exception 'Say what is blocking the task.';
  end if;

  if p_status = 'done' then
    if p_outcome = 'follow_up' and v_note is null then
      raise exception 'Say what still needs doing.';
    end if;
    select count(*) into v_open from public.task_checklist_items
      where org_id = v_org and task_id = p_id and is_required and state = 'todo';
    if v_open > 0 then
      raise exception 'Finish the required checklist items first. % left.', v_open;
    end if;
    if v_task.evidence_required and not exists (
      select 1 from public.documents where org_id = v_org and task_id = p_id
        and status in ('pending_review', 'verified')
    ) then
      raise exception 'This task needs a photo or file before it can be finished.';
    end if;
  end if;

  perform set_config('suryaflow.task_reason', coalesce(v_note, ''), true);
  update public.tasks set
    status = p_status,
    progress_note = case when p_status = 'done' then progress_note else coalesce(v_note, progress_note) end,
    blocker = case when p_status = 'blocked' then p_blocker end,
    completion_note = case when p_status = 'done' then v_note end,
    completed_at = case when p_status = 'done' then now() end,
    completed_by = case when p_status = 'done' then auth.uid() end,
    outcome = case when p_status = 'done' then coalesce(p_outcome, 'completed') end,
    review = case when p_status = 'done' and not v_office then 'waiting'
                  when p_status in ('in_progress', 'blocked') then review end,
    reviewed_by = case when p_status in ('in_progress', 'blocked') then reviewed_by end,
    reviewed_at = case when p_status in ('in_progress', 'blocked') then reviewed_at end
  where id = p_id;
  perform set_config('suryaflow.task_reason', '', true);
  if p_status = 'done' then
    update public.applications set last_progress_at = now()
      where org_id = v_org and id = v_task.application_id;
  end if;
end $$;

-- The office looks at finished field work: accept it, or send it back with a reason.
create function public.review_task(
  p_id uuid, p_accept boolean, p_reason text default null, p_expected_version int default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application_id uuid;
  v_status public.application_status;
  v_task public.tasks;
  v_reason text := nullif(trim(p_reason), '');
begin
  select application_id into v_application_id from public.tasks where org_id = v_org and id = p_id;
  select status into v_status from public.applications where org_id = v_org and id = v_application_id for update;
  select * into v_task from public.tasks where org_id = v_org and id = p_id for update;
  if v_task.id is null then raise exception 'That task was not found.'; end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its tasks.';
  end if;
  if v_task.review is distinct from 'waiting' then
    raise exception 'This task is not waiting for review. Reload the page and check it.';
  end if;
  perform private.check_version(v_task, p_expected_version);
  if not p_accept and coalesce(length(v_reason), 0) < 3 then
    raise exception 'Say what needs to be done again.';
  end if;

  perform set_config('suryaflow.task_reason', coalesce(v_reason, ''), true);
  if p_accept then
    update public.tasks set review = 'accepted', reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
  else
    update public.tasks set review = 'returned', reviewed_by = auth.uid(), reviewed_at = now(),
      status = 'open', progress_note = v_reason, completion_note = null, completed_at = null, completed_by = null
      where id = p_id;
  end if;
  perform set_config('suryaflow.task_reason', '', true);
end $$;

create function public.set_checklist_item(p_item_id uuid, p_state text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_office boolean := private.is_office();
  v_item public.task_checklist_items;
  v_application public.application_status;
  v_task public.tasks;
  v_note text := nullif(trim(p_note), '');
begin
  if v_org is null then
    raise exception 'Sign in to update tasks' using errcode = 'insufficient_privilege';
  end if;
  select * into v_item from public.task_checklist_items where org_id = v_org and id = p_item_id;
  select status into v_application from public.applications
    where org_id = v_org and id = v_item.application_id for update;
  select * into v_task from public.tasks
    where org_id = v_org and id = v_item.task_id and (v_office or assignee_id = auth.uid()) for update;
  if v_task.id is null then raise exception 'That checklist item was not found.'; end if;
  if v_application not in ('open', 'on_hold') or v_task.status in ('done', 'cancelled') then
    raise exception 'This task is closed, so its checklist cannot change.';
  end if;
  if p_state = 'not_needed' and coalesce(length(v_note), 0) < 3 then
    raise exception 'Say why this item is not needed.';
  end if;
  update public.task_checklist_items
    set state = p_state, note = v_note, updated_by = auth.uid(), updated_at = now()
    where id = p_item_id and (state, note) is distinct from (p_state, v_note);
end $$;

create function public.save_checklist_template(p_name text, p_items jsonb, p_is_active boolean default true, p_id uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_id uuid;
begin
  if not coalesce(private.valid_checklist(p_items), false) then
    raise exception 'Add between 1 and 40 items, each with 3 to 160 characters.';
  end if;
  if exists (select 1 from public.checklist_templates
             where org_id = v_org and lower(name) = lower(trim(p_name)) and id is distinct from p_id) then
    raise exception 'A checklist with that name already exists.';
  end if;
  if p_id is null then
    insert into public.checklist_templates (org_id, name, items, is_active)
      values (v_org, trim(p_name), p_items, p_is_active) returning id into v_id;
  else
    update public.checklist_templates set name = trim(p_name), items = p_items, is_active = p_is_active
      where org_id = v_org and id = p_id returning id into v_id;
    if v_id is null then raise exception 'That checklist was not found.'; end if;
  end if;
  return v_id;
end $$;

-- Changed: adds the name of the person in the office who looks after the case.
drop function public.my_task_sites();
create function public.my_task_sites() returns table (
  task_id uuid, reference_no bigint, customer_name text, customer_phone text,
  site_address text, site_city text, site_pincode text, capacity_kwp numeric, office_contact text
)
language sql stable security definer set search_path = '' as $$
  select t.id, a.reference_no, c.full_name, c.phone, a.site_address, a.site_city, a.site_pincode, a.capacity_kwp,
         p.full_name
  from public.tasks t
  join public.applications a on a.org_id = t.org_id and a.id = t.application_id
  join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
  join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id
  where t.org_id = private.current_org() and t.assignee_id = auth.uid()
    and t.status in ('open', 'in_progress', 'blocked')
$$;

-- What a technician may still see of a finished job: which case and town, not the customer.
create function public.my_finished_sites() returns table (task_id uuid, reference_no bigint, site_city text)
language sql stable security definer set search_path = '' as $$
  select t.id, a.reference_no, a.site_city
  from public.tasks t join public.applications a on a.org_id = t.org_id and a.id = t.application_id
  where t.org_id = private.current_org() and t.assignee_id = auth.uid() and t.status = 'done'
$$;

-- ---------------------------------------------------------------------------
-- Application timeline
-- ---------------------------------------------------------------------------

-- Changed: adds the last part, from task_events.
create or replace view public.application_activity with (security_invoker = true) as
select e.org_id, e.application_id, e.recorded_at as at, e.recorded_by as actor_id,
       case e.kind when 'move_back' then 'stage_moved_back' when 'import' then 'stage_imported'
                   else 'stage_recorded' end::text as kind,
       s.label as detail
  from public.stage_events e join public.scheme_stages s on s.id = e.to_stage_id
union all
select d.org_id, d.application_id, d.uploaded_at, d.uploaded_by, 'document_uploaded', t.label
  from public.documents d join public.document_types t on t.code = d.document_type
union all
select d.org_id, d.application_id, d.reviewed_at, d.reviewed_by, 'document_' || d.status, t.label
  from public.documents d join public.document_types t on t.code = d.document_type
  where d.status in ('verified', 'rejected') and d.reviewed_at is not null
union all
select k.org_id, k.application_id, k.completed_at, k.completed_by, 'task_completed', k.title
  from public.tasks k where k.status = 'done'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'task_created', l.after ->> 'title'
  from public.audit_log l
  where l.entity = 'tasks' and l.action = 'insert' and l.actor_id is not null
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'status_changed',
       replace(l.after ->> 'status', '_', ' ') || coalesce(': ' || (l.after ->> 'status_reason'), '')
  from public.audit_log l
  where l.entity = 'applications' and l.action = 'update' and l.actor_id is not null and l.after ? 'status'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'details_updated', changed.names
  from public.audit_log l
  cross join lateral (
    select string_agg(replace(replace(k, '_id', ''), '_', ' '), ', ' order by k) as names
    from jsonb_object_keys(l.after) k
    where k not in ('updated_at', 'last_progress_at', 'current_stage_id', 'status', 'status_reason',
                    'status_evidence_id', 'documents_recheck_since')
  ) changed
  where l.entity = 'applications' and l.action = 'update' and l.actor_id is not null and changed.names is not null
union all
-- Every update to a task, with its note. The task row keeps only the latest one.
select l.org_id, l.application_id, l.at, l.actor_id,
       case l.after ->> 'status' when 'blocked' then 'task_blocked' when 'in_progress' then 'task_started'
            when 'open' then 'task_reopened' when 'cancelled' then 'task_cancelled' else 'task_noted' end,
       k.title || coalesce(': ' || (l.after ->> 'progress_note'), '')
  from public.audit_log l join public.tasks k on k.org_id = l.org_id and k.id = l.entity_id
  where l.entity = 'tasks' and l.action = 'update' and l.actor_id is not null
    and (l.after ? 'status' or l.after ? 'progress_note') and l.after ->> 'status' is distinct from 'done'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'document_reopened',
       t.label || coalesce(': ' || (l.after ->> 'reopen_reason'), '')
  from public.audit_log l
  join public.documents d on d.org_id = l.org_id and d.id = l.entity_id
  join public.document_types t on t.code = d.document_type
  where l.entity = 'documents' and l.action = 'update' and l.actor_id is not null
    and l.before ->> 'status' = 'verified' and l.after ->> 'status' = 'pending_review'
union all
-- The decision that was reopened. The document row no longer holds it.
select l.org_id, l.application_id, (l.before ->> 'reviewed_at')::timestamptz, (l.before ->> 'reviewed_by')::uuid,
       'document_verified', t.label
  from public.audit_log l
  join public.documents d on d.org_id = l.org_id and d.id = l.entity_id
  join public.document_types t on t.code = d.document_type
  where l.entity = 'documents' and l.action = 'update'
    and l.before ->> 'status' = 'verified' and l.after ->> 'status' = 'pending_review'
union all
-- Who holds a task, when it is planned, and work the office accepted. Notes and status changes are above.
select v.org_id, v.application_id, v.at, v.actor_id,
       case v.kind when 'assigned' then 'task_assigned' when 'review' then 'task_accepted' else 'task_rescheduled' end,
       k.title || coalesce(': ' || v.reason, '')
  from public.task_events v join public.tasks k on k.org_id = v.org_id and k.id = v.task_id
  where v.actor_id is not null
    and (v.kind in ('assigned', 'due_date', 'visit') or (v.kind = 'review' and v.to_value = 'accepted'));

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke all on function private.prepare_task_update(), private.record_task_event(),
  private.check_version(public.tasks, int) from public;
-- The check constraint runs as the server role too.
revoke all on function private.valid_checklist(jsonb) from public;
grant usage on schema private to service_role;
grant execute on function private.valid_checklist(jsonb) to service_role;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname in
             ('save_task', 'set_task_status', 'review_task', 'set_checklist_item', 'save_checklist_template',
              'my_task_sites', 'my_finished_sites') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
