-- Messages that office staff write to customers outside SuryaFlow.
-- Nothing here sends anything. A message is saved when a person has reviewed its text, and later
-- entries record what that person did with it. There is no "delivered" state, because SuryaFlow has
-- no evidence of delivery.

create type public.message_category as enum
  ('document_request', 'document_replacement', 'installation_schedule', 'installation_follow_up',
   'progress_update', 'delay_acknowledgement', 'information_request', 'general_follow_up');
create type public.message_language as enum ('en', 'hi', 'gu');
create type public.message_channel as enum ('whatsapp', 'sms', 'email', 'phone', 'in_person');
create type public.message_event_kind as enum ('copied', 'recorded_sent', 'sent_withdrawn');

-- The number customers can call back on. Shown in messages when it is set.
alter table public.organisations add column contact_phone text
  check (contact_phone is null or contact_phone ~ '^[0-9+][0-9 -]{5,17}$');

-- For foreign keys that also prove an application belongs to the customer.
alter table public.applications add constraint applications_org_id_id_customer_key unique (org_id, id, customer_id);

create table public.customer_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  customer_id uuid not null,
  -- Null for a customer who has no application yet.
  application_id uuid,
  category public.message_category not null,
  language public.message_language not null,
  template_version text not null check (length(template_version) between 1 and 40),
  -- The exact text the reviewer approved.
  body text not null check (length(trim(body)) between 20 and 2000),
  reviewed_by uuid not null,
  reviewed_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  -- Not checked while application_id is null.
  foreign key (org_id, application_id, customer_id) references public.applications (org_id, id, customer_id),
  foreign key (org_id, reviewed_by) references public.profiles (org_id, id)
);
create index customer_messages_customer_idx on public.customer_messages (org_id, customer_id, reviewed_at desc);
create index customer_messages_application_idx on public.customer_messages (org_id, application_id, reviewed_at desc);

create table public.customer_message_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  message_id uuid not null,
  kind public.message_event_kind not null,
  channel public.message_channel,
  -- The day staff say they sent it. The entry's own time is recorded_at.
  sent_on date,
  note text check (length(note) <= 500),
  recorded_by uuid not null,
  recorded_at timestamptz not null default now(),
  foreign key (org_id, message_id) references public.customer_messages (org_id, id),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id),
  check ((kind = 'recorded_sent') = (channel is not null and sent_on is not null)),
  check (kind <> 'sent_withdrawn' or length(trim(coalesce(note, ''))) >= 3)
);
create index customer_message_events_message_idx on public.customer_message_events (org_id, message_id, id desc);

create trigger append_only before update or delete on public.customer_messages
  for each row execute function private.forbid_change();
create trigger append_only before update or delete on public.customer_message_events
  for each row execute function private.forbid_change();

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------

-- Whether a text holds something shaped like an Aadhaar, PAN, bank account, IFSC or consumer number.
-- Indian mobile numbers and the office's own number are fine. message-check.ts applies the same rule.
create function private.has_private_number(p_body text, p_contact_phone text) returns boolean
language sql immutable set search_path = '' as $$
  with latin as (
    select translate(replace(p_body, coalesce(nullif(p_contact_phone, ''), chr(1)), ' '),
                     '०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯', '01234567890123456789') as body
  )
  select body ~ '[0-9]{4}[ -][0-9]{4}[ -][0-9]{4}'
      or upper(body) ~ '\m([A-Z]{5}[0-9]{4}[A-Z]|[A-Z]{4}0[A-Z0-9]{6})\M'
      or exists (select 1 from regexp_matches(body, '[0-9]{9,}', 'g') as found (parts)
                 where found.parts[1] !~ '^(91)?[6-9][0-9]{9}$')
  from latin
$$;

create function public.save_reviewed_message(
  p_customer_id uuid, p_category public.message_category, p_language public.message_language,
  p_template_version text, p_body text, p_application_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_body text := trim(p_body);
  v_id uuid;
begin
  if not exists (select 1 from public.customers where org_id = v_org and id = p_customer_id) then
    raise exception 'That customer was not found.';
  end if;
  if p_application_id is null then
    if p_category not in ('information_request', 'general_follow_up') then
      raise exception 'This kind of message needs an application.';
    end if;
  elsif not exists (select 1 from public.applications
                    where org_id = v_org and id = p_application_id and customer_id = p_customer_id) then
    raise exception 'That application was not found for this customer.';
  end if;
  if length(coalesce(v_body, '')) not between 20 and 2000 then
    raise exception 'A message needs 20 to 2,000 characters.';
  end if;
  if v_body ~ '\[[^\]]*\]' then
    raise exception 'Fill in or remove every part in square brackets.';
  end if;
  if private.has_private_number(v_body, (select contact_phone from public.organisations where id = v_org)) then
    raise exception 'Remove the identity, bank or consumer number. It does not belong in a message.';
  end if;

  insert into public.customer_messages
    (org_id, customer_id, application_id, category, language, template_version, body, reviewed_by)
  values (v_org, p_customer_id, p_application_id, p_category, p_language, p_template_version, v_body, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create function public.record_message_event(
  p_message_id uuid, p_kind public.message_event_kind, p_channel public.message_channel default null,
  p_sent_on date default null, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_message public.customer_messages;
  v_is_sent boolean;
begin
  -- The lock makes two people recording the same message take turns.
  select * into v_message from public.customer_messages where org_id = v_org and id = p_message_id for update;
  if v_message.id is null then raise exception 'That message was not found.'; end if;
  select e.kind = 'recorded_sent' into v_is_sent from public.customer_message_events e
    where e.org_id = v_org and e.message_id = p_message_id and e.kind <> 'copied'
    order by e.id desc limit 1;
  v_is_sent := coalesce(v_is_sent, false);

  if p_kind = 'recorded_sent' then
    if v_is_sent then raise exception 'This message is already recorded as sent.'; end if;
    if p_channel is null then raise exception 'Choose how you sent it.'; end if;
    if p_sent_on is null then raise exception 'Enter the day you sent it.'; end if;
    if p_sent_on > private.today_in_india() then raise exception 'The date cannot be in the future.'; end if;
    if p_sent_on < (v_message.reviewed_at at time zone 'Asia/Kolkata')::date then
      raise exception 'The date cannot be before the message was reviewed.';
    end if;
  elsif p_kind = 'sent_withdrawn' then
    if not v_is_sent then raise exception 'This message is not recorded as sent.'; end if;
    if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say why the entry was wrong.'; end if;
  end if;

  insert into public.customer_message_events (org_id, message_id, kind, channel, sent_on, note, recorded_by)
  values (v_org, p_message_id, p_kind,
          case when p_kind = 'recorded_sent' then p_channel end,
          case when p_kind = 'recorded_sent' then p_sent_on end,
          nullif(trim(p_note), ''), auth.uid());
end $$;

create function public.set_contact_phone(p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can change the contact number.' using errcode = 'insufficient_privilege';
  end if;
  update public.organisations set contact_phone = nullif(trim(p_phone), '') where id = private.current_org();
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

alter table public.customer_messages enable row level security;
alter table public.customer_message_events enable row level security;
revoke all on public.customer_messages, public.customer_message_events from anon, authenticated;
grant select on public.customer_messages, public.customer_message_events to authenticated;
revoke all on public.customer_messages, public.customer_message_events from service_role;
grant select, insert on public.customer_messages, public.customer_message_events to service_role;

create policy office_reads on public.customer_messages for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create policy office_reads on public.customer_message_events for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

-- Each message with where it stands now. A withdrawn "sent" entry falls back to copied or reviewed.
create view public.customer_message_list with (security_invoker = true) as
select m.org_id, m.id, m.customer_id, m.application_id, m.category, m.language, m.template_version, m.body,
       m.reviewed_by, m.reviewed_at, c.full_name as customer_name, a.reference_no,
       case when s.kind = 'recorded_sent' then 'recorded_sent'
            when exists (select 1 from public.customer_message_events e
                         where e.org_id = m.org_id and e.message_id = m.id and e.kind = 'copied') then 'copied'
            else 'reviewed' end as status,
       case when s.kind = 'recorded_sent' then s.channel end as channel,
       case when s.kind = 'recorded_sent' then s.sent_on end as sent_on,
       a.updated_at > m.reviewed_at as case_changed_since,
       lower(concat_ws(' ', c.full_name, c.phone,
         'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'))) as search_text
from public.customer_messages m
join public.customers c on c.org_id = m.org_id and c.id = m.customer_id
left join public.applications a on a.org_id = m.org_id and a.id = m.application_id
left join lateral (
  select e.kind, e.channel, e.sent_on from public.customer_message_events e
  where e.org_id = m.org_id and e.message_id = m.id and e.kind <> 'copied'
  order by e.id desc limit 1
) s on true;
revoke all on public.customer_message_list from anon, authenticated;
grant select on public.customer_message_list to authenticated, service_role;

revoke all on function private.has_private_number(text, text) from public;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.proname in ('save_reviewed_message', 'record_message_event', 'set_contact_phone') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
