-- Add a read-only summary. SECURITY INVOKER preserves existing row permissions.
begin;
create function public.analytics_compare_sheet_days(p_from date,p_to date,p_branches text[] default null)
returns table(sheet_date date, movement_count text, received_cents text, paid_cents text, invalid_amounts boolean)
language sql stable security invoker set search_path=pg_catalog as $$
  select t.sheet_date,count(*)::text,(sum(t.inflow)*100)::bigint::text,(sum(t.outflow)*100)::bigint::text,
         bool_or(t.inflow is null or t.outflow is null)
  from public.financial_transactions t
  where p_from is not null and p_to is not null and p_to-p_from between 0 and 61
    and t.sheet_date between p_from and p_to
    and (p_branches is null or (cardinality(p_branches) between 1 and 100 and t.branch_name=any(p_branches)))
  group by t.sheet_date order by t.sheet_date;
$$;
revoke all on function public.analytics_compare_sheet_days(date,date,text[]) from public,anon,authenticated;
grant execute on function public.analytics_compare_sheet_days(date,date,text[]) to authenticated;
commit;
