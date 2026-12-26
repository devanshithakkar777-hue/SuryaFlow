-- Access rules. Everything is denied unless granted here. Each later module adds the write
-- paths it needs in its own migration, normally as a function that checks role and state.

-- ---------------------------------------------------------------------------
-- Who is calling
-- ---------------------------------------------------------------------------
-- security definer so that policies on profiles do not recurse. A deactivated member gets
-- null, which matches no row anywhere.

create function private.current_org() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = (select auth.uid()) and is_active
$$;

create function private.current_staff_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and is_active
$$;

create function private.is_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_staff_role() in ('owner', 'office_admin', 'coordinator'), false)
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.current_org(), private.current_staff_role(), private.is_office() to authenticated;

-- ---------------------------------------------------------------------------
-- Audit and append-only history
-- ---------------------------------------------------------------------------

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  current_row jsonb := coalesce(new_row, old_row);
begin
  if tg_op = 'UPDATE' then
    if old_row = new_row then
      return new;
    end if;
    -- Keep only the columns that changed.
    select jsonb_object_agg(o.key, o.value) into old_row
      from jsonb_each(old_row) o where o.value is distinct from new_row -> o.key;
    select jsonb_object_agg(n.key, n.value) into new_row
      from jsonb_each(new_row) n where n.value is distinct from to_jsonb(old) -> n.key;
  end if;

  insert into public.audit_log (org_id, actor_id, action, entity, entity_id, application_id, before, after)
  values (
    coalesce(current_row ->> 'org_id', current_row ->> 'id')::uuid,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    (current_row ->> 'id')::uuid,
    case when tg_table_name = 'applications' then (current_row ->> 'id')::uuid
         else (current_row ->> 'application_id')::uuid end,
    old_row,
    new_row
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'organisations', 'profiles', 'customers', 'applications', 'tasks', 'documents',
    'extracted_fields', 'findings', 'stage_events', 'scheme_intake_status'
  ] loop
    execute format(
      'create trigger audit after insert or update or delete on public.%I
         for each row execute function private.write_audit()', t);
  end loop;
end $$;

-- Applies to every role, including the server's secret key.
create function private.forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'restrict_violation';
end $$;

create trigger append_only before update or delete on public.stage_events
  for each row execute function private.forbid_change();
create trigger append_only before update or delete on public.audit_log
  for each row execute function private.forbid_change();
create trigger append_only before update or delete on public.scheme_intake_status
  for each row execute function private.forbid_change();

-- A published scheme version is frozen: a rule change is a new version.
create function private.forbid_published_change() returns trigger
language plpgsql set search_path = '' as $$
declare version_id uuid;
begin
  if tg_table_name = 'scheme_versions' then
    if old.is_published then
      raise exception 'Published scheme versions cannot be changed' using errcode = 'restrict_violation';
    end if;
  else
    version_id := case when tg_op = 'DELETE' then old.scheme_version_id else new.scheme_version_id end;
    if exists (select 1 from public.scheme_versions v
               where v.is_published
                 and (v.id = version_id or (tg_op = 'UPDATE' and v.id = old.scheme_version_id))) then
      raise exception 'Published scheme versions cannot be changed' using errcode = 'restrict_violation';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger frozen before update or delete on public.scheme_versions
  for each row execute function private.forbid_published_change();
create trigger frozen before insert or update or delete on public.scheme_stages
  for each row execute function private.forbid_published_change();
create trigger frozen before insert or update or delete on public.scheme_document_requirements
  for each row execute function private.forbid_published_change();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger touch before update on public.customers for each row execute function private.touch_updated_at();
create trigger touch before update on public.applications for each row execute function private.touch_updated_at();
create trigger touch before update on public.tasks for each row execute function private.touch_updated_at();

-- An installer must always keep one active owner, or nobody could manage the team.
create function private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.is_active and (new.role <> 'owner' or not new.is_active) then
    -- Serialise owner changes per installer so two simultaneous changes cannot both pass.
    perform 1 from public.organisations where id = old.org_id for update;
    if not exists (select 1 from public.profiles
                   where org_id = old.org_id and id <> old.id and role = 'owner' and is_active) then
      raise exception 'At least one active owner is required' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger keep_an_owner before update on public.profiles
  for each row execute function private.keep_an_owner();

-- ---------------------------------------------------------------------------
-- Grants and row-level security
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
revoke truncate on all tables in schema public from anon, authenticated, service_role;
grant usage, select on all sequences in schema public to service_role;

-- Shared reference data: any signed-in, active member.
create policy read_reference on public.utilities for select to authenticated
  using ((select private.current_org()) is not null);
create policy read_reference on public.document_types for select to authenticated
  using ((select private.current_org()) is not null);
create policy read_reference on public.schemes for select to authenticated
  using ((select private.current_org()) is not null);
create policy read_reference on public.scheme_versions for select to authenticated
  using ((select private.current_org()) is not null);
create policy read_reference on public.scheme_stages for select to authenticated
  using ((select private.current_org()) is not null);
create policy read_reference on public.scheme_document_requirements for select to authenticated
  using ((select private.current_org()) is not null);

create policy read_own_org on public.organisations for select to authenticated
  using (id = (select private.current_org()));

-- Field members see only their own profile; office members see the team.
create policy read_profiles on public.profiles for select to authenticated
  using (org_id = (select private.current_org()) and ((select private.is_office()) or id = (select auth.uid())));
create policy owner_updates_profiles on public.profiles for update to authenticated
  using (org_id = (select private.current_org()) and (select private.current_staff_role()) = 'owner')
  with check (org_id = (select private.current_org()) and (select private.current_staff_role()) = 'owner');
grant update (full_name, role, is_active) on public.profiles to authenticated;

-- Office-only operational data. Field members reach site details through a narrow function
-- added with the field module, never through these tables.
do $$
declare t text;
begin
  foreach t in array array[
    'scheme_intake_status', 'customers', 'applications', 'extraction_runs',
    'extracted_fields', 'findings', 'stage_events', 'benchmark_trials'
  ] loop
    execute format(
      'create policy office_reads on public.%I for select to authenticated
         using (org_id = (select private.current_org()) and (select private.is_office()))', t);
  end loop;
end $$;

create policy read_tasks on public.tasks for select to authenticated
  using (org_id = (select private.current_org())
         and ((select private.is_office()) or assignee_id = (select auth.uid())));

create policy read_documents on public.documents for select to authenticated
  using (org_id = (select private.current_org())
         and ((select private.is_office()) or uploaded_by = (select auth.uid())));

create policy read_audit on public.audit_log for select to authenticated
  using (org_id = (select private.current_org())
         and ((select private.current_staff_role()) = 'owner'
              or ((select private.is_office()) and application_id is not null)));

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
-- Private bucket with no policies: browsers can only use short-lived signed URLs that the
-- server issues after checking the caller's access to the application or document row.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
