-- An owner can remove a stored file, with a reason. The record, its values and its history stay.
-- Adds four columns, two functions and one trigger, and extends the document list. No record changes.

alter table public.documents
  add column file_removal_reason text,
  add column file_removal_by uuid,
  add column file_removal_at timestamptz,
  -- Set once the storage has confirmed. Until then the owner can finish the removal.
  add column file_deleted_at timestamptz,
  add constraint documents_file_removal_by_fkey foreign key (org_id, file_removal_by) references public.profiles (org_id, id),
  add constraint documents_file_removal_check check (
    (file_removal_at is null) = (file_removal_by is null)
    and (file_removal_at is null) = (file_removal_reason is null)
    and (file_deleted_at is null or file_removal_at is not null));

-- A file that was removed by mistake can be uploaded again.
drop index public.documents_same_file_idx;
create unique index documents_same_file_idx on public.documents (org_id, application_id, sha256)
  where status <> 'superseded' and file_removal_at is null;

-- Step 1 of 2: records the decision. The server then deletes the file and confirms it.
-- Repeating it finishes a removal that was interrupted; the first reason stays.
create function public.remove_document_file(p_document_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application uuid;
  v_live boolean;
  v_document public.documents;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if private.current_staff_role() <> 'owner' then
    raise exception 'Only an owner can remove a stored file.';
  end if;
  -- The application first, as every other function does.
  select application_id into v_application from public.documents where org_id = v_org and id = p_document_id;
  select status in ('open', 'on_hold') into v_live from public.applications
    where org_id = v_org and id = v_application for update;
  select * into v_document from public.documents where org_id = v_org and id = p_document_id for update;
  if v_document.id is null then raise exception 'That document was not found.'; end if;
  if v_document.file_deleted_at is not null then raise exception 'This file was already removed.'; end if;
  if v_document.file_removal_at is not null then return; end if;
  if length(v_reason) not between 3 and 500 then
    raise exception 'Give a reason of 3 to 500 characters.';
  end if;
  if v_live and v_document.status = 'verified' then
    raise exception 'This document is verified and its application is open, so its file must stay.';
  end if;
  if v_live and exists (select 1 from public.stage_events
                        where org_id = v_org and evidence_document_id = p_document_id) then
    raise exception 'This file is the evidence for a recorded stage, and the application is open, so it must stay.';
  end if;
  if exists (select 1 from public.extraction_runs
             where org_id = v_org and document_id = p_document_id and status = 'running'
               and started_at >= now() - interval '2 minutes') then
    raise exception 'The document is still being read. Try again in a moment.';
  end if;

  update public.documents set
      file_removal_reason = v_reason, file_removal_by = auth.uid(), file_removal_at = now(),
      -- Without its file, a document that nobody has decided on can no longer be reviewed.
      status = case when status = 'pending_review' then 'rejected' else status end,
      reviewed_by = case when status = 'pending_review' then auth.uid() else reviewed_by end,
      reviewed_at = case when status = 'pending_review' then now() else reviewed_at end,
      rejection_reason = case when status = 'pending_review' then 'File removed: ' || v_reason else rejection_reason end
    where org_id = v_org and id = p_document_id;
end $$;
revoke all on function public.remove_document_file(uuid, text) from public, anon, authenticated;
grant execute on function public.remove_document_file(uuid, text) to authenticated;

-- Step 2 of 2: the storage no longer holds the file. Only the server can say so.
create function public.confirm_file_deleted(p_document_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.documents set file_deleted_at = now()
    where id = p_document_id and file_removal_at is not null and file_deleted_at is null;
  if not found then
    raise exception 'No removal to finish' using errcode = 'no_data_found';
  end if;
end $$;
revoke all on function public.confirm_file_deleted(uuid) from public, anon, authenticated;
grant execute on function public.confirm_file_deleted(uuid) to service_role;

-- Nobody can check a document without its file, whichever function asks.
create function private.require_file_for_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'The file of this document was removed. Upload a new copy.';
end $$;
create trigger require_file before update of status on public.documents
  for each row when (new.file_removal_at is not null and new.status is distinct from old.status
                     and new.status in ('pending_review', 'verified'))
  execute function private.require_file_for_review();

-- As before, with one more column at the end.
create or replace view public.document_list with (security_invoker = true) as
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
         c.full_name, a.consumer_number, t.label, d.original_name)) as search_text,
       d.file_removal_at is not null as file_removed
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
