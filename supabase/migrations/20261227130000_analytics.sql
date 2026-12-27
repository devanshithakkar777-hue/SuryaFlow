-- Operational metrics. Read-only: this adds views and one function, and changes no record.
-- Each view holds one row per record, so a record cannot be counted twice. The dashboard counts
-- the same views. Definitions in words: docs/product/management-analytics.md.
-- security_invoker: the caller's own row-level security applies to every table underneath.

-- Documents an open application needs by its next required stage, one row per type.
create view public.metric_requirements with (security_invoker = true) as
select a.org_id, a.id as application_id, a.owner_id, a.utility_code, r.document_type, t.field_can_upload,
       case when d.conflict then 'mismatch' when d.verified then 'verified' when d.waiting then 'waiting'
            when d.rejected then 'rejected' else 'missing' end as state
from public.applications a
join public.scheme_stages s on s.id = a.current_stage_id
join public.scheme_document_requirements r on r.scheme_version_id = a.scheme_version_id
join public.scheme_stages rs on rs.scheme_version_id = r.scheme_version_id and rs.code = r.required_for_stage
join public.document_types t on t.code = r.document_type
cross join lateral (
  select coalesce(bool_or(d.status = 'verified'), false) as verified,
         -- Verified, but a serious difference from the application is not dismissed.
         coalesce(bool_or(d.status = 'verified' and exists (
           select 1 from public.findings f
           where f.org_id = d.org_id and f.document_id = d.id and f.severity = 'blocker' and f.status <> 'dismissed'
         )), false) as conflict,
         coalesce(bool_or(d.status = 'pending_review'), false) as waiting,
         coalesce(bool_or(d.status = 'rejected'), false) as rejected
  from public.documents d
  where d.org_id = a.org_id and d.application_id = a.id and d.document_type = r.document_type
) d
where a.status = 'open'
  and rs.position <= (select min(n.position) from public.scheme_stages n
                      where n.scheme_version_id = a.scheme_version_id
                        and n.position > s.position and not n.is_skippable);

create view public.metric_applications with (security_invoker = true) as
select a.org_id, a.id, a.status, a.status in ('open', 'on_hold') as is_active,
       a.owner_id, a.utility_code, a.created_at,
       s.code as stage_code, s.label as stage_label, s.position as stage_position,
       next_stage.label as next_stage_label, next_stage.actor as next_actor,
       (now() at time zone 'Asia/Kolkata')::date - reached.on_date as days_at_stage,
       attention.application_id is not null as needs_attention,
       coalesce(attention.inactive, false) as no_recent_progress,
       coalesce(needs.incomplete, false) as awaiting_documents,
       a.status = 'open' and coalesce(next_stage.is_official, false)
         and coalesce(needs.all_verified, true) and a.documents_recheck_since is null as awaiting_official_update,
       completion.at as completed_at
from public.applications a
join public.scheme_stages s on s.id = a.current_stage_id
left join lateral (
  select n.label, n.actor, n.is_official from public.scheme_stages n
  where n.scheme_version_id = a.scheme_version_id and n.position > s.position and not n.is_skippable
  order by n.position limit 1
) next_stage on true
left join lateral (
  select e.occurred_on as on_date from public.stage_events e
  where e.org_id = a.org_id and e.application_id = a.id and e.to_stage_id = a.current_stage_id
  order by e.recorded_at desc limit 1
) reached on true
left join (
  select org_id, application_id, bool_or(kind = 'inactive') as inactive
  from public.application_attention group by org_id, application_id
) attention on attention.org_id = a.org_id and attention.application_id = a.id
left join (
  select org_id, application_id, bool_or(state in ('missing', 'rejected')) as incomplete,
         bool_and(state = 'verified') as all_verified
  from public.metric_requirements group by org_id, application_id
) needs on needs.org_id = a.org_id and needs.application_id = a.id
-- The date comes from the audit log. A case loaded as already completed has none.
left join lateral (
  select max(l.at) as at from public.audit_log l
  where a.status = 'completed' and l.org_id = a.org_id and l.application_id = a.id
    and l.entity = 'applications' and l.action = 'update' and l.after ->> 'status' = 'completed'
) completion on true;

create view public.metric_documents with (security_invoker = true) as
select d.org_id, d.id, d.application_id, d.document_type, d.status, d.uploaded_at,
       a.status as application_status, a.owner_id, a.utility_code,
       d.status <> 'superseded' and a.status in ('open', 'on_hold') as is_current,
       d.status = 'rejected' and a.status in ('open', 'on_hold') and not exists (
         select 1 from public.documents o
         where o.org_id = d.org_id and o.application_id = d.application_id
           and o.document_type = d.document_type and o.status in ('pending_review', 'verified')
       ) as needs_replacement,
       d.status <> 'superseded' and a.status in ('open', 'on_hold') and exists (
         select 1 from public.findings f
         where f.org_id = d.org_id and f.document_id = d.id
           and ((f.severity = 'blocker' and f.status <> 'dismissed')
                or (f.severity = 'warning' and f.status = 'open'))
       ) as has_problem,
       d.status = 'verified' and a.status in ('open', 'on_hold') and exists (
         select 1 from public.findings f
         where f.org_id = d.org_id and f.document_id = d.id and f.severity = 'blocker' and f.status <> 'dismissed'
       ) as is_mismatched
from public.documents d
join public.applications a on a.org_id = d.org_id and a.id = d.application_id;

-- Every decision on a document. reviewed_at stands in only for records loaded as already reviewed.
create view public.metric_document_decisions with (security_invoker = true) as
select l.org_id, l.entity_id as document_id, l.application_id, l.after ->> 'status' as decision, l.at as decided_at
from public.audit_log l
where l.entity = 'documents' and l.action = 'update' and l.after ->> 'status' in ('verified', 'rejected')
union all
select d.org_id, d.id, d.application_id, d.status::text, d.reviewed_at
from public.documents d
where d.status in ('verified', 'rejected') and not exists (
  select 1 from public.audit_log l
  where l.org_id = d.org_id and l.application_id = d.application_id and l.entity = 'documents'
    and l.entity_id = d.id and l.action = 'update' and l.after ->> 'status' in ('verified', 'rejected')
);

create view public.metric_tasks with (security_invoker = true) as
select t.org_id, t.id, t.application_id, t.assignee_id, t.is_field_task, t.status, t.due_on,
       t.created_at, t.completed_at, a.status as application_status, a.owner_id, a.utility_code,
       x.is_unfinished,
       x.is_unfinished and t.status = 'blocked' as is_blocked,
       x.is_unfinished and coalesce(t.due_on < x.today, false) as is_overdue,
       x.is_unfinished and coalesce(t.due_on between x.today and x.today + 7, false) as is_due_soon
from public.tasks t
join public.applications a on a.org_id = t.org_id and a.id = t.application_id
cross join lateral (
  select t.status in ('open', 'in_progress', 'blocked') and a.status in ('open', 'on_hold') as is_unfinished,
         (now() at time zone 'Asia/Kolkata')::date as today
) x;

-- Time from reaching a stage to recording the next. Left out: cases caught up from old records,
-- because the steps between were not dated, and stages that were moved back and redone.
create view public.metric_stage_visits with (security_invoker = true) as
select v.org_id, v.application_id, a.owner_id, a.utility_code,
       s.code as stage_code, s.label as stage_label, s.position as stage_position,
       v.reached_on, v.left_on, v.left_on - v.reached_on as days
from (
  select e.org_id, e.application_id, e.to_stage_id as stage_id, e.occurred_on as reached_on,
         lead(e.occurred_on) over w as left_on, lead(e.kind) over w as left_by
  from public.stage_events e
  window w as (partition by e.org_id, e.application_id order by e.recorded_at, e.occurred_on)
) v
join public.applications a on a.org_id = v.org_id and a.id = v.application_id
join public.scheme_stages s on s.id = v.stage_id
where v.left_by = 'advance' and v.left_on >= v.reached_on and not exists (
  select 1 from public.stage_events b
  join public.scheme_stages bf on bf.id = b.from_stage_id
  join public.scheme_stages bt on bt.id = b.to_stage_id
  where b.org_id = v.org_id and b.application_id = v.application_id and b.kind = 'move_back'
    and s.position between bt.position and bf.position
);

-- ---------------------------------------------------------------------------
-- Management analytics
-- ---------------------------------------------------------------------------

-- Everything on the Analytics page, in one consistent read. Owners only. It returns counts,
-- durations, stage names and staff names, and nothing about a customer.
-- The period applies to "period" and "weeks"; p_status applies to the current figures.
create function public.management_analytics(
  p_from date, p_to date, p_person uuid default null,
  p_status public.application_status default null, p_utility text default null
) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_from timestamptz := p_from::timestamp at time zone 'Asia/Kolkata';
  v_until timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Kolkata';
  v_result jsonb;
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can see management analytics' using errcode = 'insufficient_privilege';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_to > v_today or p_to - p_from > 366 then
    raise exception 'Invalid period' using errcode = 'invalid_parameter_value';
  end if;
  if p_status is not null and p_status not in ('open', 'on_hold') then
    raise exception 'Invalid status' using errcode = 'invalid_parameter_value';
  end if;
  if p_person is not null and not exists (select 1 from public.profiles where id = p_person) then
    raise exception 'Unknown person' using errcode = 'invalid_parameter_value';
  end if;
  if p_utility is not null and not exists (select 1 from public.utilities where code = p_utility) then
    raise exception 'Unknown DISCOM' using errcode = 'invalid_parameter_value';
  end if;

  with
  -- One case book per request: every application the filters allow, whatever its status.
  book as materialized (
    select * from public.metric_applications
    where (p_person is null or owner_id = p_person) and (p_utility is null or utility_code = p_utility)
  ),
  live as (select * from book where is_active and (p_status is null or status = p_status)),
  docs as materialized (
    select * from public.metric_documents
    where (p_person is null or owner_id = p_person) and (p_utility is null or utility_code = p_utility)
  ),
  live_docs as (select * from docs where is_current and (p_status is null or application_status = p_status)),
  work as materialized (
    select * from public.metric_tasks
    where (p_person is null or assignee_id = p_person) and (p_utility is null or utility_code = p_utility)
  ),
  live_work as (select * from work where is_unfinished and (p_status is null or application_status = p_status)),
  evidence as (
    select * from public.metric_requirements
    where field_can_upload and p_status is distinct from 'on_hold'
      and (p_person is null or owner_id = p_person) and (p_utility is null or utility_code = p_utility)
  ),
  stage_rows as (
    select stage_code, min(stage_label) as label, min(stage_position) as position,
           min(next_stage_label) as next_label, min(next_actor) as next_actor,
           count(*) filter (where status = 'open') as open_count,
           count(*) filter (where status = 'on_hold') as on_hold_count,
           count(*) filter (where needs_attention) as attention_count,
           jsonb_build_object(
             'count', count(days_at_stage) filter (where status = 'open'),
             'average', avg(days_at_stage) filter (where status = 'open'),
             'median', percentile_cont(0.5) within group (order by days_at_stage) filter (where status = 'open'),
             'longest', max(days_at_stage) filter (where status = 'open')) as waiting
    from live group by stage_code
  ),
  people as (
    select p.id, p.full_name, p.is_active,
           (select count(*) from live_work w where w.assignee_id = p.id) as unfinished,
           (select count(*) from live_work w where w.assignee_id = p.id and w.is_blocked) as blocked,
           (select count(*) from live_work w where w.assignee_id = p.id and w.is_overdue) as overdue,
           (select count(*) from live_work w where w.assignee_id = p.id and w.is_due_soon) as due_soon,
           (select count(*) from live l where l.owner_id = p.id) as applications
    from public.profiles p where p_person is null or p.id = p_person
    union all
    select null, null, true, count(*), count(*) filter (where is_blocked), count(*) filter (where is_overdue),
           count(*) filter (where is_due_soon), 0
    from live_work where assignee_id is null having count(*) > 0
  ),
  decisions as materialized (
    select x.document_id, x.decision, x.decided_at, d.uploaded_at,
           min(x.decided_at) over (partition by x.document_id) as first_decided_at
    from public.metric_document_decisions x join docs d on d.id = x.document_id
  ),
  -- One row per document: the last decision inside the period.
  reviewed as (
    select distinct on (document_id) document_id, decision from decisions
    where decided_at >= v_from and decided_at < v_until order by document_id, decided_at desc
  ),
  first_reviews as (
    select distinct document_id, extract(epoch from first_decided_at - uploaded_at) / 86400 as days
    from decisions where first_decided_at >= v_from and first_decided_at < v_until
  ),
  finished as (
    select is_field_task, case when completed_at >= created_at
             then extract(epoch from completed_at - created_at) / 86400 end as days
    from work where status = 'done' and completed_at >= v_from and completed_at < v_until
  ),
  visits as (
    select stage_code, min(stage_label) as label, min(stage_position) as position,
           jsonb_build_object('count', count(*), 'average', avg(days),
             'median', percentile_cont(0.5) within group (order by days), 'longest', max(days)) as time
    from public.metric_stage_visits
    where left_on between p_from and p_to
      and (p_person is null or owner_id = p_person) and (p_utility is null or utility_code = p_utility)
    group by stage_code
  ),
  -- Whole weeks only, Monday to Sunday, from the first record on. The first record is the
  -- company's, not the filter's, so a filter cannot shorten the trend. No records, no weeks.
  weeks as (
    select first.monday + 7 * n as starts_on
    from (select d + (8 - extract(isodow from d)::int) % 7 as monday
          from (select greatest(p_from, min((created_at at time zone 'Asia/Kolkata')::date)) as d
                from public.applications having count(*) > 0) f) first,
         generate_series(0, 53) n
    where first.monday + 7 * n + 6 <= least(p_to, v_today - 1)
  )
  select jsonb_build_object(
    'applications', (select jsonb_build_object(
        'total', count(*),
        'open', count(*) filter (where status = 'open'),
        'on_hold', count(*) filter (where status = 'on_hold'),
        'completed', count(*) filter (where status = 'completed'),
        'withdrawn', count(*) filter (where status = 'withdrawn'),
        'closed_by_authority', count(*) filter (where status = 'closed_by_authority')) from book),
    'current', (select jsonb_build_object(
        'active', count(*),
        'needs_attention', count(*) filter (where needs_attention),
        'no_recent_progress', count(*) filter (where no_recent_progress),
        'awaiting_documents', count(*) filter (where awaiting_documents),
        'awaiting_official_update', count(*) filter (where awaiting_official_update)) from live),
    'stages', coalesce((select jsonb_agg(to_jsonb(s) order by s.position) from stage_rows s), '[]'),
    'workload', coalesce((select jsonb_agg(to_jsonb(p) order by p.unfinished desc, p.full_name nulls last)
                          from people p where p.is_active or p.unfinished + p.applications > 0), '[]'),
    'documents', (select jsonb_build_object(
        'waiting', count(*) filter (where status = 'pending_review'),
        'verified', count(*) filter (where status = 'verified' and not is_mismatched),
        'mismatched', count(*) filter (where is_mismatched),
        'rejected', count(*) filter (where status = 'rejected'),
        'need_replacement', count(distinct (application_id, document_type)) filter (where needs_replacement),
        'applications_with_problems',
          count(distinct application_id) filter (where needs_replacement or has_problem),
        'oldest_waiting_days', extract(epoch from now() - min(uploaded_at)
          filter (where status = 'pending_review')) / 86400) from live_docs),
    'tasks', (select jsonb_build_object(
        'unfinished', count(*),
        'to_do', count(*) filter (where status = 'open'),
        'in_progress', count(*) filter (where status = 'in_progress'),
        'blocked', count(*) filter (where is_blocked),
        'overdue', count(*) filter (where is_overdue),
        'undated', count(*) filter (where due_on is null)) from live_work),
    'field', (select jsonb_build_object(
        'unfinished', count(*),
        'to_do', count(*) filter (where status = 'open'),
        'in_progress', count(*) filter (where status = 'in_progress'),
        'blocked', count(*) filter (where is_blocked),
        'overdue', count(*) filter (where is_overdue),
        'due_soon', count(*) filter (where is_due_soon)) from live_work where is_field_task),
    'site_evidence', (select jsonb_build_object(
        'missing', count(*) filter (where state = 'missing'),
        'rejected', count(*) filter (where state = 'rejected'),
        'waiting', count(*) filter (where state = 'waiting')) from evidence),
    'period', jsonb_build_object(
        'completed', (select count(*) from book where completed_at >= v_from and completed_at < v_until),
        'completed_without_date', (select count(*) from book where status = 'completed' and completed_at is null),
        'documents_verified', (select count(*) from reviewed where decision = 'verified'),
        'documents_rejected', (select count(*) from reviewed where decision = 'rejected'),
        'review_wait', (select jsonb_build_object('count', count(*), 'average', avg(days),
            'median', percentile_cont(0.5) within group (order by days), 'longest', max(days)) from first_reviews),
        'tasks_finished', (select count(*) from finished),
        'field_tasks_finished', (select count(*) from finished where is_field_task),
        'task_time', (select jsonb_build_object('count', count(days), 'average', avg(days),
            'median', percentile_cont(0.5) within group (order by days), 'longest', max(days)) from finished),
        'tasks_without_valid_time', (select count(*) from finished where days is null),
        'stages', coalesce((select jsonb_agg(to_jsonb(v) order by v.position) from visits v), '[]')),
    'weeks', coalesce((select jsonb_agg(jsonb_build_object('starts_on', w.starts_on,
        'added', (select count(*) from book b
                  where (b.created_at at time zone 'Asia/Kolkata')::date between w.starts_on and w.starts_on + 6),
        'completed', (select count(*) from book b
                  where (b.completed_at at time zone 'Asia/Kolkata')::date between w.starts_on and w.starts_on + 6))
        order by w.starts_on) from weeks w), '[]')
  ) into v_result;
  return v_result;
end $$;

revoke all on public.metric_requirements, public.metric_applications, public.metric_documents,
  public.metric_document_decisions, public.metric_tasks, public.metric_stage_visits from anon, authenticated;
grant select on public.metric_requirements, public.metric_applications, public.metric_documents,
  public.metric_document_decisions, public.metric_tasks, public.metric_stage_visits
  to authenticated, service_role;
revoke all on function public.management_analytics(date, date, uuid, public.application_status, text)
  from public, anon;
grant execute on function public.management_analytics(date, date, uuid, public.application_status, text)
  to authenticated;
