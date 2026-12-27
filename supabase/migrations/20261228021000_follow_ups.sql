-- A reminder to get back to a customer. It is an ordinary task with a date, so it appears, becomes
-- overdue and closes like any other. This only remembers which message or contact it came from.
-- Adds one table and one function. Changes nothing that exists.

create table public.customer_follow_ups (
  org_id uuid not null references public.organisations (id),
  task_id uuid primary key,
  message_id uuid,
  contact_id uuid,
  created_at timestamptz not null default now(),
  check (num_nonnulls(message_id, contact_id) = 1),
  foreign key (org_id, task_id) references public.tasks (org_id, id),
  foreign key (org_id, message_id) references public.customer_messages (org_id, id),
  foreign key (org_id, contact_id) references public.customer_contacts (org_id, id)
);
create index customer_follow_ups_message_idx on public.customer_follow_ups (org_id, message_id) where message_id is not null;
create index customer_follow_ups_contact_idx on public.customer_follow_ups (org_id, contact_id) where contact_id is not null;
create trigger append_only before update or delete on public.customer_follow_ups
  for each row execute function private.forbid_change();

create function public.create_follow_up(
  p_title text, p_due_on date, p_assignee_id uuid, p_message_id uuid default null, p_contact_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_application uuid;
  v_origin text;
  v_task uuid;
begin
  if num_nonnulls(p_message_id, p_contact_id) <> 1 then
    raise exception 'Choose the message or the contact this is about.';
  end if;
  -- The lock makes two people adding a reminder to the same entry take turns.
  if p_message_id is not null then
    select application_id, 'the message checked on ' || to_char(reviewed_at at time zone 'Asia/Kolkata', 'DD Mon YYYY')
      into v_application, v_origin
      from public.customer_messages where org_id = v_org and id = p_message_id for update;
  else
    select application_id, 'the customer''s contact on ' || to_char(contacted_on, 'DD Mon YYYY')
      into v_application, v_origin
      from public.customer_contacts where org_id = v_org and id = p_contact_id for update;
  end if;
  if v_origin is null then raise exception 'That entry was not found.'; end if;
  if v_application is null then
    raise exception 'A reminder needs an application, and this entry has none.';
  end if;
  if length(trim(coalesce(p_title, ''))) not between 3 and 160 then
    raise exception 'Say what to do in 3 to 160 characters.';
  end if;
  if p_due_on is null then raise exception 'Choose the day of the reminder.'; end if;
  -- Technicians do not see customer messages or contacts, so they cannot follow one up.
  if not exists (select 1 from public.profiles
                 where org_id = v_org and id = p_assignee_id and is_active and role <> 'field') then
    raise exception 'Choose someone from the office.';
  end if;
  if exists (select 1 from public.customer_follow_ups f
             join public.tasks t on t.org_id = f.org_id and t.id = f.task_id
             where f.org_id = v_org and t.status in ('open', 'in_progress', 'blocked')
               and (f.message_id = p_message_id or f.contact_id = p_contact_id)) then
    raise exception 'This entry already has an open reminder.';
  end if;

  v_task := public.save_task(
    p_application_id => v_application, p_title => p_title, p_instructions => 'Follow up on ' || v_origin || '.',
    p_assignee_id => p_assignee_id, p_due_on => p_due_on, p_category => 'follow_up');
  insert into public.customer_follow_ups (org_id, task_id, message_id, contact_id)
  values (v_org, v_task, p_message_id, p_contact_id);
  return v_task;
end $$;

alter table public.customer_follow_ups enable row level security;
revoke all on public.customer_follow_ups from anon, authenticated, service_role;
grant select on public.customer_follow_ups to authenticated;
grant select, insert on public.customer_follow_ups to service_role;
create policy office_reads on public.customer_follow_ups for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

revoke all on function public.create_follow_up(text, date, uuid, uuid, uuid) from public, anon;
grant execute on function public.create_follow_up(text, date, uuid, uuid, uuid) to authenticated;
