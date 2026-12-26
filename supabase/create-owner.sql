-- Creates an installer and links an existing sign-in account to it as the first owner.
-- First create the account: Authentication > Users > Add user, with "Auto confirm user" on.
-- Then change the three values below and run this once in the SQL editor.
do $$
declare
  v_email text := 'owner@example.com';
  v_owner_name text := 'Owner Name';
  v_company text := 'Company Name';
  v_user uuid;
  v_org uuid;
begin
  select id into v_user from auth.users where email = lower(trim(v_email));
  if v_user is null then
    raise exception 'No sign-in account for %. Add the user first.', v_email;
  end if;
  if exists (select 1 from public.profiles where id = v_user) then
    raise exception '% already belongs to an installer. Nothing was changed.', v_email;
  end if;
  insert into public.organisations (name) values (trim(v_company)) returning id into v_org;
  insert into public.profiles (id, org_id, full_name, email, role)
  values (v_user, v_org, trim(v_owner_name), lower(trim(v_email)), 'owner');
end $$;
