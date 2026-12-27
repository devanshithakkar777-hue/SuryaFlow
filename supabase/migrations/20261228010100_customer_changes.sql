-- C13 and M07: who added a customer and who changed the contact details. Only adds one function.
--
-- audit_log has kept these changes from the start, but only the owner may read rows that belong to no
-- application. This function gives office staff the three contact fields they can already see on the
-- customer, and nothing else of the row.

create function public.customer_changes(p_customer_id uuid)
returns table (id bigint, at timestamptz, actor_id uuid, field text, old_value text, new_value text)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid := private.require_office();
begin
  if not exists (select 1 from public.customers c where c.org_id = v_org and c.id = p_customer_id) then
    raise exception 'That customer was not found.';
  end if;
  return query
    -- One row for the day the customer was added.
    select l.id, l.at, l.actor_id, 'added'::text, null::text, null::text
      from public.audit_log l
     where l.org_id = v_org and l.entity = 'customers' and l.entity_id = p_customer_id and l.action = 'insert'
    union all
    -- One row for each contact field that changed.
    select l.id, l.at, l.actor_id, f.name, l.before ->> f.name, l.after ->> f.name
      from public.audit_log l
      cross join (values ('full_name'), ('phone'), ('email')) as f (name)
     where l.org_id = v_org and l.entity = 'customers' and l.entity_id = p_customer_id and l.action = 'update'
       and l.after ? f.name
    order by 2 desc, 1 desc, 4;
end $$;
revoke all on function public.customer_changes(uuid) from public, anon;
grant execute on function public.customer_changes(uuid) to authenticated;

-- audit_log is indexed by application only.
create index audit_log_customer_idx on public.audit_log (org_id, entity_id, at desc) where entity = 'customers';
