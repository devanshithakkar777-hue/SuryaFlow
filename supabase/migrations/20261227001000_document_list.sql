-- One row per document for the office list, and a fix for readings that a restarted server
-- left open. Adds a view and replaces one function. No table, column or record changes.

-- Processing (what the software did) and review (what a person decided) stay separate.
-- A reading older than two minutes has been abandoned: start_extraction closes it at that age.
create view public.document_list with (security_invoker = true) as
select d.org_id, d.id, d.application_id, a.reference_no, a.customer_id, c.full_name as customer_name,
       d.document_type, t.label as document_label, d.original_name, d.uploaded_at, d.status as review,
       case
         when not t.ai_extraction then 'not_needed'
         when latest.status = 'running' and latest.started_at >= now() - interval '2 minutes' then 'processing'
         when done.id is not null then 'extracted'
         when latest.id is not null then 'failed'
         else 'uploaded'
       end as processing,
       coalesce(done.provider = 'manual', false) as typed_by_hand,
       (select count(*) from public.extracted_fields f
         where f.org_id = d.org_id and f.run_id = done.id and f.review = 'pending') as unreviewed_values,
       problems.serious, problems.other as other_problems,
       case
         when d.status in ('rejected', 'superseded') then 0
         when problems.serious > 0 then 2
         when d.status = 'pending_review' and (problems.other > 0
              or (t.ai_extraction and done.id is null and latest.id is not null
                  and not (latest.status = 'running' and latest.started_at >= now() - interval '2 minutes'))) then 1
         else 0
       end as attention,
       d.reviewed_by, r.full_name as reviewer_name, d.reviewed_at, a.owner_id, o.full_name as owner_name,
       lower(concat_ws(' ', 'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'),
         c.full_name, a.consumer_number, t.label, d.original_name)) as search_text
from public.documents d
join public.document_types t on t.code = d.document_type
join public.applications a on a.org_id = d.org_id and a.id = d.application_id
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.profiles o on o.org_id = a.org_id and o.id = a.owner_id
left join public.profiles r on r.org_id = d.org_id and r.id = d.reviewed_by
left join lateral (
  select x.id, x.status, x.started_at from public.extraction_runs x
  where x.org_id = d.org_id and x.document_id = d.id order by x.started_at desc limit 1) latest on true
left join lateral (
  select x.id, x.provider from public.extraction_runs x
  where x.org_id = d.org_id and x.document_id = d.id and x.status = 'succeeded'
  order by x.started_at desc limit 1) done on true
cross join lateral (
  select count(*) filter (where g.severity = 'blocker') as serious,
         count(*) filter (where g.severity = 'warning') as other
  from public.findings g
  where g.org_id = d.org_id and g.document_id = d.id and g.status <> 'dismissed') problems;

revoke all on public.document_list from public, anon, authenticated;
grant select on public.document_list to authenticated, service_role;

-- As before, but closes an abandoned reading first. An open one would block verification for good.
-- A reading that is still going keeps its turn.
create or replace function public.start_manual_entry(p_document_id uuid, p_contract_version text, p_field_keys text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_type text;
  v_run uuid;
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  select d.document_type into v_type
    from public.documents d join public.document_types t on t.code = d.document_type
    where d.org_id = v_org and d.id = p_document_id and d.status = 'pending_review' and t.ai_extraction
    for update of d;
  if v_type is null then
    raise exception 'Document cannot be reviewed' using errcode = 'no_data_found';
  end if;

  update public.extraction_runs
    set status = 'failed', error_code = 'internal', finished_at = now()
    where org_id = v_org and document_id = p_document_id and status = 'running'
      and started_at < now() - interval '2 minutes';
  if exists (select 1 from public.extraction_runs
             where org_id = v_org and document_id = p_document_id and status = 'running') then
    raise exception 'The document is still being read' using errcode = 'check_violation', hint = 'running';
  end if;

  insert into public.extraction_runs (org_id, document_id, status, provider, model, prompt_version, contract_version,
                                      detected_type, finished_at, duration_ms, requested_by)
  values (v_org, p_document_id, 'succeeded', 'manual', 'none', 'none', p_contract_version,
          v_type, now(), 0, auth.uid())
  returning id into v_run;
  insert into public.extracted_fields (org_id, run_id, document_id, field_key, confidence)
    select v_org, v_run, p_document_id, key, 'low' from unnest(p_field_keys) as key;
end $$;
