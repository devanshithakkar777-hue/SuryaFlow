-- Loan dates and their limits, a history of every monitoring reason, and escalation to an owner.
-- Adds to the schema only. Starts from the view application_attention of 20261227003000.

-- ---------------------------------------------------------------------------
-- Loan dates
-- ---------------------------------------------------------------------------
-- What staff learned about the customer's bank loan. Add-only: a correction is a new entry, and the
-- latest entry of a kind counts. An entry without a date takes a wrong one back.

create table public.loan_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  kind text not null check (kind in ('applied', 'approved', 'rejected', 'first_payment')),
  occurred_on date,
  source public.stage_source not null check (source <> 'internal'),
  note text check (length(trim(note)) between 3 and 500),
  recorded_by uuid not null,
  recorded_at timestamptz not null default clock_timestamp(),
  check (occurred_on is not null or note is not null),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id)
);
create index loan_events_idx on public.loan_events (org_id, application_id, kind, recorded_at desc);

-- The limits of the scheme for loan cases, kept with the version of the rules they come from.
-- internal_days are the installer's own targets.
create table public.scheme_loan_limits (
  scheme_version_id uuid not null references public.scheme_versions (id),
  code text not null check (code in ('application', 'decision', 'installation')),
  label text not null,
  official_days int check (official_days > 0),
  internal_days int not null check (internal_days > 0),
  source_note text not null,
  rule_refs text[] not null default '{}',
  primary key (scheme_version_id, code)
);
insert into public.scheme_loan_limits (scheme_version_id, code, label, official_days, internal_days, source_note, rule_refs)
select v.id, l.* from public.scheme_versions v cross join (values
  ('application', 'Loan application', 7, 3,
   'MNRE memorandum of 21 December 2026, para 3(d): apply for the loan within 7 days of the portal application.', '{PMSG-025}'::text[]),
  -- The 15 days bind the bank, not the installer, so passing them is only our cue to ask.
  ('decision', 'Bank decision on the loan', null, 15,
   'MNRE memorandum of 21 December 2026, para 3(e): banks decide within 15 days. This binds the bank.', '{PMSG-025}'),
  ('installation', 'Installation details submitted', 30, 21,
   'MNRE memorandum of 21 December 2026, para 3(f): submit within 30 days of the first loan payment.', '{PMSG-025}')
) as l
where v.scheme_code = 'PMSG' and v.version = 1;

do $$
declare t text;
begin
  foreach t in array array['loan_events', 'scheme_loan_limits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated, service_role', t);
  end loop;
end $$;
grant insert on public.loan_events to service_role;
create policy office_reads on public.loan_events for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create policy members_read on public.scheme_loan_limits for select to authenticated
  using ((select private.current_org()) is not null);
create trigger append_only before update or delete on public.loan_events
  for each row execute function private.forbid_change();

-- The dates that count now, one row per loan application.
create view public.application_loans with (security_invoker = true) as
select a.org_id, a.id as application_id,
       max(e.occurred_on) filter (where e.kind = 'applied') as applied_on,
       max(e.occurred_on) filter (where e.kind = 'approved') as approved_on,
       max(e.occurred_on) filter (where e.kind = 'rejected') as rejected_on,
       max(e.occurred_on) filter (where e.kind = 'first_payment') as first_payment_on
from public.applications a
left join lateral (
  select distinct on (x.kind) x.kind, x.occurred_on from public.loan_events x
  where x.org_id = a.org_id and x.application_id = a.id
  order by x.kind, x.recorded_at desc, x.id
) e on true
where a.financing = 'loan'
group by a.org_id, a.id;

-- Each limit with the date it counts from. The loan steps before the installation end with it, and
-- nothing is due once it was submitted.
create view public.loan_steps with (security_invoker = true) as
select a.org_id, a.id as application_id, l.code, l.label, l.official_days, l.internal_days, l.source_note, l.rule_refs,
       case l.code when 'application' then portal.on_date when 'decision' then n.applied_on else n.first_payment_on end as starts_on,
       case l.code
         when 'application' then n.applied_on
         when 'decision' then coalesce(n.approved_on, n.rejected_on)
         else submitted.on_date end as done_on,
       -- A later step shows that the earlier ones happened, although nobody recorded their dates.
       submitted.position <= s.position or (l.code <> 'installation' and coalesce(installed.position <= s.position, false)) or case l.code
         when 'application' then coalesce(n.applied_on, n.approved_on, n.rejected_on, n.first_payment_on) is not null
         when 'decision' then coalesce(n.approved_on, n.rejected_on, n.first_payment_on) is not null
         else false end as is_done
from public.applications a
join public.application_loans n on n.org_id = a.org_id and n.application_id = a.id
join public.scheme_stages s on s.id = a.current_stage_id
join public.scheme_loan_limits l on l.scheme_version_id = a.scheme_version_id
cross join lateral (
  -- Only while the case is at or past that stage, so a stage taken back does not start a clock.
  select min(e.occurred_on) as on_date from public.scheme_stages p
  join public.stage_events e on e.to_stage_id = p.id and e.org_id = a.org_id and e.application_id = a.id
  where p.scheme_version_id = a.scheme_version_id and p.code = 'applied' and p.position <= s.position
) portal
cross join lateral (
  select p.position, (select min(e.occurred_on) from public.stage_events e
    where e.org_id = a.org_id and e.application_id = a.id and e.to_stage_id = p.id and p.position <= s.position) as on_date
  from public.scheme_stages p
  where p.scheme_version_id = a.scheme_version_id and p.code = 'installation_submitted'
) submitted
left join public.scheme_stages installed on installed.scheme_version_id = a.scheme_version_id and installed.code = 'installed';

revoke all on public.application_loans, public.loan_steps from anon, authenticated;
grant select on public.application_loans, public.loan_steps to authenticated, service_role;

create function public.record_loan_event(
  p_application_id uuid, p_kind text, p_occurred_on date, p_source public.stage_source, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
  v_loan public.application_loans;
  v_note text := nullif(trim(p_note), '');
begin
  -- A bank date starts or stops an official limit, so it follows the rule for official stages.
  if private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can record loan dates.' using errcode = 'insufficient_privilege';
  end if;
  select * into v_app from public.applications where org_id = v_org and id = p_application_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.financing <> 'loan' then raise exception 'This application is not paid for with a loan.'; end if;
  if v_app.status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before recording loan dates.';
  end if;
  if p_source = 'internal' then raise exception 'Say how you know this date.'; end if;
  select * into v_loan from public.application_loans where org_id = v_org and application_id = p_application_id;

  if p_occurred_on is null then
    if coalesce(length(v_note), 0) < 3 then raise exception 'Say why the date is taken back.'; end if;
    if (case p_kind when 'applied' then v_loan.applied_on when 'approved' then v_loan.approved_on
                    when 'rejected' then v_loan.rejected_on else v_loan.first_payment_on end) is null then
      raise exception 'There is no such date to take back.';
    end if;
  else
    if p_occurred_on > private.today_in_india() then raise exception 'The date cannot be in the future.'; end if;
    if p_occurred_on < v_loan.applied_on and p_kind <> 'applied' then
      raise exception 'That is before the loan was applied for.';
    end if;
    if p_kind = 'applied' and p_occurred_on > least(v_loan.approved_on, v_loan.rejected_on, v_loan.first_payment_on) then
      raise exception 'That is after a later step of the loan.';
    end if;
    if p_kind = 'approved' and p_occurred_on > v_loan.first_payment_on then
      raise exception 'That is after the first payment.';
    end if;
    if p_kind = 'first_payment' and p_occurred_on < v_loan.approved_on then
      raise exception 'That is before the bank approved the loan.';
    end if;
    if (p_kind = 'rejected' and coalesce(v_loan.approved_on, v_loan.first_payment_on) is not null)
       or (p_kind in ('approved', 'first_payment') and v_loan.rejected_on is not null) then
      raise exception 'The other decision of the bank is recorded. Take that date back first.';
    end if;
  end if;
  insert into public.loan_events (org_id, application_id, kind, occurred_on, source, note, recorded_by)
    values (v_org, p_application_id, p_kind, p_occurred_on, p_source, v_note, auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- Monitoring reasons
-- ---------------------------------------------------------------------------
-- Changed: loan limits, and appeared_at. The parts are not materialized, so a question about one
-- application reads only that application.

create or replace view public.application_attention with (security_invoker = true) as
with today as (
  select (now() at time zone 'Asia/Kolkata')::date as d
),
live as not materialized (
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
worked as not materialized (
  select * from live where status = 'open'
),
needed as not materialized (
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
problems as not materialized (
  select g.org_id, g.application_id, g.id as finding_id, g.document_id, g.message, g.created_at,
         d.status, d.document_type, t.label
  from public.findings g
  join public.documents d on d.org_id = g.org_id and d.id = g.document_id
  join public.document_types t on t.code = d.document_type
  where g.severity = 'blocker' and g.status <> 'dismissed' and d.status in ('pending_review', 'verified')
),
deadlines as not materialized (
  select l.org_id, l.id as application_id, l.status, l.owner_id, l.official_warning_days,
         st.id as stage_id, st.label, reached.on_date,
         -- Once the bank has paid, the loan's own dates below take over.
         case when not (st.official_due_non_loan_only and l.financing = 'loan' and exists (
                select 1 from public.application_loans n
                where n.org_id = l.org_id and n.application_id = l.id and n.first_payment_on is not null))
              then reached.on_date + st.internal_due_days end as internal_due,
         case when not (st.official_due_non_loan_only and l.financing = 'loan')
              then reached.on_date + st.official_due_days end as official_due,
         st.id::text as cause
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
  union all
  select l.org_id, l.id, l.status, l.owner_id, l.official_warning_days,
         null, step.label, step.starts_on, step.starts_on + step.internal_days, step.starts_on + step.official_days,
         'loan_' || step.code
  from live l join public.loan_steps step on step.org_id = l.org_id and step.application_id = l.id
  where not step.is_done and step.starts_on is not null
),
unfinished as not materialized (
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
         document_type || ':' || coalesce(arrival_id::text, 'start') as cause, document_type,
         ((arrived_at at time zone 'Asia/Kolkata')::date + document_grace_days)::timestamp at time zone 'Asia/Kolkata' as appears
    from needed, today
    where not has_verified and pending_id is null and rejected_id is null
      and today.d - (arrived_at at time zone 'Asia/Kolkata')::date >= document_grace_days
  union all
  select org_id, application_id, 'rejected_document', label, null, 'document', rejected_id, rejected_since,
         owner_id, rejection_reason, rejected_id::text, document_type, rejected_since
    from needed where not has_verified and pending_id is null and rejected_id is not null
  union all
  -- A document with a serious problem is reported once, as the problem.
  select n.org_id, n.application_id, 'unverified_document', n.label, null, 'document', n.pending_id, n.pending_since,
         n.owner_id, null, n.pending_id::text, n.document_type,
         case when n.reopen_reason is null
              then ((n.pending_since at time zone 'Asia/Kolkata')::date + n.document_grace_days)::timestamp at time zone 'Asia/Kolkata' end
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
         p.finding_id::text, p.document_type, p.created_at
    from problems p join worked w on w.org_id = p.org_id and w.id = p.application_id
  union all
  -- The case cannot advance until the comparison has run. It normally takes seconds, so a mark
  -- that is still there after ten minutes means the comparison failed.
  select w.org_id, w.id, 'documents_unchecked', 'Verified documents were not compared with the latest details', null,
         'application', w.id, w.documents_recheck_since, w.owner_id, null,
         extract(epoch from w.documents_recheck_since)::text, null,
         w.documents_recheck_since + interval '10 minutes'
    from worked w
    where w.documents_recheck_since < now() - interval '10 minutes' and exists (
      select 1 from public.documents d join public.document_types t on t.code = d.document_type
      where d.org_id = w.org_id and d.application_id = w.id and d.status = 'verified' and t.ai_extraction)
  union all
  select org_id, application_id, 'blocked_task', title || coalesce(': ' || progress_note, ''), due_on, 'task', id, updated_at,
         owner_id, progress_note, id || ':' || md5(coalesce(progress_note, '')), null, updated_at
    from unfinished where status = 'blocked'
  union all
  select t.org_id, t.application_id, 'overdue_task', t.title, t.due_on, 'task', t.id,
         t.due_on::timestamp at time zone 'Asia/Kolkata',
         case when t.has_active_assignee then t.assignee_id else t.owner_id end, null, t.id || ':' || t.due_on, null,
         (t.due_on + 1)::timestamp at time zone 'Asia/Kolkata'
    from unfinished t, today where t.due_on < today.d
  union all
  select org_id, application_id, 'unassigned_task', title, due_on, 'task', id, created_at,
         owner_id, assignee_name, id || ':' || coalesce(assignee_id::text, 'none'), null, null
    from unfinished where not has_active_assignee
  union all
  -- Raised ahead of time and for cases on hold too: our hold does not stop the scheme's clock.
  select d.org_id, d.application_id, 'official_deadline', d.label, d.official_due, 'application', d.application_id,
         d.on_date::timestamp at time zone 'Asia/Kolkata', d.owner_id, null, d.cause || ':' || d.official_due, null,
         (d.official_due - d.official_warning_days)::timestamp at time zone 'Asia/Kolkata'
    from deadlines d, today where d.official_due <= today.d + d.official_warning_days
  union all
  select d.org_id, d.application_id, 'internal_target', d.label, d.internal_due, 'application', d.application_id,
         d.on_date::timestamp at time zone 'Asia/Kolkata', d.owner_id, null, d.cause || ':' || d.internal_due, null,
         (d.internal_due + 1)::timestamp at time zone 'Asia/Kolkata'
    from deadlines d, today
    where d.status = 'open' and d.internal_due < today.d
      and (d.official_due is null or d.official_due > today.d + d.official_warning_days)
  union all
  select w.org_id, w.id, 'inactive',
         (today.d - (w.last_progress_at at time zone 'Asia/Kolkata')::date) || ' days without recorded progress',
         null, 'application', w.id, w.last_progress_at, w.owner_id, w.next_actor::text,
         extract(epoch from w.last_progress_at)::text, null,
         ((w.last_progress_at at time zone 'Asia/Kolkata')::date + case when w.next_actor in ('customer', 'discom', 'government')
               then w.external_wait_threshold_days else w.inactivity_threshold_days end)::timestamp at time zone 'Asia/Kolkata'
    from worked w, today
    where today.d - (w.last_progress_at at time zone 'Asia/Kolkata')::date >=
      case when w.next_actor in ('customer', 'discom', 'government')
           then w.external_wait_threshold_days else w.inactivity_threshold_days end
  union all
  -- Evidence added after the entry counts, because the entry itself can never be edited.
  select w.org_id, w.id, 'missing_evidence', w.current_label, null, 'stage_event', w.arrival_id, w.arrived_at,
         w.owner_id, null, w.arrival_id::text, null, w.arrived_at
    from worked w
    where w.current_is_official and w.arrival_id is not null and not exists (
      select 1 from public.documents d
      where d.org_id = w.org_id and d.application_id = w.id and d.status in ('pending_review', 'verified')
        and (d.id = w.evidence_document_id
             or (d.document_type in ('stage_evidence', 'discom_letter') and d.uploaded_at >= w.arrived_at)))
  union all
  select org_id, id, 'inactive_owner', owner_name, null, 'application', id, null, null, null, owner_id::text, null, null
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
       document_type,
       -- When the rule began to apply, under today's limits. Null when only the moment it is noticed is known.
       least(appears, now()) as appeared_at
from found;

-- ---------------------------------------------------------------------------
-- When each reason appeared and went away
-- ---------------------------------------------------------------------------

create table public.attention_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  condition_key text not null,
  kind text not null,
  detail text not null,
  appeared_at timestamptz not null,
  -- When SuryaFlow wrote it down. Later than appeared_at for what time alone brings about.
  noticed_at timestamptz not null default clock_timestamp(),
  cleared_at timestamptz,
  -- The status of the application at that moment: a closed case is no longer watched, which is not a solution.
  cleared_status public.application_status,
  check ((cleared_at is null) = (cleared_status is null)),
  foreign key (org_id, application_id) references public.applications (org_id, id)
);
create unique index attention_log_open_idx on public.attention_log (application_id, condition_key) where cleared_at is null;
create index attention_log_application_idx on public.attention_log (org_id, application_id, appeared_at desc);
create index attention_log_recent_idx on public.attention_log (org_id, appeared_at desc);

alter table public.attention_log enable row level security;
revoke all on public.attention_log from anon, authenticated, service_role;
grant select on public.attention_log to authenticated, service_role;
create policy office_reads on public.attention_log for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

-- Compares one application with its log. Running it again changes nothing.
create function private.sync_attention_log(p_org uuid, p_application uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Never waits: if someone else is writing this log now, the next comparison catches up.
  if not pg_try_advisory_xact_lock(hashtextextended('attention_log:' || p_application, 0)) then return; end if;
  with live as materialized (
    select distinct on (condition_key) condition_key, kind, detail, appeared_at from public.application_attention
    where org_id = p_org and application_id = p_application
  ), gone as (
    update public.attention_log l
      set cleared_at = clock_timestamp(), cleared_status = a.status
      from public.applications a
      where l.org_id = p_org and l.application_id = p_application and l.cleared_at is null
        and a.org_id = p_org and a.id = p_application
        and not exists (select 1 from live where live.condition_key = l.condition_key)
  )
  insert into public.attention_log (org_id, application_id, condition_key, kind, detail, appeared_at)
  select p_org, p_application, live.condition_key, live.kind, left(live.detail, 300),
         -- The same reason can come back, for example after a hold. It then starts after the last time.
         greatest(coalesce(live.appeared_at, now()), (
           select max(l.cleared_at) from public.attention_log l
           where l.application_id = p_application and l.condition_key = live.condition_key))
    from live
    where not exists (select 1 from public.attention_log l
      where l.application_id = p_application and l.condition_key = live.condition_key and l.cleared_at is null)
  on conflict do nothing;
end $$;

-- Before the first change in a transaction: writes down what time alone brought about, so a reason
-- that is solved before anybody opened the page still has its place in the history.
create function private.note_attention_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(case when tg_op = 'INSERT' then new else old end);
  v_application uuid := coalesce(v_row ->> 'application_id', v_row ->> 'id')::uuid;
begin
  if coalesce(current_setting('suryaflow.attention_noted', true), '') <> v_application::text then
    perform private.sync_attention_log((v_row ->> 'org_id')::uuid, v_application);
    perform set_config('suryaflow.attention_noted', v_application::text, true);
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create function private.note_attention_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  perform private.sync_attention_log((v_row ->> 'org_id')::uuid, coalesce(v_row ->> 'application_id', v_row ->> 'id')::uuid);
  return null;
end $$;

-- After: deferred to the end of the transaction, so only its final state counts.
do $$
declare t text;
begin
  foreach t in array array['documents', 'findings', 'tasks', 'stage_events', 'loan_events'] loop
    execute format('create trigger note_attention before insert or update or delete on public.%I
      for each row execute function private.note_attention_before()', t);
    execute format('create constraint trigger note_attention_after after insert or update or delete on public.%I
      deferrable initially deferred for each row execute function private.note_attention_after()', t);
  end loop;
end $$;
create trigger note_attention before update on public.applications
  for each row execute function private.note_attention_before();
create constraint trigger note_attention_after after insert or update on public.applications
  deferrable initially deferred for each row execute function private.note_attention_after();

-- Catches up with the calendar, the company's limits and people who left. Called when a page shows the log.
create function public.refresh_attention_log() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application uuid;
begin
  for v_application in
    select distinct coalesce(f.application_id, l.application_id)
    from (select application_id, condition_key from public.application_attention where org_id = v_org) f
    full join (select application_id, condition_key from public.attention_log where org_id = v_org and cleared_at is null) l
      using (application_id, condition_key)
    where f.condition_key is null or l.condition_key is null
  loop
    perform private.sync_attention_log(v_org, v_application);
  end loop;
end $$;

create view public.attention_history with (security_invoker = true) as
select l.org_id, l.id, l.application_id, l.kind, l.detail, l.appeared_at, l.noticed_at, l.cleared_at, l.cleared_status,
       a.reference_no, c.full_name as customer_name
from public.attention_log l
join public.applications a on a.org_id = l.org_id and a.id = l.application_id
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id;
revoke all on public.attention_history from anon, authenticated;
grant select on public.attention_history to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Escalation to an owner
-- ---------------------------------------------------------------------------
-- A person decides to escalate. It adds a task for the owner, who is told in the app like for any
-- other task. The application keeps its status, stage and responsible person.

create table public.escalations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  escalated_to uuid not null,
  reason text not null check (length(trim(reason)) between 3 and 500),
  task_id uuid not null,
  escalated_by uuid not null,
  escalated_at timestamptz not null default clock_timestamp(),
  foreign key (org_id, application_id, task_id) references public.tasks (org_id, application_id, id),
  foreign key (org_id, escalated_to) references public.profiles (org_id, id),
  foreign key (org_id, escalated_by) references public.profiles (org_id, id)
);
create index escalations_idx on public.escalations (org_id, application_id, escalated_at desc);
alter table public.escalations enable row level security;
revoke all on public.escalations from anon, authenticated, service_role;
grant select on public.escalations to authenticated, service_role;
create policy office_reads on public.escalations for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create trigger append_only before update or delete on public.escalations
  for each row execute function private.forbid_change();
create trigger audit after insert on public.escalations
  for each row execute function private.write_audit();
create trigger audit after insert on public.loan_events
  for each row execute function private.write_audit();

create function public.escalate_application(p_application_id uuid, p_to uuid, p_reason text, p_due_on date default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_status public.application_status;
  v_reason text := trim(coalesce(p_reason, ''));
  v_task uuid;
begin
  if length(v_reason) not between 3 and 500 then raise exception 'Give a reason of 3 to 500 characters.'; end if;
  if p_due_on < private.today_in_india() then raise exception 'The date cannot be in the past.'; end if;
  select status into v_status from public.applications where org_id = v_org and id = p_application_id for update;
  if v_status is null then raise exception 'That application was not found.'; end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before escalating it.';
  end if;
  if p_to = auth.uid() then raise exception 'You are the owner. Choose another owner, or act on it yourself.'; end if;
  if not exists (select 1 from public.profiles where org_id = v_org and id = p_to and role = 'owner' and is_active) then
    raise exception 'Choose an owner who has access.';
  end if;
  if exists (select 1 from public.escalations e join public.tasks t on t.org_id = e.org_id and t.id = e.task_id
             where e.org_id = v_org and e.application_id = p_application_id and t.status in ('open', 'in_progress', 'blocked')) then
    raise exception 'This application is already escalated. Add to the open task instead.';
  end if;
  insert into public.tasks (org_id, application_id, title, instructions, assignee_id, due_on, priority, category, created_by)
    values (v_org, p_application_id, 'Escalated: ' || case when length(v_reason) > 140 then left(v_reason, 139) || '…' else v_reason end,
            v_reason, p_to, p_due_on, 'high', 'follow_up', auth.uid())
    returning id into v_task;
  insert into public.escalations (org_id, application_id, escalated_to, reason, task_id, escalated_by)
    values (v_org, p_application_id, p_to, v_reason, v_task, auth.uid());
  return v_task;
end $$;

revoke all on function public.record_loan_event(uuid, text, date, public.stage_source, text),
  public.refresh_attention_log(), public.escalate_application(uuid, uuid, text, date) from public, anon;
grant execute on function public.record_loan_event(uuid, text, date, public.stage_source, text),
  public.refresh_attention_log(), public.escalate_application(uuid, uuid, text, date) to authenticated;
revoke all on function private.sync_attention_log(uuid, uuid), private.note_attention_before(),
  private.note_attention_after() from public, anon, authenticated;

-- Existing applications: one first comparison now, so that no page has to do it for everybody at once.
do $$
declare v record;
begin
  for v in select org_id, id from public.applications where status in ('open', 'on_hold') loop
    perform private.sync_attention_log(v.org_id, v.id);
  end loop;
end $$;
