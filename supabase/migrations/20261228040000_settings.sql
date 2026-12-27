-- Settings: company details, role changes, password resets and the company's own stage targets.
-- Additive. Official limits and stages stay in the published scheme version and cannot be changed here.

-- ---------------------------------------------------------------------------
-- Company details
-- ---------------------------------------------------------------------------

alter table public.organisations
  add column address text check (length(trim(address)) between 5 and 300),
  add column email text check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

create function public.save_company_details(p_name text, p_address text default null, p_email text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can change the company details.' using errcode = 'insufficient_privilege';
  end if;
  update public.organisations set name = trim(p_name), address = nullif(trim(p_address), ''),
      email = nullif(lower(trim(p_email)), '')
    where id = private.current_org();
end $$;

-- ---------------------------------------------------------------------------
-- Role changes
-- ---------------------------------------------------------------------------
-- An owner updates the profile directly, under the policy that already exists. These rules hold for
-- every way of doing it. The triggers run in name order, so keep_an_owner still answers first.

create function private.check_member_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tasks int;
  v_applications int;
begin
  if (new.role, new.is_active) is not distinct from (old.role, old.is_active) then return new; end if;
  if old.id = auth.uid() then
    raise exception 'Nobody changes their own role or access. Ask another owner.';
  end if;
  -- A technician cannot open applications, and the office has no field view, so work would be stranded.
  if (old.role = 'field') <> (new.role = 'field') then
    select count(*) into v_tasks from public.tasks
      where org_id = old.org_id and assignee_id = old.id and status in ('open', 'in_progress', 'blocked');
    select count(*) into v_applications from public.applications
      where org_id = old.org_id and owner_id = old.id and status in ('open', 'on_hold');
    if v_tasks + v_applications > 0 then
      raise exception 'Give their work to someone else first: % unfinished %, % active %.',
        v_tasks, case v_tasks when 1 then 'task' else 'tasks' end,
        v_applications, case v_applications when 1 then 'application' else 'applications' end;
    end if;
  end if;
  return new;
end $$;
create trigger member_change before update on public.profiles
  for each row execute function private.check_member_change();

-- ---------------------------------------------------------------------------
-- Password resets
-- ---------------------------------------------------------------------------
-- The server sets the password through the sign-in service. This checks who asks and writes the audit
-- entry first, so no reset can go unrecorded. A reset that then fails gets a second entry.

create function public.record_password_reset(p_member_id uuid, p_failed boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.current_org();
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can reset a password.' using errcode = 'insufficient_privilege';
  end if;
  if p_member_id = auth.uid() then
    raise exception 'Change your own password under Your account.';
  end if;
  if not exists (select 1 from public.profiles where org_id = v_org and id = p_member_id) then
    raise exception 'That member was not found.';
  end if;
  insert into public.audit_log (org_id, actor_id, action, entity, entity_id)
  values (v_org, auth.uid(), case when p_failed then 'password_reset_failed' else 'password_reset' end, 'profiles', p_member_id);
end $$;

-- ---------------------------------------------------------------------------
-- The company's own targets
-- ---------------------------------------------------------------------------
-- A row replaces the target of the scheme version for one stage. No days means no target.

create table public.stage_targets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  stage_code text not null check (stage_code ~ '^[a-z][a-z_]{1,39}$'),
  days int check (days between 1 and 365),
  unique (org_id, stage_code)
);
alter table public.stage_targets enable row level security;
revoke all on public.stage_targets from anon, authenticated;
grant select on public.stage_targets to authenticated;
grant select, insert, update, delete on public.stage_targets to service_role;
create policy office_reads on public.stage_targets for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
create trigger audit after insert or update or delete on public.stage_targets
  for each row execute function private.write_audit();

-- p_targets: {"vendor_selected": 3, "installation_submitted": null}. A target equal to the scheme
-- version's own needs no row. Stages that are not named keep what they have.
create function public.save_stage_targets(p_scheme_code text, p_targets jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_version uuid;
  v_target record;
  v_stage public.scheme_stages;
  v_days int;
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can change the targets.' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_targets) is distinct from 'object' then
    raise exception 'Invalid targets' using errcode = 'invalid_parameter_value';
  end if;
  select id into v_version from public.scheme_versions
    where scheme_code = p_scheme_code and is_published order by version desc limit 1;
  for v_target in select key, value from jsonb_each(p_targets) loop
    select * into v_stage from public.scheme_stages where scheme_version_id = v_version and code = v_target.key;
    if v_stage.id is null or v_stage.due_from_stage is null then
      raise exception 'That stage cannot have a target.';
    end if;
    if v_target.value <> 'null' and v_target.value::text !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'A target for “%” needs whole days from 1 to 365.', v_stage.label;
    end if;
    v_days := (v_target.value #>> '{}')::int;
    if v_days > 365 then
      raise exception 'A target for “%” needs whole days from 1 to 365.', v_stage.label;
    end if;
    if v_days > v_stage.official_due_days then
      raise exception 'The target for “%” cannot be later than the official limit of % days.', v_stage.label, v_stage.official_due_days;
    end if;
    if v_days is not distinct from v_stage.internal_due_days then
      delete from public.stage_targets where org_id = v_org and stage_code = v_stage.code;
    else
      insert into public.stage_targets (org_id, stage_code, days) values (v_org, v_stage.code, v_days)
      on conflict (org_id, stage_code) do update set days = excluded.days
        where public.stage_targets.days is distinct from excluded.days;
    end if;
  end loop;
end $$;

-- application_attention belongs to monitoring and may have changed in an earlier migration. Everything
-- in it stays as it is, except that a target of the company comes before the target of the scheme version.
do $$
declare
  v_old text := pg_get_viewdef('public.application_attention'::regclass);
  v_new text := replace(v_old, 'st.internal_due_days',
    '(case when exists (select 1 from public.stage_targets g where g.org_id = l.org_id and g.stage_code = st.code)
       then (select g.days from public.stage_targets g where g.org_id = l.org_id and g.stage_code = st.code)
       else st.internal_due_days end)');
begin
  if v_old = v_new then
    raise exception 'application_attention does not read st.internal_due_days any more: add the company targets by hand';
  end if;
  execute 'create or replace view public.application_attention with (security_invoker = true) as ' || v_new;
end $$;

revoke all on function public.save_company_details(text, text, text), public.record_password_reset(uuid, boolean),
  public.save_stage_targets(text, jsonb) from public, anon;
grant execute on function public.save_company_details(text, text, text), public.record_password_reset(uuid, boolean),
  public.save_stage_targets(text, jsonb) to authenticated;
revoke all on function private.check_member_change() from public, anon, authenticated;
