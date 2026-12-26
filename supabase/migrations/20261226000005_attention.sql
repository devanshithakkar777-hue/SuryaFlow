-- Read models for the overview, queues and application timeline.
-- security_invoker: the caller's own row-level security applies to every table underneath.

-- One row per reason an open application needs attention. Deterministic: each row can be
-- explained by the rows it came from. It says WHICH case and WHAT condition, not why.
create view public.application_attention with (security_invoker = true) as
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

-- What people did on an application, newest first when ordered by "at".
create view public.application_activity with (security_invoker = true) as
select e.org_id, e.application_id, e.recorded_at as at, e.recorded_by as actor_id,
       'stage_recorded'::text as kind, s.label as detail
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
  from public.tasks k where k.status = 'done';

revoke all on public.application_attention, public.application_activity from anon, authenticated;
grant select on public.application_attention, public.application_activity to authenticated, service_role;
