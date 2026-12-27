-- C12: internal notes about a customer. Only adds objects; nothing existing changes.
-- Notes about one application stay in application_notes. These are for what concerns the person,
-- such as when to call, also before there is an application.

create table public.customer_notes (
  id uuid primary key,
  org_id uuid not null references public.organisations (id),
  customer_id uuid not null,
  body text not null check (length(trim(body)) between 2 and 2000),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id)
);
create index customer_notes_customer_idx on public.customer_notes (org_id, customer_id, created_at desc);

alter table public.customer_notes enable row level security;
create policy office_reads on public.customer_notes for select to authenticated
  using (org_id = (select private.current_org()) and (select private.is_office()));
revoke all on public.customer_notes from anon, authenticated;
grant select on public.customer_notes to authenticated, service_role;
-- A correction is a new note.
create trigger append_only before update or delete on public.customer_notes
  for each row execute function private.forbid_change();

-- The page chooses the id, so sending the same form twice saves one note.
create function public.add_customer_note(p_id uuid, p_customer_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.require_office();
begin
  if length(trim(coalesce(p_body, ''))) not between 2 and 2000 then
    raise exception 'Write a note of 2 to 2000 characters.';
  end if;
  if not exists (select 1 from public.customers where org_id = v_org and id = p_customer_id) then
    raise exception 'That customer was not found.';
  end if;
  insert into public.customer_notes (id, org_id, customer_id, body, created_by)
    values (p_id, v_org, p_customer_id, trim(p_body), auth.uid())
    on conflict (id) do nothing;
end $$;
revoke all on function public.add_customer_note(uuid, uuid, text) from public, anon;
grant execute on function public.add_customer_note(uuid, uuid, text) to authenticated;
