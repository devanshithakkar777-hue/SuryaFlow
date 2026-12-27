-- Whether AI worded the draft a person started from. The person's review stays as strict either way.
-- Adds one column and one optional value to the function that saves a message.

alter table public.customer_messages add column wording text not null default 'template'
  check (wording in ('template', 'ai'));

drop function public.save_reviewed_message(uuid, public.message_category, public.message_language, text, text, uuid);
create function public.save_reviewed_message(
  p_customer_id uuid, p_category public.message_category, p_language public.message_language,
  p_template_version text, p_body text, p_application_id uuid default null, p_wording text default 'template'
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
  if p_wording = 'ai' and p_language <> 'en' then
    raise exception 'AI wording is available in English only.';
  end if;

  insert into public.customer_messages
    (org_id, customer_id, application_id, category, language, template_version, body, reviewed_by, wording)
  values (v_org, p_customer_id, p_application_id, p_category, p_language, p_template_version, v_body, auth.uid(),
          coalesce(p_wording, 'template'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.save_reviewed_message(
  uuid, public.message_category, public.message_language, text, text, uuid, text) from public, anon;
grant execute on function public.save_reviewed_message(
  uuid, public.message_category, public.message_language, text, text, uuid, text) to authenticated;

-- The same view with the new column at the end.
create or replace view public.customer_message_list with (security_invoker = true) as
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
         'sf-' || lpad(a.reference_no::text, greatest(4, length(a.reference_no::text)), '0'))) as search_text,
       m.wording
from public.customer_messages m
join public.customers c on c.org_id = m.org_id and c.id = m.customer_id
left join public.applications a on a.org_id = m.org_id and a.id = m.application_id
left join lateral (
  select e.kind, e.channel, e.sent_on from public.customer_message_events e
  where e.org_id = m.org_id and e.message_id = m.id and e.kind <> 'copied'
  order by e.id desc limit 1
) s on true;
