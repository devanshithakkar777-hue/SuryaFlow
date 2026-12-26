-- Closes five gaps where a recorded problem did not reach the office or could not be put right.
--   1. A blocked task needs attention at once, and every task update stays in the history.
--   2. A verified document counts only while it still matches the application.
--   3. An owner or coordinator can reopen a wrong verification, with a reason.
--   4. Closure by the authority needs an owner or coordinator, and evidence.
--   5. Closing an application cancels its unfinished tasks and refuses new work on it.
-- Nothing is deleted. Functions that are replaced here say what changed; the rest is as before.

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------

-- Set when a detail that documents are compared with changes, cleared when the comparison has run.
alter table public.applications add column documents_recheck_since timestamptz;
-- The proof behind the current "closed by authority" status. Closures from before this file have none.
alter table public.applications add column status_evidence_id uuid;
alter table public.applications add constraint applications_status_evidence_fkey
  foreign key (org_id, id, status_evidence_id) references public.documents (org_id, application_id, id);
-- Why the last verification was reopened. Earlier reasons stay in audit_log.
alter table public.documents add column reopen_reason text
  check (reopen_reason is null or length(trim(reopen_reason)) between 3 and 500);

create index findings_open_blocker_idx on public.findings (document_id)
  where severity = 'blocker' and status <> 'dismissed';
create index tasks_blocked_idx on public.tasks (org_id) where status = 'blocked';

-- ---------------------------------------------------------------------------
-- 2. Verified documents must still match
-- ---------------------------------------------------------------------------

-- The database marks the case itself, so a comparison that never ran cannot pass unnoticed.
create function private.mark_documents_for_recheck() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'applications' then
    new.documents_recheck_since := now();
  else
    update public.applications set documents_recheck_since = now()
      where org_id = new.org_id and customer_id = new.id;
  end if;
  return new;
end $$;
create trigger recheck_documents before update on public.applications
  for each row when (
    (old.consumer_number, old.utility_code, old.site_pincode)
      is distinct from (new.consumer_number, new.utility_code, new.site_pincode))
  execute function private.mark_documents_for_recheck();
create trigger recheck_documents after update on public.customers
  for each row when (old.full_name is distinct from new.full_name)
  execute function private.mark_documents_for_recheck();

-- The same bar as review_document: a serious problem must be dismissed or gone.
create function private.require_matching_documents(p_app public.applications, p_up_to int) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_conflicts text;
begin
  if p_app.documents_recheck_since is not null and exists (
    select 1 from public.documents d join public.document_types t on t.code = d.document_type
      where d.org_id = p_app.org_id and d.application_id = p_app.id and d.status = 'verified' and t.ai_extraction
  ) then
    raise exception 'The documents have not been compared with the latest details yet. Try again in a moment.';
  end if;
  select string_agg(t.label, ', ' order by t.label) into v_conflicts
    from public.scheme_document_requirements r
    join public.scheme_stages s on s.scheme_version_id = r.scheme_version_id and s.code = r.required_for_stage
    join public.document_types t on t.code = r.document_type
    cross join lateral (
      select count(*) as verified,
             count(*) filter (where not exists (
               select 1 from public.findings f
                 where f.document_id = d.id and f.severity = 'blocker' and f.status <> 'dismissed')) as matching
        from public.documents d
        where d.org_id = p_app.org_id and d.application_id = p_app.id
          and d.document_type = r.document_type and d.status = 'verified'
    ) held
    where r.scheme_version_id = p_app.scheme_version_id and s.position <= p_up_to
      and held.verified > 0 and held.matching = 0;
  if v_conflicts is not null then
    raise exception 'These verified documents have a serious problem that is not resolved: %. Open the documents to correct or dismiss it.',
      v_conflicts;
  end if;
end $$;

-- Changed: clears the mark once the comparison is saved.
create or replace function public.sync_rule_findings(p_org_id uuid, p_application_id uuid, p_findings jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.applications where org_id = p_org_id and id = p_application_id for update;

  delete from public.findings g
    where g.org_id = p_org_id and g.application_id = p_application_id and g.source = 'rule'
      and not exists (
        select 1 from jsonb_array_elements(p_findings) f
        where (f ->> 'document_id')::uuid = g.document_id and f ->> 'code' = g.code
          and f -> 'details' ->> 'signature' = g.details ->> 'signature');

  insert into public.findings (org_id, application_id, document_id, related_document_id, run_id, source,
                               code, severity, message, details)
  select p_org_id, p_application_id, f.document_id, f.related_document_id, f.run_id, 'rule',
         f.code, f.severity, f.message, f.details
    from jsonb_to_recordset(p_findings)
      as f(document_id uuid, related_document_id uuid, run_id uuid, code text,
           severity public.finding_severity, message text, details jsonb)
  on conflict (document_id, code, (details ->> 'signature')) where source = 'rule' do nothing;

  update public.applications set documents_recheck_since = null
    where org_id = p_org_id and id = p_application_id and documents_recheck_since is not null;
end $$;

-- Changed: also refuses documents that no longer match.
create or replace function public.record_stage(
  p_application_id uuid, p_expected_stage_id uuid, p_to_stage_id uuid, p_kind public.stage_event_kind,
  p_occurred_on date, p_source public.stage_source,
  p_evidence_document_id uuid default null, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
  v_from public.scheme_stages;
  v_to public.scheme_stages;
  v_missing text;
  v_reached date;
begin
  select * into v_app from public.applications
    where org_id = v_org and id = p_application_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.status <> 'open' then raise exception 'Only an open application can change stage.'; end if;
  if v_app.current_stage_id <> p_expected_stage_id then
    raise exception 'Someone else has just changed the stage. Reload the page and check it.';
  end if;

  select * into v_from from public.scheme_stages where id = v_app.current_stage_id;
  select * into v_to from public.scheme_stages
    where id = p_to_stage_id and scheme_version_id = v_app.scheme_version_id;
  if v_to.id is null then raise exception 'That stage is not part of this scheme.'; end if;

  if (v_to.is_official or (p_kind = 'move_back' and v_from.is_official))
     and private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can record official stages.';
  end if;
  if p_occurred_on > private.today_in_india() then
    raise exception 'The date cannot be in the future.';
  end if;
  if p_kind <> 'advance' and length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Add a note that explains this entry.';
  end if;
  if p_evidence_document_id is not null and not exists (
    select 1 from public.documents where org_id = v_org and application_id = v_app.id
      and id = p_evidence_document_id and status in ('pending_review', 'verified')
  ) then
    raise exception 'That evidence is not a current document of this application.';
  end if;

  if p_kind = 'move_back' then
    if v_to.position >= v_from.position then raise exception 'Choose an earlier stage to move back to.'; end if;
  else
    if v_to.position <= v_from.position then raise exception 'Choose a later stage.'; end if;
    if v_to.is_official and p_source = 'internal' then
      raise exception 'An official stage needs an outside source, such as a portal screenshot or DISCOM letter.';
    end if;
  end if;

  if p_kind = 'import' and exists (
    select 1 from public.stage_events where org_id = v_org and application_id = v_app.id
      and from_stage_id is not null and kind <> 'import'
  ) then
    raise exception 'Catching up is only for cases that have not moved in SuryaFlow yet.';
  end if;

  if p_kind = 'advance' then
    if exists (select 1 from public.scheme_stages s
               where s.scheme_version_id = v_app.scheme_version_id and not s.is_skippable
                 and s.position > v_from.position and s.position < v_to.position) then
      raise exception 'Stages must be recorded in order. Only optional stages can be skipped.';
    end if;
    if v_to.is_official and p_evidence_document_id is null then
      raise exception 'An official stage needs evidence. Upload it to this application first.';
    end if;
    select occurred_on into v_reached from public.stage_events
      where org_id = v_org and application_id = v_app.id and to_stage_id = v_from.id
      order by recorded_at desc limit 1;
    if p_occurred_on < v_reached then
      raise exception 'The date cannot be before the current stage was reached (%).', to_char(v_reached, 'DD Mon YYYY');
    end if;
    select string_agg(t.label, ', ' order by t.label) into v_missing
      from public.scheme_document_requirements r
      join public.scheme_stages s on s.scheme_version_id = r.scheme_version_id and s.code = r.required_for_stage
      join public.document_types t on t.code = r.document_type
      where r.scheme_version_id = v_app.scheme_version_id and s.position <= v_to.position
        and not exists (select 1 from public.documents d
                        where d.org_id = v_org and d.application_id = v_app.id
                          and d.document_type = r.document_type and d.status = 'verified');
    if v_missing is not null then
      raise exception 'These documents must be verified first: %.', v_missing;
    end if;
    perform private.require_matching_documents(v_app, v_to.position);
  end if;

  insert into public.stage_events
    (org_id, application_id, kind, from_stage_id, to_stage_id, occurred_on, source,
     evidence_document_id, note, recorded_by)
  values
    (v_org, v_app.id, p_kind, v_from.id, v_to.id, p_occurred_on, p_source,
     p_evidence_document_id, nullif(trim(p_note), ''), auth.uid());
  update public.applications set current_stage_id = v_to.id, last_progress_at = now() where id = v_app.id;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Reopening a verification
-- ---------------------------------------------------------------------------

-- Stages already recorded stay. While the document waits for review it does not count as verified.
create function public.reopen_document_review(p_document_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application_id uuid;
  v_status public.application_status;
begin
  if private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can reopen a verified document.';
  end if;
  if length(trim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'Give a reason of 3 to 500 characters.';
  end if;
  select application_id into v_application_id from public.documents where org_id = v_org and id = p_document_id;
  select status into v_status from public.applications where org_id = v_org and id = v_application_id for update;
  if v_status is null then raise exception 'That document was not found.'; end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its documents.';
  end if;
  update public.documents
    set status = 'pending_review', reviewed_by = null, reviewed_at = null, reopen_reason = trim(p_reason)
    where org_id = v_org and id = p_document_id and status = 'verified';
  if not found then raise exception 'Only a verified document can be reopened. Reload the page and check it.'; end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4 and 5. Closing an application
-- ---------------------------------------------------------------------------

create function private.closure_note(p_status public.application_status) returns text
language sql immutable set search_path = '' as $$
  select 'Cancelled automatically because the application was ' || case p_status
    when 'completed' then 'completed' when 'withdrawn' then 'withdrawn' else 'closed by the authority' end || '.'
$$;

-- Returns how many unfinished tasks were cancelled.
drop function public.set_application_status(uuid, public.application_status, text);
create function public.set_application_status(
  p_id uuid, p_status public.application_status, p_reason text, p_evidence_document_id uuid default null
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
  v_position int;
  v_cancelled int := 0;
begin
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Give a reason for the change.';
  end if;
  select * into v_app from public.applications where org_id = v_org and id = p_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.status = p_status then raise exception 'The application already has that status.'; end if;

  -- The authority's decision is an official fact, so it follows the rules for official stages.
  if 'closed_by_authority' in (v_app.status, p_status)
     and private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can record or reverse a closure by the authority.';
  end if;
  if p_status = 'closed_by_authority' then
    if p_evidence_document_id is null then
      raise exception 'Closure by the authority needs evidence. Upload the portal screenshot, receipt or DISCOM letter first.';
    end if;
    if not exists (select 1 from public.documents
                   where org_id = v_org and application_id = v_app.id and id = p_evidence_document_id
                     and status in ('pending_review', 'verified')
                     and document_type in ('stage_evidence', 'discom_letter')) then
      raise exception 'That evidence is not a current portal screenshot, receipt or DISCOM letter of this application.';
    end if;
  elsif p_evidence_document_id is not null then
    raise exception 'Evidence is only recorded for a closure by the authority.';
  end if;

  if p_status = 'completed' then
    select position into v_position from public.scheme_stages where id = v_app.current_stage_id;
    if exists (select 1 from public.scheme_stages later
               where later.scheme_version_id = v_app.scheme_version_id
                 and later.position > v_position and not later.is_skippable) then
      raise exception 'Record the remaining stages before marking this application completed.';
    end if;
    perform private.require_matching_documents(v_app, v_position);
  end if;

  update public.applications
    set status = p_status, status_reason = trim(p_reason), status_evidence_id = p_evidence_document_id
    where id = p_id;

  if p_status not in ('open', 'on_hold') then
    update public.tasks
      set status = 'cancelled', progress_note = private.closure_note(p_status)
      where org_id = v_org and application_id = p_id and status in ('open', 'in_progress', 'blocked');
    get diagnostics v_cancelled = row_count;
  end if;
  return v_cancelled;
end $$;

-- Changed: a closed application takes no new or edited tasks.
create or replace function public.save_task(
  p_application_id uuid, p_title text, p_instructions text default null,
  p_assignee_id uuid default null, p_due_on date default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_status public.application_status;
  v_task public.tasks;
  v_role public.staff_role;
  v_id uuid;
begin
  -- Locked before the task, in the same order as closing an application.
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
  end if;

  if p_assignee_id is not null then
    select role into v_role from public.profiles where org_id = v_org and id = p_assignee_id and is_active;
    if v_role is null and p_assignee_id is distinct from v_task.assignee_id then
      raise exception 'Choose an active team member.';
    end if;
  end if;

  if p_id is null then
    insert into public.tasks
      (org_id, application_id, title, instructions, is_field_task, assignee_id, due_on, created_by)
    values (v_org, p_application_id, trim(p_title), nullif(trim(p_instructions), ''),
            coalesce(v_role = 'field', false), p_assignee_id, p_due_on, auth.uid())
    returning id into v_id;
  else
    update public.tasks set title = trim(p_title), instructions = nullif(trim(p_instructions), ''),
      is_field_task = coalesce(v_role = 'field', false), assignee_id = p_assignee_id, due_on = p_due_on
      where id = p_id returning id into v_id;
  end if;
  return v_id;
end $$;

-- Changed: tasks of a closed application stay as they are.
create or replace function public.set_task_status(p_id uuid, p_status public.task_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_office boolean := private.is_office();
  v_application_id uuid;
  v_status public.application_status;
  v_task public.tasks;
  v_note text := nullif(trim(p_note), '');
begin
  if v_org is null then
    raise exception 'Sign in to update tasks' using errcode = 'insufficient_privilege';
  end if;
  -- Locks the application before the task, in the same order as closing an application.
  select application_id into v_application_id from public.tasks
    where org_id = v_org and id = p_id and (v_office or assignee_id = auth.uid());
  select status into v_status from public.applications
    where org_id = v_org and id = v_application_id for update;
  select * into v_task from public.tasks
    where org_id = v_org and id = p_id and (v_office or assignee_id = auth.uid()) for update;
  if v_task.id is null then raise exception 'That task was not found.'; end if;
  if not v_office and (v_task.status in ('done', 'cancelled') or p_status in ('open', 'cancelled')) then
    raise exception 'Ask the office to make that change.';
  end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its tasks.';
  end if;
  if v_task.status in ('done', 'cancelled') and p_status <> 'open' then
    raise exception 'This task is closed. Reopen it first.';
  end if;
  if p_status = 'blocked' and v_note is null then
    raise exception 'Say what is blocking the task.';
  end if;

  update public.tasks set
    status = p_status,
    progress_note = case when p_status = 'done' then progress_note else coalesce(v_note, progress_note) end,
    completion_note = case when p_status = 'done' then v_note end,
    completed_at = case when p_status = 'done' then now() end,
    completed_by = case when p_status = 'done' then auth.uid() end
  where id = p_id;
  if p_status = 'done' then
    update public.applications set last_progress_at = now()
      where org_id = v_org and id = v_task.application_id;
  end if;
end $$;

-- Changed: a closed application takes no new documents, and the storage path must be exact.
create or replace function public.register_document(
  p_id uuid, p_application_id uuid, p_document_type text, p_storage_path text, p_original_name text,
  p_mime_type text, p_size_bytes int, p_sha256 text, p_task_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_type public.document_types;
  v_previous uuid;
  v_status public.application_status;
begin
  select * into v_type from public.document_types where code = p_document_type;
  if v_type.code is null then
    raise exception 'Unknown document type' using errcode = 'invalid_parameter_value';
  end if;

  if not private.is_office() then
    if not v_type.field_can_upload or not exists (
      select 1 from public.tasks t
      where t.org_id = v_org and t.id = p_task_id and t.application_id = p_application_id
        and t.assignee_id = auth.uid() and t.status in ('open', 'in_progress', 'blocked')
    ) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
  end if;

  select status into v_status from public.applications
    where org_id = v_org and id = p_application_id for update;
  if v_status is null then
    raise exception 'Application not found' using errcode = 'no_data_found';
  end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before adding documents.';
  end if;
  if p_task_id is not null and not exists (
    select 1 from public.tasks t
    where t.org_id = v_org and t.id = p_task_id and t.application_id = p_application_id
  ) then
    raise exception 'Task not found' using errcode = 'no_data_found';
  end if;
  -- Exactly the path the server builds. A looser match would let ".." point at another installer's file.
  if p_storage_path !~ ('^' || v_org || '/' || p_application_id || '/' || p_id || '\.[a-z]{3,4}$') then
    raise exception 'Unexpected storage path' using errcode = 'invalid_parameter_value';
  end if;

  -- There is one current document of each type the model reads. Photos can be many.
  if v_type.ai_extraction then
    select id into v_previous from public.documents
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded'
      order by uploaded_at desc limit 1;
    update public.documents set status = 'superseded'
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded';
  end if;

  insert into public.documents (id, org_id, application_id, task_id, document_type, storage_path,
                                original_name, mime_type, size_bytes, sha256, supersedes_id, uploaded_by)
  values (p_id, v_org, p_application_id, p_task_id, p_document_type, p_storage_path,
          p_original_name, p_mime_type, p_size_bytes, p_sha256, v_previous, auth.uid());
end $$;

-- Tasks left behind on applications that were closed before this rule. audit_log keeps their earlier status.
update public.tasks t
  set status = 'cancelled', progress_note = private.closure_note(a.status)
  from public.applications a
  where a.org_id = t.org_id and a.id = t.application_id and a.status not in ('open', 'on_hold')
    and t.status in ('open', 'in_progress', 'blocked');

-- ---------------------------------------------------------------------------
-- 1. What the office sees
-- ---------------------------------------------------------------------------

-- Changed: adds blocked tasks and verified documents that no longer match.
create or replace view public.application_attention with (security_invoker = true) as
with today as (
  select (now() at time zone 'Asia/Kolkata')::date as d
),
live as (
  select a.*, s.position as current_position,
         -- The furthest stage the application must be ready for next.
         (select min(n.position) from public.scheme_stages n
           where n.scheme_version_id = a.scheme_version_id
             and n.position > s.position and not n.is_skippable) as next_position
  from public.applications a
  join public.scheme_stages s on s.id = a.current_stage_id
  where a.status = 'open'
),
needed as (
  select l.org_id, l.id as application_id, r.document_type, t.label,
         exists (select 1 from public.documents d
                  where d.org_id = l.org_id and d.application_id = l.id
                    and d.document_type = r.document_type and d.status = 'verified') as has_verified,
         exists (select 1 from public.documents d
                  where d.org_id = l.org_id and d.application_id = l.id
                    and d.document_type = r.document_type and d.status = 'pending_review') as has_pending
  from live l
  join public.scheme_document_requirements r on r.scheme_version_id = l.scheme_version_id
  join public.scheme_stages rs on rs.scheme_version_id = r.scheme_version_id and rs.code = r.required_for_stage
  join public.document_types t on t.code = r.document_type
  where rs.position <= l.next_position
),
deadlines as (
  select l.org_id, l.id as application_id, st.label,
         reached.on_date + st.internal_due_days as internal_due,
         case when not (st.official_due_non_loan_only and l.financing = 'loan')
              then reached.on_date + st.official_due_days end as official_due
  from live l
  join public.scheme_stages st on st.scheme_version_id = l.scheme_version_id
    and st.position > l.current_position and st.due_from_stage is not null and not st.is_skippable
  join public.scheme_stages src on src.scheme_version_id = st.scheme_version_id and src.code = st.due_from_stage
  -- First time the starting stage was reached: re-recording it does not reset the clock.
  cross join lateral (
    select min(e.occurred_on) as on_date from public.stage_events e
    where e.org_id = l.org_id and e.application_id = l.id and e.to_stage_id = src.id
  ) reached
  where reached.on_date is not null and src.position <= l.current_position
)
select org_id, application_id, 'missing_document'::text as kind, label as detail, null::date as due_on
  from needed where not has_verified and not has_pending
union all
select org_id, application_id, 'unverified_document', label, null
  from needed where not has_verified and has_pending
union all
select t.org_id, t.application_id, 'overdue_task', t.title, t.due_on
  from public.tasks t join live l on l.org_id = t.org_id and l.id = t.application_id, today
  where t.status in ('open', 'in_progress', 'blocked') and t.due_on < today.d
union all
-- A blocked task needs the office now, whatever its due date.
select t.org_id, t.application_id, 'blocked_task', t.title || coalesce(': ' || t.progress_note, ''), t.due_on
  from public.tasks t join live l on l.org_id = t.org_id and l.id = t.application_id
  where t.status = 'blocked'
union all
-- Verified earlier, but a serious problem has been found since.
select f.org_id, f.application_id, 'document_conflict', dt.label || ': ' || f.message, null
  from public.findings f
  join live l on l.org_id = f.org_id and l.id = f.application_id
  join public.documents d on d.org_id = f.org_id and d.id = f.document_id and d.status = 'verified'
  join public.document_types dt on dt.code = d.document_type
  where f.severity = 'blocker' and f.status <> 'dismissed'
union all
-- Official limits are raised three days ahead, because missing one can archive the application.
select org_id, application_id, 'official_deadline', label, official_due
  from deadlines, today where official_due <= today.d + 3
union all
select org_id, application_id, 'internal_target', label, internal_due
  from deadlines, today
  where internal_due < today.d and (official_due is null or official_due > today.d + 3)
union all
select l.org_id, l.id, 'inactive',
       ((select d from today) - (l.last_progress_at at time zone 'Asia/Kolkata')::date) || ' days without recorded progress',
       null
  from live l join public.organisations o on o.id = l.org_id
  where l.last_progress_at < now() - make_interval(days => o.inactivity_threshold_days);

-- Changed: ranks the two new reasons.
create or replace view public.attention_queue with (security_invoker = true) as
select a.org_id,
       a.id as application_id,
       a.reference_no,
       c.full_name as customer_name,
       a.site_city,
       s.label as stage_label,
       p.full_name as owner_name,
       a.owner_id,
       a.last_progress_at,
       r.priority,
       r.earliest_due_on,
       r.reasons
from public.applications a
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.scheme_stages s on s.id = a.current_stage_id
join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id
join (
  select x.org_id, x.application_id,
         min(x.rank) as priority,
         min(x.due_on) as earliest_due_on,
         jsonb_agg(jsonb_build_object('kind', x.kind, 'detail', x.detail, 'due_on', x.due_on)
                   order by x.rank, x.due_on nulls last, x.detail) as reasons
  from (
    select f.*, case f.kind
        when 'official_deadline' then 1
        when 'document_conflict' then 2
        when 'blocked_task' then 3
        when 'overdue_task' then 4
        when 'internal_target' then 5
        when 'inactive' then 6
        when 'missing_document' then 7
        else 8 end as rank
    from public.application_attention f
  ) x
  group by x.org_id, x.application_id
) r on r.org_id = a.org_id and r.application_id = a.id;

-- Changed: adds task updates and reopened verifications.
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
    and l.before ->> 'status' = 'verified' and l.after ->> 'status' = 'pending_review';

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke all on function
  private.mark_documents_for_recheck(),
  private.require_matching_documents(public.applications, int),
  private.closure_note(public.application_status)
from public;
revoke all on function
  public.set_application_status(uuid, public.application_status, text, uuid),
  public.reopen_document_review(uuid, text)
from public, anon;
grant execute on function
  public.set_application_status(uuid, public.application_status, text, uuid),
  public.reopen_document_review(uuid, text)
to authenticated;
