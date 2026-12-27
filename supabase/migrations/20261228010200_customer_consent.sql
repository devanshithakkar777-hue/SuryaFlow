-- C16: what a customer agreed to, when and how. Only adds objects; nothing existing changes.
-- A record of what staff were told. It makes no legal claim and blocks no other step.

create table public.customer_consents (
  id uuid primary key,
  org_id uuid not null references public.organisations (id),
  customer_id uuid not null,
  -- details: keep their details and documents for the application.
  -- ai_reading: have their documents read by an AI service.
  -- messages: receive updates about the application.
  purpose text not null check (purpose in ('details', 'ai_reading', 'messages')),
  decision text not null check (decision in ('agreed', 'refused', 'withdrawn')),
  decided_on date not null,
  method text not null check (method in ('signed_form', 'in_person', 'phone', 'written_message')),
  note text check (note is null or length(trim(note)) between 2 and 500),
  recorded_by uuid not null,
  recorded_at timestamptz not null default clock_timestamp(),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id)
);
create index customer_consents_customer_idx on public.customer_consents (org_id, customer_id, recorded_at desc);

alter table public.customer_consents enable row level security;
create policy office_reads on public.customer_consents for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
revoke all on public.customer_consents from anon, authenticated;
grant select on public.customer_consents to authenticated, service_role;
-- The latest entry of a purpose counts. A change of mind is a new entry.
create trigger append_only before update or delete on public.customer_consents
  for each row execute function private.forbid_change();

create function public.record_customer_consent(
  p_id uuid, p_customer_id uuid, p_purpose text, p_decision text, p_decided_on date, p_method text,
  p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_latest text;
begin
  -- Two people cannot record a decision for one customer at the same moment.
  perform 1 from public.customers where org_id = v_org and id = p_customer_id for update;
  if not found then
    raise exception 'That customer was not found.';
  end if;
  if exists (select 1 from public.customer_consents where org_id = v_org and id = p_id) then
    return;
  end if;
  if p_purpose is null or p_purpose not in ('details', 'ai_reading', 'messages')
     or p_decision is null or p_decision not in ('agreed', 'refused', 'withdrawn')
     or p_method is null or p_method not in ('signed_form', 'in_person', 'phone', 'written_message') then
    raise exception 'Choose what the customer decided and how they told you.';
  end if;
  if p_decided_on is null or p_decided_on > private.today_in_india() then
    raise exception 'Enter the day the customer decided. It cannot be in the future.';
  end if;
  if length(trim(coalesce(p_note, ''))) not between 0 and 500 or length(trim(coalesce(p_note, ''))) = 1 then
    raise exception 'Write a note of 2 to 500 characters, or leave it empty.';
  end if;
  select c.decision into v_latest from public.customer_consents c
    where c.org_id = v_org and c.customer_id = p_customer_id and c.purpose = p_purpose
    order by c.recorded_at desc limit 1;
  if p_decision = 'withdrawn' and v_latest is distinct from 'agreed' then
    raise exception 'Only a recorded agreement can be withdrawn.';
  end if;
  insert into public.customer_consents
      (id, org_id, customer_id, purpose, decision, decided_on, method, note, recorded_by)
    values (p_id, v_org, p_customer_id, p_purpose, p_decision, p_decided_on, p_method,
            nullif(trim(coalesce(p_note, '')), ''), auth.uid());
end $$;
revoke all on function public.record_customer_consent(uuid, uuid, text, text, date, text, text) from public, anon;
grant execute on function public.record_customer_consent(uuid, uuid, text, text, date, text, text) to authenticated;
