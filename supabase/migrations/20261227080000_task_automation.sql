-- Automatic tasks for three recorded facts, a reason for cancelling and reopening, and the task list.
-- Adds to the schema only. Starts from the functions of 20261227070000.
--
-- Fixed rules only: no AI and no timer. An automatic task is an ordinary task that a person can
-- change, hand over, finish or cancel.

-- ---------------------------------------------------------------------------
-- Automatic tasks
-- ---------------------------------------------------------------------------

alter table public.tasks
  -- Which rule added the task. Null when a person did.
  add column rule text check (rule in ('collect_documents', 'replace_document', 'resolve_problem')),
  -- The one cause it was added for.
  add column rule_key text,
  add constraint tasks_rule_key check ((rule is null) = (rule_key is null));
create unique index tasks_one_per_cause_idx on public.tasks (org_id, application_id, rule_key)
  where rule_key is not null and status in ('open', 'in_progress', 'blocked');

-- Changed: a step taken by a rule names no person.
create or replace function private.record_task_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := nullif(current_setting('suryaflow.task_reason', true), '');
  v_actor uuid := (select id from public.profiles where id = auth.uid() and org_id = new.org_id
    and coalesce(current_setting('suryaflow.task_by_rule', true), '') = '');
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

-- The causes that exist now on a live application. since is when the cause appeared, so a new
-- problem is raised again although an earlier task for the same document was closed.
create function private.rule_causes(p_org uuid, p_application uuid) returns table (
  rule text, rule_key text, title text, instructions text, priority text, since timestamptz
)
language sql stable security definer set search_path = '' as $$
  with app as (
    select a.*, (select min(n.position) from public.scheme_stages n
                  where n.scheme_version_id = a.scheme_version_id and n.position > s.position
                    and not n.is_skippable) as next_position
    from public.applications a join public.scheme_stages s on s.id = a.current_stage_id
    where a.org_id = p_org and a.id = p_application
  )
  -- What the next stage needs and nobody has added yet.
  select 'collect_documents', 'collect_documents', 'Collect the documents needed next',
         'Needed: ' || string_agg(t.label, ', ' order by t.label) || '.', 'normal', app.created_at
    from app
    join public.scheme_document_requirements r on r.scheme_version_id = app.scheme_version_id
    join public.document_types t on t.code = r.document_type
    join public.scheme_stages n on n.scheme_version_id = r.scheme_version_id and n.code = r.required_for_stage
    where n.position <= app.next_position and not exists (
      select 1 from public.documents d where d.org_id = p_org and d.application_id = p_application
        and d.document_type = r.document_type and d.status in ('pending_review', 'verified'))
    group by app.created_at
  union all
  -- The latest file of a type was rejected and nothing has replaced it.
  select 'replace_document', 'replace_document:' || latest.id, 'Replace the rejected ' || t.label,
         'Reason: ' || latest.rejection_reason, 'normal', latest.reviewed_at
    from app
    cross join lateral (
      select distinct on (d.document_type) d.* from public.documents d
      where d.org_id = p_org and d.application_id = p_application and d.status = 'rejected'
      order by d.document_type, d.reviewed_at desc, d.id
    ) latest
    join public.document_types t on t.code = latest.document_type
    where exists (select 1 from public.scheme_document_requirements r
                   where r.scheme_version_id = app.scheme_version_id and r.document_type = latest.document_type)
      and not exists (select 1 from public.documents d where d.org_id = p_org and d.application_id = p_application
                       and d.document_type = latest.document_type and d.status in ('pending_review', 'verified'))
  union all
  -- A serious problem nobody dismissed, on a document in use. One task for each document.
  select 'resolve_problem', 'resolve_problem:' || d.id, 'Resolve the problem on the ' || t.label,
         'Open the document, compare it with the application and correct what is wrong.',
         case d.status when 'verified' then 'high' else 'normal' end, max(g.created_at)
    from app
    join public.findings g on g.org_id = p_org and g.application_id = p_application
    join public.documents d on d.org_id = g.org_id and d.id = g.document_id
    join public.document_types t on t.code = d.document_type
    where g.severity = 'blocker' and g.status <> 'dismissed' and d.status in ('pending_review', 'verified')
    group by d.id, d.status, t.label
$$;

-- Compares those causes with the automatic tasks: closes what is no longer needed and adds what is
-- missing. Running it again changes nothing.
create function private.sync_rule_tasks(p_org uuid, p_application uuid, p_is_new boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_due date;
begin
  select p.id, private.today_in_india() + o.document_grace_days into v_owner, v_due
    from public.applications a
    join public.organisations o on o.id = a.org_id
    -- Nobody, if the person's access is off. The task is then listed as needing an owner.
    left join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id and p.is_active
    where a.org_id = p_org and a.id = p_application and a.status in ('open', 'on_hold')
    -- The weaker lock, because adding a file already holds a shared one on this row.
    for no key update of a;
  if not found then return; end if;

  perform set_config('suryaflow.task_by_rule', 'on', true);
  update public.tasks t
    set status = 'cancelled', progress_note = 'Closed automatically: ' || case t.rule
      when 'collect_documents' then 'every document needed next has been added.'
      when 'replace_document' then 'a new file has been added.'
      else 'the problem no longer exists.' end
    where t.org_id = p_org and t.application_id = p_application and t.rule is not null
      and t.status in ('open', 'in_progress', 'blocked')
      and not exists (select 1 from private.rule_causes(p_org, p_application) c where c.rule_key = t.rule_key);

  insert into public.tasks (org_id, application_id, title, instructions, assignee_id, due_on, priority, category, rule, rule_key)
  select p_org, p_application, left(c.title, 160), c.instructions, v_owner, v_due, c.priority, 'documents', c.rule, c.rule_key
    from private.rule_causes(p_org, p_application) c
    -- The first list is made once, when the application is added. A person plans what follows.
    where (c.rule <> 'collect_documents' or p_is_new)
      -- A task that somebody closed stays closed until the cause appears anew.
      and not exists (select 1 from public.tasks t
        where t.org_id = p_org and t.application_id = p_application and t.rule_key = c.rule_key
          and (t.status in ('open', 'in_progress', 'blocked') or t.updated_at > c.since))
  on conflict do nothing;
  perform set_config('suryaflow.task_by_rule', '', true);
end $$;

create function private.sync_rule_tasks_on_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'applications' then
    perform private.sync_rule_tasks(new.org_id, new.id, true);
  elsif tg_op = 'DELETE' then
    perform private.sync_rule_tasks(old.org_id, old.application_id, false);
  else
    perform private.sync_rule_tasks(new.org_id, new.application_id, false);
  end if;
  return null;
end $$;

-- Deferred to the end of the transaction, so only the final state counts: a finding that is
-- deleted and written again causes no second task.
create constraint trigger rule_tasks after insert on public.applications
  deferrable initially deferred for each row execute function private.sync_rule_tasks_on_change();
create constraint trigger rule_tasks after insert on public.documents
  deferrable initially deferred for each row execute function private.sync_rule_tasks_on_change();
create constraint trigger rule_tasks_status after update of status on public.documents
  deferrable initially deferred for each row when (old.status is distinct from new.status)
  execute function private.sync_rule_tasks_on_change();
create constraint trigger rule_tasks after insert or update or delete on public.findings
  deferrable initially deferred for each row execute function private.sync_rule_tasks_on_change();

-- Changed: a task added or closed by a rule is not shown as something a person did.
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
  where l.entity = 'tasks' and l.action = 'insert' and l.actor_id is not null and l.after ->> 'rule' is null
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
    and coalesce(l.after ->> 'progress_note', '') not like 'Closed automatically: %'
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
-- Cancelling and reopening
-- ---------------------------------------------------------------------------

-- Changed: both need a reason.
create or replace function public.set_task_status(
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
  if p_status = 'cancelled' and coalesce(length(v_note), 0) < 3 then
    raise exception 'Say why this task is no longer needed.';
  end if;
  if v_task.status in ('done', 'cancelled') and coalesce(length(v_note), 0) < 3 then
    raise exception 'Say why this task is opened again.';
  end if;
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

-- ---------------------------------------------------------------------------
-- Task list
-- ---------------------------------------------------------------------------

-- For the office: a technician cannot read customers, so their rows drop out.
create view public.task_list with (security_invoker = true) as
select t.org_id, t.id, t.application_id, t.title, t.status, t.priority, t.category, t.due_on,
       t.visit_on, t.visit_from, t.visit_to, t.review, t.outcome, t.rule, t.progress_note, t.completion_note,
       t.assignee_id, p.full_name as assignee_name, t.created_at, t.completed_at,
       a.reference_no, c.full_name as customer_name, a.site_city,
       t.status in ('open', 'in_progress', 'blocked') as is_unfinished,
       t.status in ('open', 'in_progress', 'blocked') and not coalesce(p.is_active, false) as needs_owner,
       lower(concat_ws(' ', t.title, 'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'),
         c.full_name, a.site_city)) as search_text
from public.tasks t
join public.applications a on a.org_id = t.org_id and a.id = t.application_id
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
left join public.profiles p on p.org_id = t.org_id and p.id = t.assignee_id;

-- How many tasks each view holds for the person asking.
create view public.task_counts with (security_invoker = true) as
select count(*) filter (where is_unfinished) as unfinished,
       count(*) filter (where is_unfinished and assignee_id = (select auth.uid())) as mine,
       count(*) filter (where needs_owner) as needs_owner,
       count(*) filter (where is_unfinished and due_on < d.today) as overdue,
       count(*) filter (where is_unfinished and due_on between d.today and d.today + 2) as due_soon,
       count(*) filter (where status = 'blocked') as blocked,
       count(*) filter (where review = 'waiting') as review
from public.task_list cross join (select (now() at time zone 'Asia/Kolkata')::date as today) d;

revoke all on public.task_list, public.task_counts from anon, authenticated;
grant select on public.task_list, public.task_counts to authenticated, service_role;
revoke all on function private.rule_causes(uuid, uuid), private.sync_rule_tasks(uuid, uuid, boolean),
  private.sync_rule_tasks_on_change() from public, anon, authenticated;
