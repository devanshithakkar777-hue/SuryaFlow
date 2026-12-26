-- Links between records of one application must stay inside that application, not only inside
-- the same installer. Replaces the weaker foreign keys from the first migration.

alter table public.tasks add constraint tasks_application_id_key unique (org_id, application_id, id);
alter table public.documents add constraint documents_application_id_key unique (org_id, application_id, id);
alter table public.extraction_runs add constraint extraction_runs_document_key unique (org_id, document_id, id);

alter table public.documents
  drop constraint documents_org_id_task_id_fkey,
  drop constraint documents_org_id_supersedes_id_fkey,
  add constraint documents_task_fkey foreign key (org_id, application_id, task_id)
    references public.tasks (org_id, application_id, id),
  add constraint documents_supersedes_fkey foreign key (org_id, application_id, supersedes_id)
    references public.documents (org_id, application_id, id);

alter table public.stage_events
  drop constraint stage_events_org_id_evidence_document_id_fkey,
  add constraint stage_events_evidence_fkey foreign key (org_id, application_id, evidence_document_id)
    references public.documents (org_id, application_id, id);

alter table public.findings
  drop constraint findings_org_id_document_id_fkey,
  drop constraint findings_org_id_related_document_id_fkey,
  add constraint findings_document_fkey foreign key (org_id, application_id, document_id)
    references public.documents (org_id, application_id, id),
  add constraint findings_related_document_fkey foreign key (org_id, application_id, related_document_id)
    references public.documents (org_id, application_id, id);

-- An extracted field belongs to the document its run read.
alter table public.extracted_fields
  drop constraint extracted_fields_org_id_run_id_fkey,
  add constraint extracted_fields_run_fkey foreign key (org_id, document_id, run_id)
    references public.extraction_runs (org_id, document_id, id);

-- Stage history may only use stages of the scheme version the application is pinned to.
create function private.check_stage_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_version uuid;
begin
  select scheme_version_id into v_version from public.applications
    where org_id = new.org_id and id = new.application_id;
  if exists (select 1 from public.scheme_stages s
             where s.id in (new.to_stage_id, new.from_stage_id) and s.scheme_version_id <> v_version) then
    raise exception 'Stage belongs to another scheme version' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger check_stage before insert on public.stage_events
  for each row execute function private.check_stage_event();
