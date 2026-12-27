-- Starts from the attention views in 20261226001500 and keeps their columns, details and first ranks.
-- Application monitoring: more attention rules, an explainable state, thresholds an owner can
-- change, and a way to set a reason aside for a while.
--
-- Every rule is a plain condition on recorded facts. The thresholds are the installer's own
-- working assumptions. Official limits stay in the versioned scheme rules.

-- ---------------------------------------------------------------------------
-- Thresholds
-- ---------------------------------------------------------------------------

alter table public.organisations
  add column external_wait_threshold_days int not null default 14
    check (external_wait_threshold_days between 1 and 90),
  add column document_grace_days int not null default 2
    check (document_grace_days between 0 and 30),
  add column official_warning_days int not null default 3
    check (official_warning_days between 1 and 14);

create function public.save_monitoring_settings(
  p_inactivity_days int, p_external_wait_days int, p_document_grace_days int, p_official_warning_days int
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can change the monitoring settings' using errcode = 'insufficient_privilege';
  end if;
  update public.organisations set
      inactivity_threshold_days = p_inactivity_days,
      external_wait_threshold_days = p_external_wait_days,
      document_grace_days = p_document_grace_days,
      official_warning_days = p_official_warning_days
    where id = private.current_org();
end $$;

-- ---------------------------------------------------------------------------
-- One row per reason
-- ---------------------------------------------------------------------------
-- condition_key names one cause: the same cause keeps its key, and a new cause gets a new one.
-- Acknowledgements use it, and automatic tasks can use it to avoid duplicates.

create or replace view public.application_attention with (security_invoker = true) as
with today as (
  select (now() at time zone 'Asia/Kolkata')::date as d
),
live as (
  select a.*, s.position as current_position, s.is_official as current_is_official, s.label as current_label,
         o.inactivity_threshold_days, o.external_wait_threshold_days, o.document_grace_days, o.official_warning_days,
         owner.is_active as owner_is_active, owner.full_name as owner_name,
         -- The furthest stage the application must be ready for next.
         upcoming.position as next_position, upcoming.actor as next_actor,
         -- The entry that put the application at its current stage.
         arrival.id as arrival_id, arrival.evidence_document_id,
         coalesce(arrival.recorded_at, a.created_at) as arrived_at
  from public.applications a
  join public.organisations o on o.id = a.org_id
  join public.scheme_stages s on s.id = a.current_stage_id
  join public.profiles owner on owner.org_id = a.org_id and owner.id = a.owner_id
  left join lateral (
    select n.position, n.actor from public.scheme_stages n
    where n.scheme_version_id = a.scheme_version_id and n.position > s.position and not n.is_skippable
    order by n.position limit 1
  ) upcoming on true
  left join lateral (
    select e.id, e.evidence_document_id, e.recorded_at from public.stage_events e
    where e.org_id = a.org_id and e.application_id = a.id and e.to_stage_id = a.current_stage_id
    order by e.recorded_at desc limit 1
  ) arrival on true
  where a.status in ('open', 'on_hold')
),
worked as (
  select * from live where status = 'open'
),
needed as (
  select w.org_id, w.id as application_id, w.owner_id, w.arrival_id, w.arrived_at, w.document_grace_days,
         r.document_type, t.label,
         exists (select 1 from public.documents d
                  where d.org_id = w.org_id and d.application_id = w.id
                    and d.document_type = r.document_type and d.status = 'verified') as has_verified,
         pending.id as pending_id, pending.uploaded_at as pending_since, pending.reopen_reason,
         rejected.id as rejected_id, rejected.reviewed_at as rejected_since, rejected.rejection_reason
  from worked w
  join public.scheme_document_requirements r on r.scheme_version_id = w.scheme_version_id
  join public.scheme_stages rs on rs.scheme_version_id = r.scheme_version_id and rs.code = r.required_for_stage
  join public.document_types t on t.code = r.document_type
  left join lateral (
    select d.id, d.uploaded_at, d.reopen_reason from public.documents d
    where d.org_id = w.org_id and d.application_id = w.id
      and d.document_type = r.document_type and d.status = 'pending_review'
    order by d.uploaded_at limit 1
  ) pending on true
  left join lateral (
    select d.id, d.reviewed_at, d.rejection_reason from public.documents d
    where d.org_id = w.org_id and d.application_id = w.id
      and d.document_type = r.document_type and d.status = 'rejected'
    order by d.reviewed_at desc limit 1
  ) rejected on true
  where rs.position <= w.next_position
),
-- Serious problems nobody dismissed on documents that are in use.
problems as (
  select g.org_id, g.application_id, g.id as finding_id, g.document_id, g.message, g.created_at,
         d.status, d.document_type, t.label
  from public.findings g
  join public.documents d on d.org_id = g.org_id and d.id = g.document_id
  join public.document_types t on t.code = d.document_type
  where g.severity = 'blocker' and g.status <> 'dismissed' and d.status in ('pending_review', 'verified')
),
deadlines as (
  select l.org_id, l.id as application_id, l.status, l.owner_id, l.official_warning_days,
         st.id as stage_id, st.label, reached.on_date,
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
),
unfinished as (
  select t.*, w.owner_id, coalesce(p.is_active, false) as has_active_assignee, p.full_name as assignee_name
  from public.tasks t
  join worked w on w.org_id = t.org_id and w.id = t.application_id
  left join public.profiles p on p.org_id = t.org_id and p.id = t.assignee_id
  where t.status in ('open', 'in_progress', 'blocked')
),
found as (
  select org_id, application_id, 'missing_document'::text as kind, label as detail, null::date as due_on,
         'application'::text as record_kind, application_id as record_id, arrived_at as since,
         owner_id as responsible_id, null::text as note,
         document_type || ':' || coalesce(arrival_id::text, 'start') as cause, document_type
    from needed, today
    where not has_verified and pending_id is null and rejected_id is null
      and today.d - (arrived_at at time zone 'Asia/Kolkata')::date >= document_grace_days
  union all
  select org_id, application_id, 'rejected_document', label, null, 'document', rejected_id, rejected_since,
         owner_id, rejection_reason, rejected_id::text, document_type
    from needed where not has_verified and pending_id is null and rejected_id is not null
  union all
  -- A document with a serious problem is reported once, as the problem.
  select n.org_id, n.application_id, 'unverified_document', n.label, null, 'document', n.pending_id, n.pending_since,
         n.owner_id, null, n.pending_id::text, n.document_type
    from needed n, today
    where not n.has_verified and n.pending_id is not null
      -- A reopened document was relied on before, so it does not wait.
      and (n.reopen_reason is not null
           or today.d - (n.pending_since at time zone 'Asia/Kolkata')::date >= n.document_grace_days)
      and not exists (select 1 from problems p where p.document_id = n.pending_id)
  union all
  select p.org_id, p.application_id,
         case p.status when 'verified' then 'document_conflict' else 'unresolved_finding' end,
         p.label || ': ' || p.message, null, 'document', p.document_id, p.created_at, w.owner_id, p.message,
         p.finding_id::text, p.document_type
    from problems p join worked w on w.org_id = p.org_id and w.id = p.application_id
  union all
  -- The case cannot advance until the comparison has run. It normally takes seconds, so a mark
  -- that is still there after ten minutes means the comparison failed.
  select w.org_id, w.id, 'documents_unchecked', 'Verified documents were not compared with the latest details', null,
         'application', w.id, w.documents_recheck_since, w.owner_id, null,
         extract(epoch from w.documents_recheck_since)::text, null
    from worked w
    where w.documents_recheck_since < now() - interval '10 minutes' and exists (
      select 1 from public.documents d join public.document_types t on t.code = d.document_type
      where d.org_id = w.org_id and d.application_id = w.id and d.status = 'verified' and t.ai_extraction)
  union all
  select org_id, application_id, 'blocked_task', title || coalesce(': ' || progress_note, ''), due_on, 'task', id, updated_at,
         owner_id, progress_note, id || ':' || md5(coalesce(progress_note, '')), null
    from unfinished where status = 'blocked'
  union all
  select t.org_id, t.application_id, 'overdue_task', t.title, t.due_on, 'task', t.id,
         t.due_on::timestamp at time zone 'Asia/Kolkata',
         case when t.has_active_assignee then t.assignee_id else t.owner_id end, null, t.id || ':' || t.due_on, null
    from unfinished t, today where t.due_on < today.d
  union all
  select org_id, application_id, 'unassigned_task', title, due_on, 'task', id, created_at,
         owner_id, assignee_name, id || ':' || coalesce(assignee_id::text, 'none'), null
    from unfinished where not has_active_assignee
  union all
  -- Raised ahead of time and for cases on hold too: our hold does not stop the scheme's clock.
  select d.org_id, d.application_id, 'official_deadline', d.label, d.official_due, 'application', d.application_id,
         d.on_date::timestamp at time zone 'Asia/Kolkata', d.owner_id, null, d.stage_id || ':' || d.official_due, null
    from deadlines d, today where d.official_due <= today.d + d.official_warning_days
  union all
  select d.org_id, d.application_id, 'internal_target', d.label, d.internal_due, 'application', d.application_id,
         d.on_date::timestamp at time zone 'Asia/Kolkata', d.owner_id, null, d.stage_id || ':' || d.internal_due, null
    from deadlines d, today
    where d.status = 'open' and d.internal_due < today.d
      and (d.official_due is null or d.official_due > today.d + d.official_warning_days)
  union all
  select w.org_id, w.id, 'inactive',
         (today.d - (w.last_progress_at at time zone 'Asia/Kolkata')::date) || ' days without recorded progress',
         null, 'application', w.id, w.last_progress_at, w.owner_id, w.next_actor::text,
         extract(epoch from w.last_progress_at)::text, null
    from worked w, today
    where today.d - (w.last_progress_at at time zone 'Asia/Kolkata')::date >=
      case when w.next_actor in ('customer', 'discom', 'government')
           then w.external_wait_threshold_days else w.inactivity_threshold_days end
  union all
  -- Evidence added after the entry counts, because the entry itself can never be edited.
  select w.org_id, w.id, 'missing_evidence', w.current_label, null, 'stage_event', w.arrival_id, w.arrived_at,
         w.owner_id, null, w.arrival_id::text, null
    from worked w
    where w.current_is_official and w.arrival_id is not null and not exists (
      select 1 from public.documents d
      where d.org_id = w.org_id and d.application_id = w.id and d.status in ('pending_review', 'verified')
        and (d.id = w.evidence_document_id
             or (d.document_type in ('stage_evidence', 'discom_letter') and d.uploaded_at >= w.arrived_at)))
  union all
  select org_id, id, 'inactive_owner', owner_name, null, 'application', id, null, null, null, owner_id::text, null
    from worked where not owner_is_active
)
select org_id, application_id, kind, detail, due_on, record_kind, record_id, since, responsible_id, note,
       kind || ':' || cause as condition_key,
       case when kind in ('blocked_task', 'document_conflict', 'documents_unchecked', 'rejected_document', 'unresolved_finding')
            then 'blocked' else 'needs_attention' end as state,
       case kind
         when 'official_deadline' then 1
         when 'document_conflict' then 2
         when 'blocked_task' then 3
         when 'documents_unchecked' then 4
         when 'unresolved_finding' then 5
         when 'rejected_document' then 6
         when 'overdue_task' then 7
         when 'inactive_owner' then 8
         when 'unassigned_task' then 9
         when 'internal_target' then 10
         when 'inactive' then 11
         when 'missing_evidence' then 12
         when 'missing_document' then 13
         else 14 end as rank,
       document_type
from found;

-- ---------------------------------------------------------------------------
-- Acknowledgements
-- ---------------------------------------------------------------------------
-- Add-only. The latest row for a cause counts, and only until its look-again date. The state of
-- the application never changes because of one.

create table public.attention_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  condition_key text not null,
  note text not null check (length(trim(note)) between 3 and 500),
  look_again_on date not null,
  acknowledged_by uuid not null,
  acknowledged_at timestamptz not null default clock_timestamp(),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, acknowledged_by) references public.profiles (org_id, id)
);
create index attention_acknowledgements_idx
  on public.attention_acknowledgements (org_id, application_id, condition_key, acknowledged_at desc);

alter table public.attention_acknowledgements enable row level security;
revoke all on public.attention_acknowledgements from anon, authenticated, service_role;
grant select on public.attention_acknowledgements to authenticated;
grant select, insert on public.attention_acknowledgements to service_role;
create policy office_reads on public.attention_acknowledgements for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create trigger append_only before update or delete on public.attention_acknowledgements
  for each row execute function private.forbid_change();
create trigger audit after insert on public.attention_acknowledgements
  for each row execute function private.write_audit();

create function public.acknowledge_attention(
  p_application_id uuid, p_condition_key text, p_note text, p_look_again_on date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_kind text;
  v_today date := private.today_in_india();
begin
  select kind into v_kind from public.application_attention
    where org_id = v_org and application_id = p_application_id and condition_key = p_condition_key;
  if v_kind is null then
    raise exception 'This reason no longer applies. Reload the page.';
  end if;
  if v_kind = 'official_deadline' then
    raise exception 'An official limit cannot be acknowledged. Record the stage or act on it.';
  end if;
  if length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Say why this can wait.';
  end if;
  -- Today's date brings a reason back straight away.
  if p_look_again_on is null or p_look_again_on < v_today or p_look_again_on > v_today + 14 then
    raise exception 'Choose a date within the next 14 days.';
  end if;
  insert into public.attention_acknowledgements (org_id, application_id, condition_key, note, look_again_on, acknowledged_by)
  values (v_org, p_application_id, p_condition_key, trim(p_note), p_look_again_on, auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- One row per application
-- ---------------------------------------------------------------------------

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
       r.reasons,
       r.state,
       r.kinds,
       r.responsible_ids,
       r.all_acknowledged,
       a.status,
       s.code as stage_code,
       (now() at time zone 'Asia/Kolkata')::date - (a.last_progress_at at time zone 'Asia/Kolkata')::date
         as days_without_progress,
       now() as evaluated_at
from public.applications a
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.scheme_stages s on s.id = a.current_stage_id
join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id
join (
  select f.org_id, f.application_id,
         min(f.rank) as priority,
         min(f.due_on) as earliest_due_on,
         jsonb_agg(jsonb_build_object(
             'kind', f.kind, 'detail', f.detail, 'due_on', f.due_on, 'state', f.state, 'key', f.condition_key,
             'record_kind', f.record_kind, 'record_id', f.record_id, 'since', f.since, 'note', f.note,
             'document_type', f.document_type, 'responsible_id', f.responsible_id, 'responsible_name', person.full_name,
             'acknowledged_until', k.look_again_on, 'acknowledged_note', k.note, 'acknowledged_by', k.full_name)
           order by f.rank, f.due_on nulls last, f.detail) as reasons,
         case when bool_or(f.state = 'blocked') then 'blocked' else 'needs_attention' end as state,
         array_agg(distinct f.kind) as kinds,
         array_agg(distinct f.responsible_id) filter (where f.responsible_id is not null) as responsible_ids,
         bool_and(k.look_again_on is not null) as all_acknowledged
  from public.application_attention f
  left join public.profiles person on person.org_id = f.org_id and person.id = f.responsible_id
  left join lateral (
    select latest.* from (
      select x.look_again_on, x.note, who.full_name
      from public.attention_acknowledgements x
      join public.profiles who on who.org_id = x.org_id and who.id = x.acknowledged_by
      where x.org_id = f.org_id and x.application_id = f.application_id and x.condition_key = f.condition_key
      order by x.acknowledged_at desc limit 1
    ) latest
    where latest.look_again_on > (now() at time zone 'Asia/Kolkata')::date and f.kind <> 'official_deadline'
  ) k on true
  group by f.org_id, f.application_id
) r on r.org_id = a.org_id and r.application_id = a.id;

-- attention_state: blocked, needs_attention or on_track. Null once a case is closed, and for a
-- case on hold unless an official limit is near.
create or replace view public.application_list with (security_invoker = true) as
select a.org_id, a.id, a.reference_no, a.status, a.customer_id, c.full_name as customer_name, c.phone as customer_phone,
       a.site_city, a.utility_code, a.consumer_number, a.capacity_kwp,
       s.code as stage_code, s.label as stage_label, s.position as stage_position,
       a.owner_id, p.full_name as owner_name, a.last_progress_at, a.created_at,
       f.state is not null as needs_attention,
       lower(concat_ws(' ', 'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'),
         c.full_name, c.phone, a.consumer_number, a.portal_application_no, a.site_city)) as search_text,
       coalesce(f.state, case when a.status = 'open' then 'on_track' end) as attention_state
from public.applications a
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.scheme_stages s on s.id = a.current_stage_id
join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id
left join (
  select org_id, application_id,
         case when bool_or(state = 'blocked') then 'blocked' else 'needs_attention' end as state
  from public.application_attention group by org_id, application_id
) f on f.org_id = a.org_id and f.application_id = a.id;

revoke all on function
  public.save_monitoring_settings(int, int, int, int),
  public.acknowledge_attention(uuid, text, text, date)
from public, anon;
grant execute on function
  public.save_monitoring_settings(int, int, int, int),
  public.acknowledge_attention(uuid, text, text, date)
to authenticated;
