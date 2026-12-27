-- Finished field work can be accepted after its application was closed. Otherwise it would wait for
-- a check that nobody can make. Starts from the function of 20261227070000.

-- Changed: only sending work back needs a live application, because that opens the task again.
create or replace function public.review_task(
  p_id uuid, p_accept boolean, p_reason text default null, p_expected_version int default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application_id uuid;
  v_status public.application_status;
  v_task public.tasks;
  v_reason text := nullif(trim(p_reason), '');
begin
  select application_id into v_application_id from public.tasks where org_id = v_org and id = p_id;
  select status into v_status from public.applications where org_id = v_org and id = v_application_id for update;
  select * into v_task from public.tasks where org_id = v_org and id = p_id for update;
  if v_task.id is null then raise exception 'That task was not found.'; end if;
  if p_accept is not true and v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before sending work back.';
  end if;
  if v_task.review is distinct from 'waiting' then
    raise exception 'This task is not waiting for review. Reload the page and check it.';
  end if;
  perform private.check_version(v_task, p_expected_version);
  if p_accept is not true and coalesce(length(v_reason), 0) < 3 then
    raise exception 'Say what needs to be done again.';
  end if;

  perform set_config('suryaflow.task_reason', coalesce(v_reason, ''), true);
  if p_accept then
    update public.tasks set review = 'accepted', reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
  else
    update public.tasks set review = 'returned', reviewed_by = auth.uid(), reviewed_at = now(),
      status = 'open', progress_note = v_reason, completion_note = null, completed_at = null, completed_by = null
      where id = p_id;
  end if;
  perform set_config('suryaflow.task_reason', '', true);
end $$;
