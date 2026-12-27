-- Analytics: blocked applications, planned visits, customer messages, and the records behind each figure.
-- Read-only: it changes no record. Definitions in words: docs/product/management-analytics.md.
-- The views below keep every column they had and gain new ones at the end.

create or replace view public.metric_applications with (security_invoker = true) as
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
       completion.at as completed_at,
       coalesce(attention.blocked, false) as is_blocked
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
  select org_id, application_id, bool_or(kind = 'inactive') as inactive,
         bool_or(state = 'blocked') as blocked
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

create or replace view public.metric_tasks with (security_invoker = true) as
select t.org_id, t.id, t.application_id, t.assignee_id, t.is_field_task, t.status, t.due_on,
       t.created_at, t.completed_at, a.status as application_status, a.owner_id, a.utility_code,
       x.is_unfinished,
       x.is_unfinished and t.status = 'blocked' as is_blocked,
       x.is_unfinished and coalesce(t.due_on < x.today, false) as is_overdue,
       x.is_unfinished and coalesce(t.due_on between x.today and x.today + 7, false) as is_due_soon,
       t.visit_on,
       -- Where a planned visit stands. Null for work that is finished or not for a technician.
       case when not (x.is_unfinished and t.is_field_task) then null when t.visit_on is null then 'unplanned'
            when t.visit_on < x.today then 'passed' when t.visit_on = x.today then 'today'
            when t.visit_on <= x.today + 7 then 'next_week' else 'later' end as visit_state,
       t.status = 'done' and t.review is not distinct from 'waiting' as is_to_check
from public.tasks t
join public.applications a on a.org_id = t.org_id and a.id = t.application_id
cross join lateral (
  select t.status in ('open', 'in_progress', 'blocked') and a.status in ('open', 'on_hold') as is_unfinished,
         (now() at time zone 'Asia/Kolkata')::date as today
) x;

-- Customer messages, one row each. sent_on is the day staff say they sent it; null when that was
-- never recorded or was withdrawn. It is not proof of delivery.
create view public.metric_messages with (security_invoker = true) as
select m.org_id, m.id, m.customer_id, m.customer_name, m.application_id, m.reference_no, m.category,
       m.reviewed_by, m.reviewed_at, m.sent_on, a.utility_code
from public.customer_message_list m
left join public.applications a on a.org_id = m.org_id and a.id = m.application_id;

create or replace function public.management_analytics(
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
  -- A message belongs to the person who reviewed it. One without an application has no DISCOM.
  notes as materialized (
    select * from public.metric_messages
    where (p_person is null or reviewed_by = p_person) and (p_utility is null or utility_code = p_utility)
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
        'blocked', count(*) filter (where is_blocked),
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
    'visits', (select jsonb_build_object(
        'today', count(*) filter (where visit_state = 'today'),
        'next_week', count(*) filter (where visit_state = 'next_week'),
        'later', count(*) filter (where visit_state = 'later'),
        'passed', count(*) filter (where visit_state = 'passed'),
        'unplanned', count(*) filter (where visit_state = 'unplanned'),
        'to_check', count(*) filter (where is_to_check)) from work
        where p_status is null or application_status = p_status),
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
    'messages', (select jsonb_build_object(
        'reviewed', count(*) filter (where reviewed_at >= v_from and reviewed_at < v_until),
        'sent', count(*) filter (where sent_on between p_from and p_to),
        'not_sent', count(*) filter (where reviewed_at >= v_from and reviewed_at < v_until and sent_on is null),
        'customers', count(distinct customer_id) filter (where sent_on between p_from and p_to),
        'cases_without', (select count(*) from live l where l.status = 'open' and not exists (
          select 1 from public.metric_messages m where m.org_id = l.org_id and m.application_id = l.id
            and m.sent_on between p_from and p_to))) from notes),
    'weeks', coalesce((select jsonb_agg(jsonb_build_object('starts_on', w.starts_on,
        'added', (select count(*) from book b
                  where (b.created_at at time zone 'Asia/Kolkata')::date between w.starts_on and w.starts_on + 6),
        'completed', (select count(*) from book b
                  where (b.completed_at at time zone 'Asia/Kolkata')::date between w.starts_on and w.starts_on + 6))
        order by w.starts_on) from weeks w), '[]')
  ) into v_result;
  return v_result;
end $$;

-- The records behind one figure of the Analytics page, under the same filters. Owners only.
-- p_stage narrows an application figure to one stage. p_unassigned shows only work nobody holds.
-- A test compares each figure with the number of rows returned here.
create function public.analytics_records(
  p_figure text, p_from date, p_to date, p_person uuid default null,
  p_status public.application_status default null, p_utility text default null,
  p_stage text default null, p_unassigned boolean default false, p_limit int default 25, p_offset int default 0
) returns table (
  kind text, record_id uuid, application_id uuid, reference_no bigint, customer_name text, title text,
  person text, happened_on date, days numeric, total bigint
)
language plpgsql stable set search_path = '' as $$
declare
  v_from timestamptz := p_from::timestamp at time zone 'Asia/Kolkata';
  v_until timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Kolkata';
  -- Field work uses the same rules as all tasks.
  v_field boolean := p_figure like 'field\_%';
  v_task text := regexp_replace(p_figure, '^field_', 'tasks_');
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can see management analytics' using errcode = 'insufficient_privilege';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 366
     or p_limit not between 1 and 100 or p_offset < 0 then
    raise exception 'Invalid request' using errcode = 'invalid_parameter_value';
  end if;

  if p_figure in ('active', 'open', 'on_hold', 'needs_attention', 'blocked', 'no_recent_progress', 'awaiting_documents',
                  'awaiting_official_update', 'cases_without_message', 'document_problems', 'completed',
                  'completed_without_date', 'added') then
    return query
      select 'application', m.id, m.id, a.reference_no, c.full_name, m.stage_label, o.full_name,
             case when p_figure = 'completed' then (m.completed_at at time zone 'Asia/Kolkata')::date
                  when p_figure = 'added' then (m.created_at at time zone 'Asia/Kolkata')::date end,
             case when m.is_active then m.days_at_stage::numeric end, count(*) over ()
      from public.metric_applications m
      join public.applications a on a.org_id = m.org_id and a.id = m.id
      join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
      left join public.profiles o on o.org_id = m.org_id and o.id = m.owner_id
      where (p_person is null or m.owner_id = p_person) and (p_utility is null or m.utility_code = p_utility)
        and (p_stage is null or m.stage_code = p_stage)
        and case p_figure
              when 'completed' then m.completed_at >= v_from and m.completed_at < v_until
              when 'completed_without_date' then m.status = 'completed' and m.completed_at is null
              when 'added' then m.created_at >= v_from and m.created_at < v_until
              else m.is_active and (p_status is null or m.status = p_status) and case p_figure
                when 'active' then true
                when 'open' then m.status = 'open'
                when 'on_hold' then m.status = 'on_hold'
                when 'needs_attention' then m.needs_attention
                when 'blocked' then m.is_blocked
                when 'no_recent_progress' then m.no_recent_progress
                when 'awaiting_documents' then m.awaiting_documents
                when 'awaiting_official_update' then m.awaiting_official_update
                when 'cases_without_message' then m.status = 'open' and not exists (
                  select 1 from public.metric_messages x where x.org_id = m.org_id and x.application_id = m.id
                    and x.sent_on between p_from and p_to)
                when 'document_problems' then exists (
                  select 1 from public.metric_documents d where d.org_id = m.org_id and d.application_id = m.id
                    and (d.needs_replacement or d.has_problem)) end end
      order by 8 desc nulls last, 9 desc nulls last, 4 limit p_limit offset p_offset;

  elsif p_figure in ('documents_waiting', 'documents_verified', 'documents_mismatched', 'documents_rejected',
                     'documents_to_replace', 'period_verified', 'period_rejected', 'review_time') then
    return query
      with book as (
        select d.* from public.metric_documents d
        where (p_person is null or d.owner_id = p_person) and (p_utility is null or d.utility_code = p_utility)
      ),
      live as (select * from book b where b.is_current and (p_status is null or b.application_status = p_status)),
      decided as (
        select b.id, b.application_id, b.document_type, b.uploaded_at, x.decision, x.decided_at,
               min(x.decided_at) over (partition by b.id) as first_at,
               row_number() over (partition by b.id order by x.decided_at desc) as latest
        from public.metric_document_decisions x join book b on b.id = x.document_id
        where p_figure = 'review_time' or (p_figure in ('period_verified', 'period_rejected')
              and x.decided_at >= v_from and x.decided_at < v_until)
      ),
      hits as (
        select l.id, l.application_id, l.document_type, l.uploaded_at as at,
               case when l.status = 'pending_review' then extract(epoch from now() - l.uploaded_at) / 86400 end as days
        from live l
        where case p_figure when 'documents_waiting' then l.status = 'pending_review'
                when 'documents_verified' then l.status = 'verified' and not l.is_mismatched
                when 'documents_mismatched' then l.is_mismatched
                when 'documents_rejected' then l.status = 'rejected' else false end
        union all
        -- One missing file, however many copies were rejected: the latest stands for it.
        (select distinct on (l.application_id, l.document_type) l.id, l.application_id, l.document_type, l.uploaded_at, null
         from live l where p_figure = 'documents_to_replace' and l.needs_replacement
         order by l.application_id, l.document_type, l.uploaded_at desc)
        union all
        select d.id, d.application_id, d.document_type, d.decided_at, null from decided d
        where d.latest = 1 and p_figure <> 'review_time' and d.decision = replace(p_figure, 'period_', '')
        union all
        select d.id, d.application_id, d.document_type, d.first_at, extract(epoch from d.first_at - d.uploaded_at) / 86400
        from decided d where d.latest = 1 and p_figure = 'review_time' and d.first_at >= v_from and d.first_at < v_until
      )
      select 'document', h.id, h.application_id, a.reference_no, c.full_name, t.label, o.full_name,
             (h.at at time zone 'Asia/Kolkata')::date, h.days, count(*) over ()
      from hits h
      join public.applications a on a.id = h.application_id
      join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
      join public.document_types t on t.code = h.document_type
      left join public.profiles o on o.org_id = a.org_id and o.id = a.owner_id
      order by h.days desc nulls last, h.at desc, a.reference_no, h.id limit p_limit offset p_offset;

  elsif v_task in ('tasks_unfinished', 'tasks_blocked', 'tasks_overdue', 'tasks_undated', 'tasks_due_soon', 'tasks_finished')
        or p_figure in ('task_time', 'task_time_invalid', 'work_to_check')
        or p_figure in ('visits_today', 'visits_next_week', 'visits_later', 'visits_passed', 'visits_unplanned') then
    return query
      select 'task', m.id, m.application_id, a.reference_no, c.full_name, t.title, o.full_name,
             case when p_figure like 'visits%' then coalesce(m.visit_on, m.due_on)
                  when m.status = 'done' then (m.completed_at at time zone 'Asia/Kolkata')::date else m.due_on end,
             case when p_figure = 'task_time' then extract(epoch from m.completed_at - m.created_at) / 86400 end,
             count(*) over ()
      from public.metric_tasks m
      join public.tasks t on t.org_id = m.org_id and t.id = m.id
      join public.applications a on a.org_id = m.org_id and a.id = m.application_id
      join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
      left join public.profiles o on o.org_id = m.org_id and o.id = m.assignee_id
      where (p_person is null or m.assignee_id = p_person) and (p_utility is null or m.utility_code = p_utility)
        and (not p_unassigned or m.assignee_id is null) and (not v_field or m.is_field_task)
        and case when v_task = 'tasks_finished' or p_figure like 'task\_time%' then
              m.status = 'done' and m.completed_at >= v_from and m.completed_at < v_until
              and (p_figure <> 'task_time' or m.completed_at >= m.created_at)
              and (p_figure <> 'task_time_invalid' or m.completed_at < m.created_at)
            else (p_status is null or m.application_status = p_status) and case
              when p_figure = 'work_to_check' then m.is_to_check
              when p_figure like 'visits%' then coalesce(m.visit_state = replace(p_figure, 'visits_', ''), false)
              else m.is_unfinished and case v_task when 'tasks_unfinished' then true when 'tasks_blocked' then m.is_blocked
                when 'tasks_overdue' then m.is_overdue when 'tasks_undated' then m.due_on is null
                when 'tasks_due_soon' then m.is_due_soon end end end
      order by 9 desc nulls last, 8 nulls last, 4, m.id limit p_limit offset p_offset;

  elsif p_figure in ('photos_missing', 'photos_rejected', 'photos_waiting') then
    return query
      select 'evidence', m.application_id, m.application_id, a.reference_no, c.full_name, t.label, o.full_name,
             null::date, null::numeric, count(*) over ()
      from public.metric_requirements m
      join public.applications a on a.org_id = m.org_id and a.id = m.application_id
      join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
      join public.document_types t on t.code = m.document_type
      left join public.profiles o on o.org_id = m.org_id and o.id = m.owner_id
      where m.field_can_upload and p_status is distinct from 'on_hold' and m.state = replace(p_figure, 'photos_', '')
        and (p_person is null or m.owner_id = p_person) and (p_utility is null or m.utility_code = p_utility)
      order by 4, 6 limit p_limit offset p_offset;

  elsif p_figure = 'stage_time' and p_stage is not null then
    return query
      select 'application', m.application_id, m.application_id, a.reference_no, c.full_name, m.stage_label, o.full_name,
             m.left_on, m.days::numeric, count(*) over ()
      from public.metric_stage_visits m
      join public.applications a on a.org_id = m.org_id and a.id = m.application_id
      join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
      left join public.profiles o on o.org_id = m.org_id and o.id = m.owner_id
      where m.stage_code = p_stage and m.left_on between p_from and p_to
        and (p_person is null or m.owner_id = p_person) and (p_utility is null or m.utility_code = p_utility)
      order by 9 desc, 4 limit p_limit offset p_offset;

  elsif p_figure in ('messages_reviewed', 'messages_sent', 'messages_not_sent', 'customers_messaged') then
    return query
      with hits as (
        select m.*, row_number() over (partition by m.customer_id order by m.sent_on desc, m.reviewed_at desc) as place
        from public.metric_messages m
        where (p_person is null or m.reviewed_by = p_person) and (p_utility is null or m.utility_code = p_utility)
          and case when p_figure in ('messages_sent', 'customers_messaged') then m.sent_on between p_from and p_to
                else m.reviewed_at >= v_from and m.reviewed_at < v_until
                     and (p_figure = 'messages_reviewed' or m.sent_on is null) end
      )
      -- For customers, the latest message of each one stands for the customer.
      select case when p_figure = 'customers_messaged' then 'customer' else 'message' end,
             case when p_figure = 'customers_messaged' then h.customer_id else h.id end,
             h.application_id, h.reference_no, h.customer_name, h.category::text, o.full_name,
             coalesce(h.sent_on, (h.reviewed_at at time zone 'Asia/Kolkata')::date), null::numeric, count(*) over ()
      from hits h left join public.profiles o on o.org_id = h.org_id and o.id = h.reviewed_by
      where p_figure <> 'customers_messaged' or h.place = 1
      order by 8 desc, h.reviewed_at desc, h.id limit p_limit offset p_offset;

  else
    raise exception 'Unknown figure' using errcode = 'invalid_parameter_value';
  end if;
end $$;

revoke all on public.metric_messages from anon, authenticated;
grant select on public.metric_messages to authenticated, service_role;
revoke all on function public.analytics_records(
  text, date, date, uuid, public.application_status, text, text, boolean, int, int) from public, anon;
grant execute on function public.analytics_records(
  text, date, date, uuid, public.application_status, text, text, boolean, int, int) to authenticated;
