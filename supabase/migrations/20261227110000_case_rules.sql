-- Rules for replacing a verified document, and for closing and reopening an application.

alter table public.documents add column replace_reason text;
comment on column public.documents.replace_reason is 'Why this copy replaced a verified one.';

-- Changed: replacing a verified copy needs an owner or coordinator and a reason.
drop function public.register_document(uuid, uuid, text, text, text, text, int, text, uuid);
create function public.register_document(
  p_id uuid, p_application_id uuid, p_document_type text, p_storage_path text, p_original_name text,
  p_mime_type text, p_size_bytes int, p_sha256 text, p_task_id uuid default null,
  p_replace_reason text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_type public.document_types;
  v_previous uuid;
  v_previous_status public.document_status;
  v_reason text := nullif(trim(p_replace_reason), '');
  v_status public.application_status;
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

  select status into v_status from public.applications
    where org_id = v_org and id = p_application_id for update;
  if v_status is null then
    raise exception 'Application not found' using errcode = 'no_data_found';
  end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before adding documents.';
  end if;
  if p_task_id is not null and not exists (
    select 1 from public.tasks t
    where t.org_id = v_org and t.id = p_task_id and t.application_id = p_application_id
  ) then
    raise exception 'Task not found' using errcode = 'no_data_found';
  end if;
  -- Exactly the path the server builds. A looser match would let ".." point at another installer's file.
  if p_storage_path !~ ('^' || v_org || '/' || p_application_id || '/' || p_id || '\.[a-z]{3,4}$') then
    raise exception 'Unexpected storage path' using errcode = 'invalid_parameter_value';
  end if;

  -- There is one current document of each type the model reads. Photos can be many.
  if not v_type.ai_extraction then
    v_reason := null;
  else
    select id, status into v_previous, v_previous_status from public.documents
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded'
      order by uploaded_at desc limit 1;
    -- Replacing a verified copy undoes a verification, so it follows the rule for reopening one.
    if v_previous_status = 'verified' then
      if private.current_staff_role() not in ('owner', 'coordinator') then
        raise exception 'The current copy is verified. Only an owner or application coordinator can replace it.';
      end if;
      if length(coalesce(v_reason, '')) not between 3 and 500 then
        raise exception 'The current copy is verified. Give a reason of 3 to 500 characters for replacing it.';
      end if;
    else
      v_reason := null;
    end if;
    update public.documents set status = 'superseded'
      where org_id = v_org and application_id = p_application_id
        and document_type = p_document_type and status <> 'superseded';
  end if;

  insert into public.documents (id, org_id, application_id, task_id, document_type, storage_path,
                                original_name, mime_type, size_bytes, sha256, supersedes_id, uploaded_by,
                                replace_reason)
  values (p_id, v_org, p_application_id, p_task_id, p_document_type, p_storage_path,
          p_original_name, p_mime_type, p_size_bytes, p_sha256, v_previous, auth.uid(),
          v_reason);
end $$;
revoke all on function public.register_document(uuid, uuid, text, text, text, text, int, text, uuid, text) from public, anon;
grant execute on function public.register_document(uuid, uuid, text, text, text, text, int, text, uuid, text) to authenticated;

-- Changed: a closed application can only be reopened, and a form opened before someone else's
-- change is refused. The rest is unchanged.
drop function public.set_application_status(uuid, public.application_status, text, uuid);
create function public.set_application_status(
  p_id uuid, p_status public.application_status, p_reason text, p_evidence_document_id uuid default null,
  p_expected_status public.application_status default null
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_app public.applications;
  v_position int;
  v_cancelled int := 0;
begin
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Give a reason for the change.';
  end if;
  select * into v_app from public.applications where org_id = v_org and id = p_id for update;
  if v_app.id is null then raise exception 'That application was not found.'; end if;
  if v_app.status = p_status then raise exception 'The application already has that status.'; end if;
  if p_expected_status is not null and v_app.status <> p_expected_status then
    raise exception 'Someone else changed the status of this application. Reload the page and check it.';
  end if;
  if v_app.status not in ('open', 'on_hold') and p_status <> 'open' then
    raise exception 'This application is closed. Reopen it before giving it another status.';
  end if;

  -- The authority's decision is an official fact, so it follows the rules for official stages.
  if 'closed_by_authority' in (v_app.status, p_status)
     and private.current_staff_role() not in ('owner', 'coordinator') then
    raise exception 'Only an owner or application coordinator can record or reverse a closure by the authority.';
  end if;
  if p_status = 'closed_by_authority' then
    if p_evidence_document_id is null then
      raise exception 'Closure by the authority needs evidence. Upload the portal screenshot, receipt or DISCOM letter first.';
    end if;
    if not exists (select 1 from public.documents
                   where org_id = v_org and application_id = v_app.id and id = p_evidence_document_id
                     and status in ('pending_review', 'verified')
                     and document_type in ('stage_evidence', 'discom_letter')) then
      raise exception 'That evidence is not a current portal screenshot, receipt or DISCOM letter of this application.';
    end if;
  elsif p_evidence_document_id is not null then
    raise exception 'Evidence is only recorded for a closure by the authority.';
  end if;

  if p_status = 'completed' then
    select position into v_position from public.scheme_stages where id = v_app.current_stage_id;
    if exists (select 1 from public.scheme_stages later
               where later.scheme_version_id = v_app.scheme_version_id
                 and later.position > v_position and not later.is_skippable) then
      raise exception 'Record the remaining stages before marking this application completed.';
    end if;
    perform private.require_matching_documents(v_app, v_position);
  end if;

  update public.applications
    set status = p_status, status_reason = trim(p_reason), status_evidence_id = p_evidence_document_id
    where id = p_id;

  if p_status not in ('open', 'on_hold') then
    update public.tasks
      set status = 'cancelled', progress_note = private.closure_note(p_status)
      where org_id = v_org and application_id = p_id and status in ('open', 'in_progress', 'blocked');
    get diagnostics v_cancelled = row_count;
  end if;
  return v_cancelled;
end $$;
revoke all on function public.set_application_status(uuid, public.application_status, text, uuid, public.application_status) from public, anon;
grant execute on function public.set_application_status(uuid, public.application_status, text, uuid, public.application_status) to authenticated;
