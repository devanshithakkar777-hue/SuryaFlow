-- One history of AI use. Document reading keeps extraction_runs; every other AI feature records
-- here, and ai_history shows both. No prompt, question, answer or personal data is stored.
-- Adds one table, one view and one function. Changes nothing that exists.

create type public.ai_outcome as enum ('used', 'edited', 'discarded');

create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  feature text not null check (feature ~ '^[a-z][a-z_]{2,39}$'),
  application_id uuid,
  requested_by uuid not null,
  provider text not null,
  model text not null,
  prompt_version text not null,
  status public.run_status not null check (status <> 'running'),
  -- A short code. Provider messages can quote the input, so they are not stored.
  error_code text check (error_code ~ '^[a-z][a-z_]{1,39}$'),
  duration_ms int not null check (duration_ms >= 0),
  input_tokens int check (input_tokens >= 0),
  output_tokens int check (output_tokens >= 0),
  cost_usd numeric(10, 6) check (cost_usd >= 0),
  created_at timestamptz not null default now(),
  -- What a person did with the result. Null until they decide.
  outcome public.ai_outcome,
  outcome_by uuid,
  outcome_at timestamptz,
  unique (org_id, id),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, requested_by) references public.profiles (org_id, id),
  foreign key (org_id, outcome_by) references public.profiles (org_id, id),
  check ((status = 'failed') = (error_code is not null)),
  check ((outcome is null) = (outcome_by is null) and (outcome is null) = (outcome_at is null)),
  check (outcome is null or status = 'succeeded')
);
create index ai_runs_recent_idx on public.ai_runs (org_id, created_at desc);
create index ai_runs_application_idx on public.ai_runs (org_id, application_id) where application_id is not null;

alter table public.ai_runs enable row level security;
revoke all on public.ai_runs from public, anon, authenticated, service_role;
-- Only the server records a run, so a person cannot invent one.
grant select on public.ai_runs to authenticated;
grant select, insert on public.ai_runs to service_role;
create policy office_reads on public.ai_runs for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

create function public.record_ai_outcome(p_run_id uuid, p_outcome public.ai_outcome) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.ai_runs set outcome = p_outcome, outcome_by = auth.uid(), outcome_at = now()
    where org_id = private.current_org() and id = p_run_id and status = 'succeeded' and outcome is null;
  if not found then
    raise exception 'No open AI result' using errcode = 'no_data_found';
  end if;
end $$;
revoke all on function public.record_ai_outcome(uuid, public.ai_outcome) from public, anon, authenticated;
grant execute on function public.record_ai_outcome(uuid, public.ai_outcome) to authenticated;

create view public.ai_history with (security_invoker = true) as
select h.*, a.reference_no, p.full_name as requester_name
from (
  select r.org_id, r.id, r.feature, r.application_id, null::uuid as document_id, r.requested_by, r.provider, r.model,
         r.prompt_version, r.status, r.error_code, r.duration_ms, r.input_tokens, r.output_tokens, r.cost_usd,
         r.created_at, r.outcome, null::bigint as values_reviewed, null::bigint as values_changed
  from public.ai_runs r
  union all
  select e.org_id, e.id, 'document_reading', d.application_id, e.document_id, e.requested_by, e.provider, e.model,
         e.prompt_version, e.status, e.error_code, e.duration_ms, e.input_tokens, e.output_tokens, e.cost_usd,
         e.started_at, null::public.ai_outcome, f.reviewed, f.changed
  from public.extraction_runs e
  join public.documents d on d.org_id = e.org_id and d.id = e.document_id
  cross join lateral (
    -- "Not on the document" counts as a change only when the AI had proposed a value.
    select count(*) filter (where x.review <> 'pending') as reviewed,
           count(*) filter (where x.review <> 'pending' and x.final_value is distinct from x.ai_value) as changed
    from public.extracted_fields x where x.org_id = e.org_id and x.run_id = e.id) f
  where e.provider <> 'manual'
) h
left join public.applications a on a.org_id = h.org_id and a.id = h.application_id
left join public.profiles p on p.org_id = h.org_id and p.id = h.requested_by;

revoke all on public.ai_history from public, anon, authenticated;
grant select on public.ai_history to authenticated, service_role;
