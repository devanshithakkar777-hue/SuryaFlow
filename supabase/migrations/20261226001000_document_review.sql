-- Document intelligence write paths. People's decisions run as the signed-in member, so the
-- audit log names them. Model results are saved by the server.

-- This adds functions and two unique indexes. No table or column changes.

-- details.signature holds the exact facts behind a rule finding, so checking again after a
-- correction neither duplicates it nor loses the decision a person already made on it.
create unique index findings_rule_signature_idx
  on public.findings (document_id, code, (details ->> 'signature')) where source = 'rule';

-- ---------------------------------------------------------------------------
-- Upload
-- ---------------------------------------------------------------------------

-- Records a file the server has already checked and stored. Office members can add any type;
-- a technician can add field documents to a task assigned to them.
create function public.register_document(
  p_id uuid, p_application_id uuid, p_document_type text, p_storage_path text, p_original_name text,
  p_mime_type text, p_size_bytes int, p_sha256 text, p_task_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_type public.document_types;
  v_previous uuid;
begin
  select * into v_type from public.document_types where code = p_document_type;
  if v_type.code is null then
    raise exception 'Unknown document type' using errcode = 'invalid_parameter_value';
  end if;

  if not private.is_office() then
    if not v_type.field_can_upload or not exists (
      select 1 from public.tasks t
      where t.org_id = v_org and t.id = p_task_id and t.application_id = p_application_id
        and t.assignee_id = auth.uid() and t.status in ('open', 'in_progress', 'blocked')
    ) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
  end if;

  perform 1 from public.applications where org_id = v_org and id = p_application_id for update;
  if not found then
    raise exception 'Application not found' using errcode = 'no_data_found';
  end if;
  if p_task_id is not null and not exists (
    select 1 from public.tasks t
    where t.org_id = v_org and t.id = p_task_id and t.application_id = p_application_id
  ) then
    raise exception 'Task not found' using errcode = 'no_data_found';
  end if;
  if p_storage_path not like v_org || '/' || p_application_id || '/%' then
    raise exception 'Unexpected storage path' using errcode = 'invalid_parameter_value';
  end if;

  -- There is one current document of each type the model reads. Photos can be many.
  if v_type.ai_extraction then
    select id into v_previous from public.documents
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded'
      order by uploaded_at desc limit 1;
    update public.documents set status = 'superseded'
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded';
  end if;

  insert into public.documents (id, org_id, application_id, task_id, document_type, storage_path,
                                original_name, mime_type, size_bytes, sha256, supersedes_id, uploaded_by)
  values (p_id, v_org, p_application_id, p_task_id, p_document_type, p_storage_path,
          p_original_name, p_mime_type, p_size_bytes, p_sha256, v_previous, auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- Extraction
-- ---------------------------------------------------------------------------

-- Opens a run, first closing one that a restarted server left behind.
create function public.start_extraction(
  p_org_id uuid, p_document_id uuid, p_requested_by uuid, p_provider text, p_model text,
  p_prompt_version text, p_contract_version text
) returns uuid
language plpgsql set search_path = '' as $$
declare v_run uuid;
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

  insert into public.extraction_runs (org_id, document_id, provider, model, prompt_version, contract_version, requested_by)
  values (p_org_id, p_document_id, p_provider, p_model, p_prompt_version, p_contract_version, p_requested_by)
  returning id into v_run;
  return v_run;
end $$;

-- Saves a successful run and all its fields together, or nothing.
create function public.complete_extraction(p_run_id uuid, p_result jsonb) returns void
language plpgsql set search_path = '' as $$
declare v_run public.extraction_runs;
begin
  update public.extraction_runs set
      status = 'succeeded', finished_at = now(),
      detected_type = nullif(p_result ->> 'detected_type', 'other'),
      type_confidence = (p_result ->> 'type_confidence')::public.confidence_level,
      raw_output = p_result -> 'raw_output',
      input_tokens = (p_result ->> 'input_tokens')::int,
      output_tokens = (p_result ->> 'output_tokens')::int,
      cost_usd = (p_result ->> 'cost_usd')::numeric,
      duration_ms = (p_result ->> 'duration_ms')::int
    where id = p_run_id and status = 'running'
    returning * into v_run;
  if v_run.id is null then
    raise exception 'Run is not active' using errcode = 'no_data_found';
  end if;

  insert into public.extracted_fields (org_id, run_id, document_id, field_key, ai_value, confidence, evidence, page)
  select v_run.org_id, v_run.id, v_run.document_id, f.field_key, f.ai_value, f.confidence, f.evidence, f.page
    from jsonb_to_recordset(p_result -> 'fields')
      as f(field_key text, ai_value text, confidence public.confidence_level, evidence text, page int);
end $$;

-- Makes the stored rule findings of one application match a fresh check. A finding whose
-- facts no longer hold is removed; the audit log keeps it and any decision made on it.
create function public.sync_rule_findings(p_org_id uuid, p_application_id uuid, p_findings jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.applications where org_id = p_org_id and id = p_application_id for update;

  delete from public.findings g
    where g.org_id = p_org_id and g.application_id = p_application_id and g.source = 'rule'
      and not exists (
        select 1 from jsonb_array_elements(p_findings) f
        where (f ->> 'document_id')::uuid = g.document_id and f ->> 'code' = g.code
          and f -> 'details' ->> 'signature' = g.details ->> 'signature');

  insert into public.findings (org_id, application_id, document_id, related_document_id, run_id, source,
                               code, severity, message, details)
  select p_org_id, p_application_id, f.document_id, f.related_document_id, f.run_id, 'rule',
         f.code, f.severity, f.message, f.details
    from jsonb_to_recordset(p_findings)
      as f(document_id uuid, related_document_id uuid, run_id uuid, code text,
           severity public.finding_severity, message text, details jsonb)
  on conflict (document_id, code, (details ->> 'signature')) where source = 'rule' do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Human review
-- ---------------------------------------------------------------------------

-- Lets a person type the values when the model is unavailable or cannot read the file.
create function public.start_manual_entry(p_document_id uuid, p_contract_version text, p_field_keys text[]) returns void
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

  insert into public.extraction_runs (org_id, document_id, status, provider, model, prompt_version, contract_version,
                                      detected_type, finished_at, duration_ms, requested_by)
  values (v_org, p_document_id, 'succeeded', 'manual', 'none', 'none', p_contract_version,
          v_type, now(), 0, auth.uid())
  returning id into v_run;
  insert into public.extracted_fields (org_id, run_id, document_id, field_key, confidence)
    select v_org, v_run, p_document_id, key, 'low' from unnest(p_field_keys) as key;
end $$;

create function public.review_field(p_field_id uuid, p_decision public.field_review, p_final_value text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_application uuid;
  v_ai_value text;
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  select d.application_id, f.ai_value into v_application, v_ai_value
    from public.extracted_fields f join public.documents d on d.org_id = f.org_id and d.id = f.document_id
    where f.org_id = v_org and f.id = p_field_id and d.status = 'pending_review'
    for update of d, f;
  if v_application is null then
    raise exception 'Field cannot be reviewed' using errcode = 'no_data_found';
  end if;
  if p_decision = 'pending'
     or (p_decision = 'accepted' and v_ai_value is null)
     or (p_decision = 'corrected' and coalesce(length(trim(p_final_value)), 0) = 0) then
    raise exception 'Invalid decision' using errcode = 'invalid_parameter_value';
  end if;

  update public.extracted_fields set
      review = p_decision,
      final_value = case p_decision when 'accepted' then v_ai_value when 'corrected' then trim(p_final_value) end,
      reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_field_id;
  return v_application;
end $$;

create function public.review_finding(p_finding_id uuid, p_decision public.finding_status, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_decision = 'open' or (p_decision = 'dismissed' and coalesce(length(trim(p_note)), 0) = 0) then
    raise exception 'Invalid decision' using errcode = 'invalid_parameter_value';
  end if;
  update public.findings g set
      status = p_decision, resolution_note = nullif(trim(p_note), ''), resolved_by = auth.uid(), resolved_at = now()
    from public.documents d
    where g.org_id = private.current_org() and g.id = p_finding_id
      and d.org_id = g.org_id and d.id = g.document_id and d.status in ('pending_review', 'verified');
  if not found then
    raise exception 'Finding cannot be reviewed' using errcode = 'no_data_found';
  end if;
end $$;

-- "Verified" means a person checked this document for our own file. It is not a statement
-- about eligibility or an official approval.
create function public.review_document(p_document_id uuid, p_decision public.document_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_document public.documents;
  v_run uuid;
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_decision not in ('verified', 'rejected')
     or (p_decision = 'rejected' and coalesce(length(trim(p_reason)), 0) = 0) then
    raise exception 'Invalid decision' using errcode = 'invalid_parameter_value';
  end if;
  select * into v_document from public.documents
    where org_id = v_org and id = p_document_id and status = 'pending_review' for update;
  if v_document.id is null then
    raise exception 'Document cannot be reviewed' using errcode = 'no_data_found';
  end if;

  if p_decision = 'verified' then
    if (select ai_extraction from public.document_types where code = v_document.document_type) then
      if exists (select 1 from public.extraction_runs where document_id = p_document_id and status = 'running') then
        raise exception 'The document is still being read' using errcode = 'check_violation', hint = 'running';
      end if;
      select id into v_run from public.extraction_runs
        where document_id = p_document_id and status = 'succeeded' order by started_at desc limit 1;
      if v_run is null
         or exists (select 1 from public.extracted_fields where run_id = v_run and review = 'pending') then
        raise exception 'Some fields are not reviewed' using errcode = 'check_violation', hint = 'fields';
      end if;
    end if;
    -- A confirmed blocker is a real problem: the document has to be replaced or corrected.
    if exists (select 1 from public.findings
               where org_id = v_org and document_id = p_document_id
                 and severity = 'blocker' and status <> 'dismissed') then
      raise exception 'A blocking problem is not resolved' using errcode = 'check_violation', hint = 'blocker';
    end if;
  end if;

  update public.documents set
      status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      rejection_reason = case when p_decision = 'rejected' then trim(p_reason) end
    where id = p_document_id;
  if p_decision = 'verified' then
    update public.applications set last_progress_at = now() where org_id = v_org and id = v_document.application_id;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Benchmark
-- ---------------------------------------------------------------------------

-- Order matters to the result, so the database numbers the trials.
create unique index benchmark_trials_order_idx
  on public.benchmark_trials (org_id, dataset_version, participant, sequence_no);

create function public.record_benchmark_trial(p_trial jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_office() then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  insert into public.benchmark_trials (org_id, dataset_version, case_code, method, participant, familiarity,
    sequence_no, started_at, finished_at, human_ms, ai_ms, cost_usd, model, prompt_version, submitted, recorded_by)
  values (private.current_org(), p_trial ->> 'dataset_version', p_trial ->> 'case_code',
    (p_trial ->> 'method')::public.benchmark_method, p_trial ->> 'participant', p_trial ->> 'familiarity',
    (p_trial ->> 'sequence_no')::int, (p_trial ->> 'started_at')::timestamptz, now(),
    (p_trial ->> 'human_ms')::int, (p_trial ->> 'ai_ms')::int, (p_trial ->> 'cost_usd')::numeric,
    p_trial ->> 'model', p_trial ->> 'prompt_version', p_trial -> 'submitted', auth.uid());
end $$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke all on function
  public.register_document(uuid, uuid, text, text, text, text, int, text, uuid),
  public.start_extraction(uuid, uuid, uuid, text, text, text, text),
  public.complete_extraction(uuid, jsonb),
  public.sync_rule_findings(uuid, uuid, jsonb),
  public.start_manual_entry(uuid, text, text[]),
  public.review_field(uuid, public.field_review, text),
  public.review_finding(uuid, public.finding_status, text),
  public.review_document(uuid, public.document_status, text),
  public.record_benchmark_trial(jsonb)
from public, anon, authenticated;

grant execute on function
  public.register_document(uuid, uuid, text, text, text, text, int, text, uuid),
  public.start_manual_entry(uuid, text, text[]),
  public.review_field(uuid, public.field_review, text),
  public.review_finding(uuid, public.finding_status, text),
  public.review_document(uuid, public.document_status, text),
  public.record_benchmark_trial(jsonb)
to authenticated;
grant execute on function
  public.start_extraction(uuid, uuid, uuid, text, text, text, text),
  public.complete_extraction(uuid, jsonb),
  public.sync_rule_findings(uuid, uuid, jsonb)
to service_role;
