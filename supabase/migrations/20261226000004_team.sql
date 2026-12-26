-- Module 1 write path: an owner adds a team member. The server first creates the sign-in
-- account; this function links it to the owner's installer, so the audit log names the owner.

create function public.add_team_member(p_user_id uuid, p_full_name text, p_role public.staff_role)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org();
  v_email text;
begin
  if private.current_staff_role() is distinct from 'owner' then
    raise exception 'Only an owner can add team members' using errcode = 'insufficient_privilege';
  end if;

  select email into v_email from auth.users where id = p_user_id;
  if v_email is null then
    raise exception 'Sign-in account not found' using errcode = 'no_data_found';
  end if;

  -- The primary key rejects an account that already belongs to an installer.
  insert into public.profiles (id, org_id, full_name, email, role)
  values (p_user_id, v_org, trim(p_full_name), v_email, p_role);
end $$;

revoke all on function public.add_team_member(uuid, text, public.staff_role) from public, anon;
grant execute on function public.add_team_member(uuid, text, public.staff_role) to authenticated;
