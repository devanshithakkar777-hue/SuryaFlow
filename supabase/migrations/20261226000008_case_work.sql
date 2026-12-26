-- Write paths for customers, applications, stages and tasks, plus the lists that read them.
-- Every write goes through a function that checks who is calling and what state the case is in.
-- Errors raised with the default code (P0001) are written for staff and shown as they are.

-- Why the status last changed. Every earlier reason stays in audit_log.
alter table public.applications add column status_reason text
  check (status_reason is null or length(trim(status_reason)) between 3 and 500);
-- Latest progress note on a task. Earlier notes stay in audit_log.
alter table public.tasks add column progress_note text;
-- Whether the customer is the one who hands this document over.
alter table public.document_types add column from_customer boolean not null default false;
update public.document_types set from_customer = true
  where code in ('electricity_bill', 'identity_proof', 'bank_proof');

create function private.today_in_india() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create function private.require_office() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_office() then
    raise exception 'Office access is required' using errcode = 'insufficient_privilege';
  end if;
  return private.current_org();
end $$;

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------

create function public.save_customer(
  p_full_name text, p_phone text, p_email text default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_id uuid;
begin
  if p_id is null then
    insert into public.customers (org_id, full_name, phone, email, created_by)
    values (v_org, trim(p_full_name), p_phone, nullif(trim(p_email), ''), auth.uid())
    returning id into v_id;
  else
    update public.customers
      set full_name = trim(p_full_name), phone = p_phone, email = nullif(trim(p_email), '')
      where org_id = v_org and id = p_id
      returning id into v_id;
    if v_id is null then raise exception 'That customer was not found.'; end if;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------

create function private.check_case_owner(p_org uuid, p_owner uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles
                 where org_id = p_org and id = p_owner and is_active and role <> 'field') then
    raise exception 'Choose an active office member as the owner.';
  end if;
end $$;

-- A new application is pinned to the newest published scheme version and starts at its first stage.
create function public.create_application(
  p_customer_id uuid, p_scheme_code text, p_utility_code text, p_consumer_number text,
  p_site_address text, p_site_city text, p_site_pincode text, p_capacity_kwp numeric,
  p_financing public.financing_type, p_owner_id uuid, p_portal_application_no text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_version uuid;
  v_stage uuid;
  v_id uuid;
begin
  if not exists (select 1 from public.customers where org_id = v_org and id = p_customer_id) then
    raise exception 'That customer was not found.';
  end if;
  perform private.check_case_owner(v_org, p_owner_id);

  select id into v_version from public.scheme_versions
    where scheme_code = p_scheme_code and is_published order by version desc limit 1;
  if v_version is null then raise exception 'That scheme has no published rules.'; end if;
  select id into v_stage from public.scheme_stages
    where scheme_version_id = v_version order by position limit 1;

  insert into public.applications
    (org_id, customer_id, scheme_version_id, current_stage_id, utility_code, consumer_number,
     portal_application_no, site_address, site_city, site_pincode, capacity_kwp, financing, owner_id, created_by)
  values
    (v_org, p_customer_id, v_version, v_stage, p_utility_code, upper(trim(p_consumer_number)),
     nullif(trim(p_portal_application_no), ''), trim(p_site_address), trim(p_site_city), p_site_pincode,
     p_capacity_kwp, p_financing, p_owner_id, auth.uid())
  returning id into v_id;

  insert into public.stage_events (org_id, application_id, kind, to_stage_id, occurred_on, source, recorded_by)
  values (v_org, v_id, 'advance', v_stage, private.today_in_india(), 'internal', auth.uid());
  return v_id;
end $$;

create function public.update_application(
  p_id uuid, p_utility_code text, p_consumer_number text, p_site_address text, p_site_city text,
  p_site_pincode text, p_capacity_kwp numeric, p_financing public.financing_type, p_owner_id uuid,
  p_portal_application_no text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
begin
  select * into v_app from public.applications where org_id = v_org and id = p_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its details.';
  end if;
  if p_owner_id <> v_app.owner_id then
    perform private.check_case_owner(v_org, p_owner_id);
  end if;
  update public.applications set
    utility_code = p_utility_code, consumer_number = upper(trim(p_consumer_number)),
    portal_application_no = nullif(trim(p_portal_application_no), ''),
    site_address = trim(p_site_address), site_city = trim(p_site_city), site_pincode = p_site_pincode,
    capacity_kwp = p_capacity_kwp, financing = p_financing, owner_id = p_owner_id
  where id = p_id;
end $$;

create function public.set_application_status(p_id uuid, p_status public.application_status, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
begin
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Give a reason for the change.';
  end if;
  select * into v_app from public.applications where org_id = v_org and id = p_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.status = p_status then raise exception 'The application already has that status.'; end if;
  if p_status = 'completed' and exists (
    select 1 from public.scheme_stages later
    join public.scheme_stages here on here.id = v_app.current_stage_id
    where later.scheme_version_id = v_app.scheme_version_id
      and later.position > here.position and not later.is_skippable
  ) then
    raise exception 'Record the remaining stages before marking this application completed.';
  end if;
  update public.applications set status = p_status, status_reason = trim(p_reason) where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Stages
-- ---------------------------------------------------------------------------
-- advance    the next stage, or past skippable ones only; official stages need evidence
-- move_back  an earlier stage, with a note
-- import     catch up a case that was already under way when it was added; evidence is optional
--            and its absence stays visible in the history

create function public.record_stage(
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
-- Tasks
-- ---------------------------------------------------------------------------

create function public.save_task(
  p_application_id uuid, p_title text, p_instructions text default null,
  p_assignee_id uuid default null, p_due_on date default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_task public.tasks;
  v_role public.staff_role;
  v_id uuid;
begin
  if p_id is not null then
    select * into v_task from public.tasks
      where org_id = v_org and application_id = p_application_id and id = p_id for update;
    if v_task.id is null then raise exception 'That task was not found.'; end if;
    if v_task.status in ('done', 'cancelled') then
      raise exception 'This task is closed. Reopen it before changing it.';
    end if;
  elsif not exists (select 1 from public.applications
                    where org_id = v_org and id = p_application_id and status in ('open', 'on_hold')) then
    raise exception 'Tasks can only be added to a live application.';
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

-- Office members can move any task; a technician only their own open ones.
create function public.set_task_status(p_id uuid, p_status public.task_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_office boolean := private.is_office();
  v_task public.tasks;
  v_note text := nullif(trim(p_note), '');
begin
  if v_org is null then
    raise exception 'Sign in to update tasks' using errcode = 'insufficient_privilege';
  end if;
  select * into v_task from public.tasks
    where org_id = v_org and id = p_id and (v_office or assignee_id = auth.uid()) for update;
  if v_task.id is null then raise exception 'That task was not found.'; end if;
  if not v_office and (v_task.status in ('done', 'cancelled') or p_status in ('open', 'cancelled')) then
    raise exception 'Ask the office to make that change.';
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

-- Site details for the caller's own unfinished tasks. This is all a technician can see of a case.
create function public.my_task_sites() returns table (
  task_id uuid, reference_no bigint, customer_name text, customer_phone text,
  site_address text, site_city text, site_pincode text, capacity_kwp numeric
)
language sql stable security definer set search_path = '' as $$
  select t.id, a.reference_no, c.full_name, c.phone, a.site_address, a.site_city, a.site_pincode, a.capacity_kwp
  from public.tasks t
  join public.applications a on a.org_id = t.org_id and a.id = t.application_id
  join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
  where t.org_id = private.current_org() and t.assignee_id = auth.uid()
    and t.status in ('open', 'in_progress', 'blocked')
$$;

-- ---------------------------------------------------------------------------
-- Scheme intake status
-- ---------------------------------------------------------------------------

create function public.record_intake_status(
  p_scheme_code text, p_status public.intake_status, p_effective_on date, p_source_title text,
  p_is_primary_source boolean, p_source_url text default null, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.require_office();
begin
  if private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can record the scheme status.';
  end if;
  if p_status in ('observed_open', 'observed_closed') and p_effective_on > private.today_in_india() then
    raise exception 'An observation cannot be dated in the future.';
  end if;
  insert into public.scheme_intake_status
    (org_id, scheme_code, status, effective_on, source_title, source_url, is_primary_source, note, recorded_by)
  values (v_org, p_scheme_code, p_status, p_effective_on, trim(p_source_title), nullif(trim(p_source_url), ''),
          p_is_primary_source, nullif(trim(p_note), ''), auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- Lists
-- ---------------------------------------------------------------------------

create view public.application_list with (security_invoker = true) as
select a.org_id, a.id, a.reference_no, a.status, a.customer_id, c.full_name as customer_name, c.phone as customer_phone,
       a.site_city, a.utility_code, a.consumer_number, a.capacity_kwp,
       s.code as stage_code, s.label as stage_label, s.position as stage_position,
       a.owner_id, p.full_name as owner_name, a.last_progress_at, a.created_at,
       exists (select 1 from public.application_attention f
               where f.org_id = a.org_id and f.application_id = a.id) as needs_attention,
       lower(concat_ws(' ', 'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'),
         c.full_name, c.phone, a.consumer_number, a.portal_application_no, a.site_city)) as search_text
from public.applications a
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.scheme_stages s on s.id = a.current_stage_id
join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id;

create view public.customer_list with (security_invoker = true) as
select c.org_id, c.id, c.full_name, c.phone, c.email, c.created_at,
       (select count(*) from public.applications a
         where a.org_id = c.org_id and a.customer_id = c.id) as application_count,
       (select count(*) from public.applications a
         where a.org_id = c.org_id and a.customer_id = c.id and a.status in ('open', 'on_hold')) as live_count,
       lower(concat_ws(' ', c.full_name, c.phone, c.email)) as search_text
from public.customers c;

-- Adds status changes, edited details and new tasks to the activity feed. These come from the
-- audit log, so only changes made by a signed-in person appear.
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
    where k not in ('updated_at', 'last_progress_at', 'current_stage_id', 'status', 'status_reason')
  ) changed
  where l.entity = 'applications' and l.action = 'update' and l.actor_id is not null and changed.names is not null;

revoke all on public.application_list, public.customer_list from anon, authenticated;
grant select on public.application_list, public.customer_list to authenticated, service_role;

revoke all on function private.today_in_india(), private.require_office(), private.check_case_owner(uuid, uuid)
  from public;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname in
             ('save_customer', 'create_application', 'update_application', 'set_application_status',
              'record_stage', 'save_task', 'set_task_status', 'my_task_sites', 'record_intake_status') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
