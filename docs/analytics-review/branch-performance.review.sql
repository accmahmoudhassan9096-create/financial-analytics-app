-- Review only. No table, grant, policy, or financial-row changes.
-- The caller's existing SELECT policies on financial_transactions still apply.
begin;
create function public.analytics_branch_sheet_days(p_from date, p_to date)
returns table (
  sheet_date date, branch_name text, movement_count text, received_cents text,
  paid_cents text, invalid_amounts boolean, positive_discount_cents text,
  positive_discount_rows text, unclear_discount_rows text, missing_contract_ids text
)
language sql stable security invoker set search_path=pg_catalog as $$
  select t.sheet_date, nullif(btrim(t.branch_name),''), count(*)::text,
         (sum(t.inflow)*100)::bigint::text, (sum(t.outflow)*100)::bigint::text,
         bool_or(t.inflow is null or t.outflow is null),
         (coalesce(sum(t.discount_amount) filter (where t.discount_amount>0),0)*100)::bigint::text,
         count(*) filter (where t.discount_amount>0)::text,
         count(*) filter (where btrim(t.action_type) in ('سند خصم','خصم') and coalesce(t.discount_amount,0)<=0)::text,
         count(*) filter (where translate(btrim(t.action_type),'أإآ','ااا') in ('مقدم عقد','فتح عقد','عقد جديد','تصفية عقد','اغلاق عقد','تمديد عقد','تجديد عقد') and coalesce(btrim(t.contract_no),'') in ('','-'))::text
  from public.financial_transactions t
  where p_from is not null and p_to is not null and p_to-p_from between 0 and 30
    and t.sheet_date between p_from and p_to
  group by t.sheet_date, nullif(btrim(t.branch_name),'') order by 1,2;
$$;
create function public.analytics_branch_contract_counts(p_from date, p_to date)
returns table (branch_name text, opened text, closed text, extended text)
language sql stable security invoker set search_path=pg_catalog as $$
  select nullif(btrim(t.branch_name),''),
  count(distinct btrim(t.contract_no)) filter (where translate(btrim(t.action_type),'أإآ','ااا') in ('مقدم عقد','فتح عقد','عقد جديد'))::text,
  count(distinct btrim(t.contract_no)) filter (where translate(btrim(t.action_type),'أإآ','ااا') in ('تصفية عقد','اغلاق عقد'))::text,
  count(distinct btrim(t.contract_no)) filter (where translate(btrim(t.action_type),'أإآ','ااا') in ('تمديد عقد','تجديد عقد'))::text
  from public.financial_transactions t
  where p_from is not null and p_to is not null and p_to-p_from between 0 and 30
    and t.sheet_date between p_from and p_to
    and coalesce(btrim(t.contract_no),'') not in ('','-')
  group by nullif(btrim(t.branch_name),'') order by 1;
$$;
revoke all on function public.analytics_branch_sheet_days(date,date), public.analytics_branch_contract_counts(date,date) from public,anon,authenticated;
grant execute on function public.analytics_branch_sheet_days(date,date), public.analytics_branch_contract_counts(date,date) to authenticated;
commit;
