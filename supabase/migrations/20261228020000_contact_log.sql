-- When a customer calls, visits or writes, staff record who it was, when, and what it was about.
-- Entries cannot be edited. A wrong one is withdrawn with a reason and stays readable.
-- Adds two tables, one view and two functions. Changes nothing that exists.

create table public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  customer_id uuid not null,
  -- Null when it was not about an application.
  application_id uuid,
  channel public.message_channel not null,
  topic text not null check (topic in
    ('documents', 'progress', 'installation', 'payment', 'problem', 'other')),
  -- Who got in touch, when it was not the customer, such as "Son, Rahul".
  contact_name text check (length(trim(contact_name)) between 2 and 80),
  summary text not null check (length(trim(summary)) between 5 and 1000),
  -- The day it happened, and the time when staff know it. The entry's own time is recorded_at.
  contacted_on date not null,
  contacted_at time,
  recorded_by uuid not null,
  recorded_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  -- Not checked while application_id is null.
  foreign key (org_id, application_id, customer_id) references public.applications (org_id, id, customer_id),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id)
);
create index customer_contacts_customer_idx on public.customer_contacts (org_id, customer_id, contacted_on desc);
create index customer_contacts_application_idx on public.customer_contacts (org_id, application_id, contacted_on desc)
  where application_id is not null;

create table public.customer_contact_withdrawals (
  org_id uuid not null references public.organisations (id),
  contact_id uuid primary key,
  reason text not null check (length(trim(reason)) between 3 and 500),
  withdrawn_by uuid not null,
  withdrawn_at timestamptz not null default now(),
  foreign key (org_id, contact_id) references public.customer_contacts (org_id, id),
  foreign key (org_id, withdrawn_by) references public.profiles (org_id, id)
);

create trigger append_only before update or delete on public.customer_contacts
  for each row execute function private.forbid_change();
create trigger append_only before update or delete on public.customer_contact_withdrawals
  for each row execute function private.forbid_change();

create function public.record_customer_contact(
  p_customer_id uuid, p_channel public.message_channel, p_topic text, p_summary text, p_contacted_on date,
  p_contacted_at time default null, p_contact_name text default null, p_application_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_name text := nullif(trim(p_contact_name), '');
  v_now timestamp := now() at time zone 'Asia/Kolkata';
  v_id uuid;
begin
  if not exists (select 1 from public.customers where org_id = v_org and id = p_customer_id) then
    raise exception 'That customer was not found.';
  end if;
  if p_application_id is not null and not exists (
       select 1 from public.applications
       where org_id = v_org and id = p_application_id and customer_id = p_customer_id) then
    raise exception 'That application was not found for this customer.';
  end if;
  if p_contacted_on is null then raise exception 'Enter the day of the contact.'; end if;
  if p_contacted_on + coalesce(p_contacted_at, time '00:00') > v_now then
    raise exception 'The contact cannot be in the future.';
  end if;
  if length(trim(coalesce(p_summary, ''))) not between 5 and 1000 then
    raise exception 'Say what it was about in 5 to 1,000 characters.';
  end if;
  if private.has_private_number(concat_ws(' ', v_name, p_summary), null) then
    raise exception 'Remove the identity, bank or consumer number. Add the document to the application instead.';
  end if;
  insert into public.customer_contacts
    (org_id, customer_id, application_id, channel, topic, contact_name, summary, contacted_on, contacted_at, recorded_by)
  values (v_org, p_customer_id, p_application_id, p_channel, p_topic, v_name, trim(p_summary),
          p_contacted_on, p_contacted_at, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create function public.withdraw_customer_contact(p_contact_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
begin
  if not exists (select 1 from public.customer_contacts where org_id = v_org and id = p_contact_id) then
    raise exception 'That contact entry was not found.';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Say why the entry was wrong.'; end if;
  insert into public.customer_contact_withdrawals (org_id, contact_id, reason, withdrawn_by)
  values (v_org, p_contact_id, trim(p_reason), auth.uid())
  on conflict (contact_id) do nothing;
  if not found then raise exception 'This entry is already withdrawn.'; end if;
end $$;

alter table public.customer_contacts enable row level security;
alter table public.customer_contact_withdrawals enable row level security;
revoke all on public.customer_contacts, public.customer_contact_withdrawals from anon, authenticated, service_role;
grant select on public.customer_contacts, public.customer_contact_withdrawals to authenticated;
grant select, insert on public.customer_contacts, public.customer_contact_withdrawals to service_role;
create policy office_reads on public.customer_contacts for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create policy office_reads on public.customer_contact_withdrawals for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

create view public.customer_contact_list with (security_invoker = true) as
select k.org_id, k.id, k.customer_id, k.application_id, k.channel, k.topic, k.contact_name, k.summary,
       k.contacted_on, k.contacted_at, k.recorded_by, k.recorded_at, p.full_name as recorded_by_name,
       c.full_name as customer_name, a.reference_no,
       w.reason as withdrawn_reason, w.withdrawn_at, wp.full_name as withdrawn_by_name,
       lower(concat_ws(' ', c.full_name, c.phone, k.contact_name,
         'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'))) as search_text
from public.customer_contacts k
join public.customers c on c.org_id = k.org_id and c.id = k.customer_id
join public.profiles p on p.org_id = k.org_id and p.id = k.recorded_by
left join public.applications a on a.org_id = k.org_id and a.id = k.application_id
left join public.customer_contact_withdrawals w on w.org_id = k.org_id and w.contact_id = k.id
left join public.profiles wp on wp.org_id = w.org_id and wp.id = w.withdrawn_by;
revoke all on public.customer_contact_list from anon, authenticated;
grant select on public.customer_contact_list to authenticated, service_role;

revoke all on function
  public.record_customer_contact(uuid, public.message_channel, text, text, date, time, text, uuid),
  public.withdraw_customer_contact(uuid, text) from public, anon;
grant execute on function
  public.record_customer_contact(uuid, public.message_channel, text, text, date, time, text, uuid),
  public.withdraw_customer_contact(uuid, text) to authenticated;
