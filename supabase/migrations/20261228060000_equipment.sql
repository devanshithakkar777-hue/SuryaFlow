-- The equipment installed for an application: make, model, quantity and serial numbers.
--
-- Additive. No existing table, row or function is changed. The history view keeps everything it has and
-- gets the equipment entries added at its end, whatever other migrations have added before.

create type public.equipment_kind as enum ('solar_panel', 'inverter', 'net_meter', 'mounting_structure', 'other');

create table public.application_equipment (
  -- Chosen by the page, so sending the same form twice records one entry.
  id uuid primary key,
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  kind public.equipment_kind not null,
  make text not null check (length(make) between 2 and 80),
  model text not null check (length(model) between 1 and 80),
  quantity int not null check (quantity between 1 and 1000),
  serial_numbers text[] not null default '{}' check (cardinality(serial_numbers) <= quantity),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A wrong entry is taken out with a reason. The row and its history stay.
  removed_at timestamptz,
  removed_by uuid,
  removal_reason text,
  unique (org_id, id),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id),
  foreign key (org_id, removed_by) references public.profiles (org_id, id),
  check ((removed_at is null) = (removed_by is null)),
  check ((removed_at is null) = (removal_reason is null))
);
create index application_equipment_application_idx on public.application_equipment (org_id, application_id);

create trigger audit after insert or update or delete on public.application_equipment
  for each row execute function private.write_audit();

alter table public.application_equipment enable row level security;
revoke all on public.application_equipment from anon, authenticated;
grant select on public.application_equipment to authenticated;
create policy office_reads on public.application_equipment for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));

-- ---------------------------------------------------------------------------
-- Recording
-- ---------------------------------------------------------------------------

-- Locks the application, so equipment cannot be recorded while someone closes it.
create function private.require_live_application(p_org uuid, p_application_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.application_status;
begin
  select status into v_status from public.applications
    where org_id = p_org and id = p_application_id for share;
  if v_status is null then raise exception 'That application was not found.'; end if;
  if v_status not in ('open', 'on_hold') then
    raise exception 'This application is closed. Reopen it before changing its equipment.';
  end if;
end $$;
revoke all on function private.require_live_application(uuid, uuid) from public;

/* p_expected_updated_at is what the page showed for an entry that is being changed. Null adds a new one. */
create function public.save_equipment(
  p_id uuid, p_application_id uuid, p_kind public.equipment_kind, p_make text, p_model text, p_quantity int,
  p_serial_numbers text[] default '{}', p_expected_updated_at timestamptz default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_serials text[];
  v_row public.application_equipment;
  v_taken record;
begin
  perform private.require_live_application(v_org, p_application_id);
  if length(trim(coalesce(p_make, ''))) not between 2 and 80 or length(trim(coalesce(p_model, ''))) not between 1 and 80 then
    raise exception 'Enter the make and the model.';
  end if;
  if coalesce(p_quantity, 0) not between 1 and 1000 then
    raise exception 'Enter a quantity from 1 to 1000.';
  end if;
  select coalesce(array_agg(upper(trim(value)) order by position), '{}') into v_serials
    from unnest(p_serial_numbers) with ordinality as given (value, position) where trim(value) <> '';
  if exists (select 1 from unnest(v_serials) value where value !~ '^[A-Z0-9][A-Z0-9./_-]{2,39}$') then
    raise exception 'A serial number has 3 to 40 letters, digits, dots, slashes or dashes.';
  end if;
  if cardinality(v_serials) <> (select count(distinct value) from unnest(v_serials) value) then
    raise exception 'The same serial number is entered twice.';
  end if;
  if cardinality(v_serials) > p_quantity then
    raise exception 'There are more serial numbers than units.';
  end if;

  -- One company records equipment one at a time, so two people cannot enter one serial number together.
  perform pg_advisory_xact_lock(hashtextextended('equipment:' || v_org, 0));
  select a.reference_no, s.value into v_taken
    from public.application_equipment e
    cross join lateral unnest(e.serial_numbers) as s (value)
    join public.applications a on a.org_id = e.org_id and a.id = e.application_id
    where e.org_id = v_org and e.id <> p_id and e.removed_at is null and e.kind = p_kind
      and s.value = any (v_serials)
    limit 1;
  if found then
    raise exception 'Serial number % is already recorded on SF-%.', v_taken.value,
      lpad(v_taken.reference_no::text, greatest(4, length(v_taken.reference_no::text)), '0');
  end if;

  select * into v_row from public.application_equipment where id = p_id for update;
  if v_row.id is null then
    if p_expected_updated_at is not null then raise exception 'That equipment was not found.'; end if;
    insert into public.application_equipment
      (id, org_id, application_id, kind, make, model, quantity, serial_numbers, created_by)
    values (p_id, v_org, p_application_id, p_kind, trim(p_make), trim(p_model), p_quantity, v_serials, auth.uid());
    return;
  end if;
  if v_row.org_id <> v_org or v_row.application_id <> p_application_id then
    raise exception 'That equipment was not found.';
  end if;
  -- The form for a new entry was sent twice.
  if p_expected_updated_at is null then return; end if;
  if v_row.removed_at is not null then raise exception 'This entry was removed. Reload the page.'; end if;
  if v_row.updated_at <> p_expected_updated_at then
    raise exception 'Someone changed this entry after you opened it. Reload the page.';
  end if;
  if (v_row.kind, v_row.make, v_row.model, v_row.quantity, v_row.serial_numbers)
     is not distinct from (p_kind, trim(p_make), trim(p_model), p_quantity, v_serials) then
    return;
  end if;
  update public.application_equipment
    set kind = p_kind, make = trim(p_make), model = trim(p_model), quantity = p_quantity,
        serial_numbers = v_serials, updated_at = now()
    where id = p_id;
end $$;

create function public.remove_equipment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.require_office();
  v_row public.application_equipment;
begin
  select * into v_row from public.application_equipment where org_id = v_org and id = p_id;
  if v_row.id is null then raise exception 'That equipment was not found.'; end if;
  perform private.require_live_application(v_org, v_row.application_id);
  if length(trim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'Give a reason of 3 to 500 characters.';
  end if;
  update public.application_equipment
    set removed_at = now(), removed_by = auth.uid(), removal_reason = trim(p_reason), updated_at = now()
    where id = p_id and removed_at is null;
end $$;

revoke all on function
  public.save_equipment(uuid, uuid, public.equipment_kind, text, text, int, text[], timestamptz),
  public.remove_equipment(uuid, text) from public, anon;
grant execute on function
  public.save_equipment(uuid, uuid, public.equipment_kind, text, text, int, text[], timestamptz),
  public.remove_equipment(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- History
-- ---------------------------------------------------------------------------

do $$
begin
  execute 'create or replace view public.application_activity with (security_invoker = true) as '
    || rtrim(rtrim(pg_get_viewdef('public.application_activity'::regclass), E' \n'), ';')
    || $view$
union all
select l.org_id, l.application_id, l.at, l.actor_id,
       case when l.action = 'insert' then 'equipment_recorded'
            when l.after ->> 'removed_at' is not null then 'equipment_removed' else 'equipment_changed' end::text,
       replace(e.kind::text, '_', ' ') || ', ' || e.make || ' ' || e.model
         || case when l.after ->> 'removed_at' is not null then ': ' || (l.after ->> 'removal_reason') else '' end
  from public.audit_log l
  join public.application_equipment e on e.org_id = l.org_id and e.id = l.entity_id
  where l.entity = 'application_equipment' and l.action in ('insert', 'update') and l.actor_id is not null
$view$;
end $$;
