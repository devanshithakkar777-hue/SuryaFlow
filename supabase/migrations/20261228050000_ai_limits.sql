-- Daily limits for AI use, kept in the database so that a restart or a second server cannot clear them,
-- and no second AI reading of a document that was read a moment ago.
-- Adds two tables, one view and one function, and replaces start_extraction. No record changes.

-- How much AI each company may use. A change here applies at once.
create table public.ai_limits (
  kind text primary key check (kind ~ '^[a-z][a-z_]{2,39}$'),
  label text not null,
  -- For the whole company, per day in India.
  per_day int not null check (per_day > 0),
  -- For one person, to stop a stuck page from using up the day.
  per_five_minutes int not null check (per_five_minutes > 0)
);
insert into public.ai_limits (kind, label, per_day, per_five_minutes) values
  ('document_reading', 'Document readings', 200, 30),
  ('document_type', 'Document type suggestions', 200, 30),
  ('question', 'Questions to Ask SuryaFlow', 300, 20),
  ('case_summary', 'Application summaries', 300, 20);

-- One row per use, counted when it starts. No text and no customer.
create table public.ai_uses (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  kind text not null references public.ai_limits (kind),
  member_id uuid not null,
  used_at timestamptz not null default now(),
  foreign key (org_id, member_id) references public.profiles (org_id, id)
);
create index ai_uses_count_idx on public.ai_uses (org_id, kind, used_at desc);

alter table public.ai_limits enable row level security;
alter table public.ai_uses enable row level security;
revoke all on public.ai_limits, public.ai_uses from public, anon, authenticated, service_role;
grant select on public.ai_limits, public.ai_uses to authenticated, service_role;
create policy members_read on public.ai_limits for select to authenticated
  using ((select private.current_org()) is not null);
create policy office_reads on public.ai_uses for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

create function private.india_day_start() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
$$;
revoke all on function private.india_day_start() from public;
grant execute on function private.india_day_start() to authenticated, service_role;

-- What a company used today. A kind that was not used today has no row.
create view public.ai_use_today with (security_invoker = true) as
select u.org_id, u.kind, l.label, count(*)::int as used, l.per_day
from public.ai_uses u join public.ai_limits l on l.kind = u.kind
where u.used_at >= private.india_day_start()
group by u.org_id, u.kind, l.label, l.per_day;
revoke all on public.ai_use_today from public, anon, authenticated;
grant select on public.ai_use_today to authenticated, service_role;

-- Counts one use, or says why not: 'daily_limit' for the company, 'too_fast' for the person.
-- Only the server calls it, with the signed-in member.
create function public.claim_ai_use(p_member_id uuid, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_limit public.ai_limits;
begin
  select org_id into v_org from public.profiles where id = p_member_id;
  select * into v_limit from public.ai_limits where kind = p_kind;
  if v_org is null or v_limit.kind is null then
    raise exception 'Unknown member or kind of AI use' using errcode = 'invalid_parameter_value';
  end if;
  -- One at a time per company and kind, so two requests cannot both take the last use.
  perform pg_advisory_xact_lock(hashtextextended(v_org::text || p_kind, 0));

  if (select count(*) from public.ai_uses
      where org_id = v_org and kind = p_kind and used_at >= private.india_day_start()) >= v_limit.per_day then
    return 'daily_limit';
  end if;
  if (select count(*) from public.ai_uses
      where org_id = v_org and kind = p_kind and member_id = p_member_id
        and used_at > now() - interval '5 minutes') >= v_limit.per_five_minutes then
    return 'too_fast';
  end if;
  insert into public.ai_uses (org_id, kind, member_id) values (v_org, p_kind, p_member_id);
  return null;
end $$;
revoke all on function public.claim_ai_use(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_ai_use(uuid, text) to service_role;

-- As before, with two refusals: a document read in the last seconds, and a used-up limit.
create or replace function public.start_extraction(
  p_org_id uuid, p_document_id uuid, p_requested_by uuid, p_provider text, p_model text,
  p_prompt_version text, p_contract_version text
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_run uuid;
  v_refusal text;
begin
  perform 1 from public.documents d join public.document_types t on t.code = d.document_type
    where d.org_id = p_org_id and d.id = p_document_id and d.status = 'pending_review' and t.ai_extraction
    for update of d;
  if not found then
    raise exception 'Document cannot be read' using errcode = 'no_data_found';
  end if;

  update public.extraction_runs
    set status = 'failed', error_code = 'internal', finished_at = now()
    where document_id = p_document_id and status = 'running' and started_at < now() - interval '2 minutes';

  -- Someone pressed the button as the automatic reading ended. A failed reading can be repeated at once.
  if exists (select 1 from public.extraction_runs
             where document_id = p_document_id and status = 'succeeded' and provider <> 'manual'
               and finished_at > now() - interval '10 seconds') then
    raise exception 'Read a moment ago' using errcode = 'check_violation', hint = 'just_read';
  end if;

  insert into public.extraction_runs (org_id, document_id, provider, model, prompt_version, contract_version, requested_by)
  values (p_org_id, p_document_id, p_provider, p_model, p_prompt_version, p_contract_version, p_requested_by)
  returning id into v_run;

  -- Last, so a reading that could not start is not counted.
  v_refusal := public.claim_ai_use(p_requested_by, 'document_reading');
  if v_refusal is not null then
    raise exception 'AI limit reached' using errcode = 'check_violation', hint = v_refusal;
  end if;
  return v_run;
end $$;
