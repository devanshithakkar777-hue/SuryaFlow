-- The complete case timeline. Adds internal notes, customer messages and the reason for replacing a
-- verified copy, and keeps two decisions that used to disappear: the review of a document that was
-- replaced later, and the completion of a task that was reopened later.

create or replace view public.application_activity with (security_invoker = true) as
select e.org_id, e.application_id, e.recorded_at as at, e.recorded_by as actor_id,
       case e.kind when 'move_back' then 'stage_moved_back' when 'import' then 'stage_imported'
                   else 'stage_recorded' end::text as kind,
       s.label as detail
  from public.stage_events e join public.scheme_stages s on s.id = e.to_stage_id
union all
select d.org_id, d.application_id, d.uploaded_at, d.uploaded_by, 'document_uploaded',
       t.label || coalesce(', replacing a verified copy: ' || d.replace_reason, '')
  from public.documents d join public.document_types t on t.code = d.document_type
union all
-- A replaced copy keeps its decision: only a rejection has a rejection reason.
select d.org_id, d.application_id, d.reviewed_at, d.reviewed_by,
       case when d.rejection_reason is not null then 'document_rejected' else 'document_verified' end, t.label
  from public.documents d join public.document_types t on t.code = d.document_type
  where d.status in ('verified', 'rejected', 'superseded') and d.reviewed_at is not null
union all
select k.org_id, k.application_id, k.completed_at, k.completed_by, 'task_completed', k.title
  from public.tasks k where k.status = 'done'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'task_created', l.after ->> 'title'
  from public.audit_log l
  where l.entity = 'tasks' and l.action = 'insert' and l.actor_id is not null and l.after ->> 'rule' is null
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'status_changed',
       replace(l.after ->> 'status', '_', ' ') || coalesce(': ' || (l.after ->> 'status_reason'), '')
  from public.audit_log l
  where l.entity = 'applications' and l.action = 'update' and l.actor_id is not null and l.after ? 'status'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'details_updated', changed.names
  from public.audit_log l
  cross join lateral (
    select string_agg(replace(replace(k, '_id', ''), '_', ' '), ', ' order by k) as names
    from jsonb_object_keys(l.after) k
    where k not in ('updated_at', 'last_progress_at', 'current_stage_id', 'status', 'status_reason',
                    'status_evidence_id', 'documents_recheck_since')
  ) changed
  where l.entity = 'applications' and l.action = 'update' and l.actor_id is not null and changed.names is not null
union all
-- Every update to a task, with its note. The task row keeps only the latest one.
select l.org_id, l.application_id, l.at, l.actor_id,
       case l.after ->> 'status' when 'blocked' then 'task_blocked' when 'in_progress' then 'task_started'
            when 'open' then 'task_reopened' when 'cancelled' then 'task_cancelled' else 'task_noted' end,
       k.title || coalesce(': ' || (l.after ->> 'progress_note'), '')
  from public.audit_log l join public.tasks k on k.org_id = l.org_id and k.id = l.entity_id
  where l.entity = 'tasks' and l.action = 'update' and l.actor_id is not null
    and (l.after ? 'status' or l.after ? 'progress_note') and l.after ->> 'status' is distinct from 'done'
    and coalesce(l.after ->> 'progress_note', '') not like 'Closed automatically: %'
union all
select l.org_id, l.application_id, l.at, l.actor_id, 'document_reopened',
       t.label || coalesce(': ' || (l.after ->> 'reopen_reason'), '')
  from public.audit_log l
  join public.documents d on d.org_id = l.org_id and d.id = l.entity_id
  join public.document_types t on t.code = d.document_type
  where l.entity = 'documents' and l.action = 'update' and l.actor_id is not null
    and l.before ->> 'status' = 'verified' and l.after ->> 'status' = 'pending_review'
union all
-- The decision that was reopened. The document row no longer holds it.
select l.org_id, l.application_id, (l.before ->> 'reviewed_at')::timestamptz, (l.before ->> 'reviewed_by')::uuid,
       'document_verified', t.label
  from public.audit_log l
  join public.documents d on d.org_id = l.org_id and d.id = l.entity_id
  join public.document_types t on t.code = d.document_type
  where l.entity = 'documents' and l.action = 'update'
    and l.before ->> 'status' = 'verified' and l.after ->> 'status' = 'pending_review'
union all
-- Who holds a task, when it is planned, and work the office accepted. Notes and status changes are above.
select v.org_id, v.application_id, v.at, v.actor_id,
       case v.kind when 'assigned' then 'task_assigned' when 'review' then 'task_accepted' else 'task_rescheduled' end,
       k.title || coalesce(': ' || v.reason, '')
  from public.task_events v join public.tasks k on k.org_id = v.org_id and k.id = v.task_id
  where v.actor_id is not null
    and (v.kind in ('assigned', 'due_date', 'visit') or (v.kind = 'review' and v.to_value = 'accepted'))
union all
-- A completion that was reopened. The task row no longer holds it.
select l.org_id, l.application_id, (l.before ->> 'completed_at')::timestamptz, (l.before ->> 'completed_by')::uuid,
       'task_completed', k.title
  from public.audit_log l join public.tasks k on k.org_id = l.org_id and k.id = l.entity_id
  where l.entity = 'tasks' and l.action = 'update'
    and l.before ->> 'status' = 'done' and l.after ->> 'status' <> 'done' and l.before ->> 'completed_at' is not null
union all
select n.org_id, n.application_id, n.created_at, n.created_by, 'note_added',
       case when length(n.body) > 200 then left(n.body, 199) || '…' else n.body end
  from public.application_notes n
union all
-- Messages are written here and sent by people elsewhere, so the most this can say is what staff recorded.
select m.org_id, m.application_id, m.reviewed_at, m.reviewed_by, 'message_prepared', replace(m.category::text, '_', ' ')
  from public.customer_messages m where m.application_id is not null
union all
select e.org_id, m.application_id, e.recorded_at, e.recorded_by,
       case e.kind when 'recorded_sent' then 'message_sent' else 'message_sent_withdrawn' end,
       replace(m.category::text, '_', ' ')
         || case when e.kind = 'recorded_sent' then ', ' || case e.channel
                   when 'whatsapp' then 'by WhatsApp' when 'sms' then 'by SMS' when 'email' then 'by email'
                   when 'phone' then 'read out on a call' else 'in person' end
                   || ', on ' || to_char(e.sent_on, 'DD Mon YYYY')
                 else ': ' || e.note end
  from public.customer_message_events e
  join public.customer_messages m on m.org_id = e.org_id and m.id = e.message_id
  where m.application_id is not null and e.kind <> 'copied';
