-- Review only. Do not run until the 9050 owner successfully signs in with their new app password
-- and the exact password sign-in is confirmed in the provider audit and app read view.
begin;
set local lock_timeout = '5s';
do $$
begin
  if not exists (
    select 1 from auth.users u join public.user_profiles p on p.id=u.id
    where u.id='00000000-0000-0000-0000-000000000000'::uuid
      and lower(u.email)='verified-owner@example.invalid'
      and u.last_sign_in_at > 'infinity'::timestamptz -- Replace sentinel with cutover start time only after verification.
      and p.role='admin' and p.is_active is true
  ) then raise exception 'Verified 9050 app sign-in is required'; end if;
end $$;

alter table public.financial_transactions enable row level security;
alter table public.user_profiles enable row level security;
-- Replace broad policies deliberately. Test the resulting policy set on an isolated database first.
do $$ declare p record;
begin
  for p in select tablename,policyname from pg_policies where schemaname='public' and tablename in ('financial_transactions','user_profiles') loop
    execute format('drop policy %I on public.%I',p.policyname,p.tablename);
  end loop;
end $$;
revoke all on public.financial_transactions, public.user_profiles from public, anon, authenticated;
grant select on public.financial_transactions, public.user_profiles to authenticated;
create policy analytics_read_own_profile on public.user_profiles for select to authenticated using (id=(select auth.uid()));
create policy analytics_read_financial_transactions on public.financial_transactions for select to authenticated using (
  exists (select 1 from public.user_profiles p where p.id=(select auth.uid()) and p.is_active is true and (
    p.role in ('admin','auditor') or
    (p.role in ('viewer','operations') and nullif(p.allowed_branch,'') is not null and p.allowed_branch=financial_transactions.branch_name)
  ))
);
-- Signup metadata may supply a name, never a role. This changes future signups only.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  insert into public.user_profiles(id,email,full_name,role,is_active)
  values(new.id,new.email,left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''),split_part(new.email,'@',1)),150),'viewer',false)
  on conflict(id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
-- Any client-side user management must remain disabled until separately replaced.
commit;
