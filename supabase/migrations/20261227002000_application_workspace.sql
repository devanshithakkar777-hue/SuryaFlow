-- Phase 5: application list and case workspace. Only adds objects; nothing existing changes.

-- ---------------------------------------------------------------------------
-- Internal notes. Append-only: a correction is a new note.
-- ---------------------------------------------------------------------------

create table public.application_notes (
  id uuid primary key,
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  body text not null check (length(trim(body)) between 2 and 2000),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id)
);
create index application_notes_application_idx on public.application_notes (org_id, application_id, created_at desc);

alter table public.application_notes enable row level security;
create policy office_reads on public.application_notes for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
revoke all on public.application_notes from anon, authenticated;
grant select on public.application_notes to authenticated, service_role;
create trigger append_only before update or delete on public.application_notes
  for each row execute function private.forbid_change();

-- The page chooses the id, so sending the same form twice saves one note. Closed applications
-- still take notes, because questions arrive after a case ends.
create function public.add_application_note(p_id uuid, p_application_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.require_office();
begin
  if length(trim(coalesce(p_body, ''))) not between 2 and 2000 then
    raise exception 'Write a note of 2 to 2000 characters.';
  end if;
  if not exists (select 1 from public.applications where org_id = v_org and id = p_application_id) then
    raise exception 'That application was not found.';
  end if;
  insert into public.application_notes (id, org_id, application_id, body, created_by)
    values (p_id, v_org, p_application_id, trim(p_body), auth.uid())
    on conflict (id) do nothing;
end $$;
revoke all on function public.add_application_note(uuid, uuid, text) from public, anon;
grant execute on function public.add_application_note(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Status history, from the audit log
-- ---------------------------------------------------------------------------

create view public.application_status_history with (security_invoker = true) as
select l.org_id, l.application_id, l.id, l.at, l.actor_id,
       l.before ->> 'status' as from_status,
       l.after ->> 'status' as to_status,
       -- The log keeps only what changed, so a repeated reason stands on an earlier entry.
       (select r.after ->> 'status_reason' from public.audit_log r
         where r.entity = 'applications' and r.entity_id = l.entity_id and r.org_id = l.org_id
           and r.application_id = l.application_id and r.id <= l.id and r.after ? 'status_reason'
         order by r.id desc limit 1) as reason,
       (select (r.after ->> 'status_evidence_id')::uuid from public.audit_log r
         where r.entity = 'applications' and r.entity_id = l.entity_id and r.org_id = l.org_id
           and r.application_id = l.application_id and r.id <= l.id and r.after ? 'status_evidence_id'
         order by r.id desc limit 1) as evidence_document_id
from public.audit_log l
where l.entity = 'applications' and l.action = 'update' and l.after ? 'status';

-- ---------------------------------------------------------------------------
-- The application list, with document readiness, open work and the most urgent reason
-- ---------------------------------------------------------------------------

create view public.application_worklist with (security_invoker = true) as
select l.org_id, l.id, l.reference_no, l.status, l.customer_name, l.site_city, l.utility_code,
       l.stage_code, l.stage_label, l.owner_id, l.owner_name, l.search_text, l.needs_attention,
       a.portal_application_no,
       docs.needed as documents_needed,
       docs.ready as documents_ready,
       docs.ready = docs.needed as documents_complete,
       work.unfinished as unfinished_tasks,
       work.blocked as blocked_tasks,
       work.overdue as overdue_tasks,
       (select max(x.at) from public.application_activity x
         where x.org_id = l.org_id and x.application_id = l.id) as last_activity_at,
       q.priority,
       q.reasons -> 0 as top_reason
from public.application_list l
join public.applications a on a.org_id = l.org_id and a.id = l.id
join public.scheme_stages s on s.id = a.current_stage_id
left join public.attention_queue q on q.org_id = l.org_id and q.application_id = l.id
-- What must be verified by the next required stage. The same rule as the stage check.
cross join lateral (
  select count(*)::int as needed,
         (count(*) filter (where exists (
           select 1 from public.documents d
           where d.org_id = a.org_id and d.application_id = a.id
             and d.document_type = r.document_type and d.status = 'verified'
             and not exists (select 1 from public.findings f
                              where f.org_id = d.org_id and f.document_id = d.id
                                and f.severity = 'blocker' and f.status <> 'dismissed'))))::int as ready
  from public.scheme_document_requirements r
  join public.scheme_stages rs on rs.scheme_version_id = r.scheme_version_id and rs.code = r.required_for_stage
  where r.scheme_version_id = a.scheme_version_id
    and rs.position <= coalesce((select min(n.position) from public.scheme_stages n
                                  where n.scheme_version_id = a.scheme_version_id
                                    and n.position > s.position and not n.is_skippable), s.position)
) docs
cross join lateral (
  select count(*)::int as unfinished,
         (count(*) filter (where t.status = 'blocked'))::int as blocked,
         (count(*) filter (where t.due_on < (now() at time zone 'Asia/Kolkata')::date))::int as overdue
  from public.tasks t
  where t.org_id = a.org_id and t.application_id = a.id and t.status in ('open', 'in_progress', 'blocked')
) work;

revoke all on public.application_status_history, public.application_worklist from anon, authenticated;
grant select on public.application_status_history, public.application_worklist to authenticated, service_role;
