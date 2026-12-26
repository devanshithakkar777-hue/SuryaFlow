-- One row per open application that needs attention, ready for the overview and queues.

-- Marks an installer whose records are synthetic, so every screen can say so.
alter table public.organisations add column is_demo boolean not null default false;

create view public.attention_queue with (security_invoker = true) as
select a.org_id,
       a.id as application_id,
       a.reference_no,
       c.full_name as customer_name,
       a.site_city,
       s.label as stage_label,
       p.full_name as owner_name,
       a.owner_id,
       a.last_progress_at,
       r.priority,
       r.earliest_due_on,
       r.reasons
from public.applications a
join public.customers c on c.org_id = a.org_id and c.id = a.customer_id
join public.scheme_stages s on s.id = a.current_stage_id
join public.profiles p on p.org_id = a.org_id and p.id = a.owner_id
join (
  select x.org_id, x.application_id,
         min(x.rank) as priority,
         min(x.due_on) as earliest_due_on,
         jsonb_agg(jsonb_build_object('kind', x.kind, 'detail', x.detail, 'due_on', x.due_on)
                   order by x.rank, x.due_on nulls last, x.detail) as reasons
  from (
    select f.*, case f.kind
        when 'official_deadline' then 1
        when 'overdue_task' then 2
        when 'internal_target' then 3
        when 'inactive' then 4
        when 'missing_document' then 5
        else 6 end as rank
    from public.application_attention f
  ) x
  group by x.org_id, x.application_id
) r on r.org_id = a.org_id and r.application_id = a.id;

revoke all on public.attention_queue from anon, authenticated;
grant select on public.attention_queue to authenticated, service_role;
