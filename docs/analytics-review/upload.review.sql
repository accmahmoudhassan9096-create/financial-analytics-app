-- Review only; do not deploy before real 9050 login, isolated staging and approval.
-- Deliberately leaves existing rows and the direct-write fence in place.
begin;
set local lock_timeout = '5s';
-- The original SpreadsheetML export can exceed 100 characters in created_by.
-- Widen the column without truncating the export or changing existing values.
alter table public.financial_transactions alter column created_by type varchar(255);
create schema analytics_ingest;
revoke all on schema analytics_ingest from public, anon, authenticated;
create table analytics_ingest.receipts (
  digest bytea primary key,
  actor uuid not null,
  inserted integer not null check (inserted > 0),
  received_at timestamptz not null default now()
);
revoke all on analytics_ingest.receipts from public, anon, authenticated;

create index financial_transactions_ingest_identity on public.financial_transactions
  (btrim(branch_name),btrim(voucher_no),btrim(branch_seq));

create function public.submit_analytics_upload(p_rows jsonb)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog
as $$
declare
  actor_id uuid := auth.uid();
  n integer;
  batch_digest bytea;
  prior_count integer;
  inserted_count integer;
  permitted text[] := array['voucher_no','branch_name','branch_seq','txn_date','customer_id','customer_name','plate_number','action_type','operation_type','inflow','outflow','contract_no','payment_method','from_account','created_by','notes'];
begin
  if actor_id is null or not exists (
    select 1 from public.user_profiles p where p.id = actor_id and p.role = 'admin' and p.is_active is true
  ) then
    raise exception using errcode = '42501', message = 'Active analytics admin required';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    return jsonb_build_object('status','invalid_batch');
  end if;
  n := jsonb_array_length(p_rows);
  if n < 1 or n > 50000 or pg_column_size(p_rows) > 20971520 then
    return jsonb_build_object('status','batch_size');
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) j(v) where jsonb_typeof(v) <> 'object') then
    return jsonb_build_object('status','invalid_rows');
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) j(v) where
      (v - permitted) <> '{}'::jsonb or not (v ?& permitted)
      or exists (select 1 from jsonb_each(v) a(k,val) where jsonb_typeof(val) <> case when k in ('inflow','outflow') then 'number' else 'string' end)
      or v->>'txn_date' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$'
      or v->>'voucher_no' <> btrim(v->>'voucher_no') or btrim(v->>'voucher_no') = ''
      or v->>'branch_name' <> btrim(v->>'branch_name') or btrim(v->>'branch_name') = ''
      or v->>'branch_seq' <> btrim(v->>'branch_seq') or btrim(v->>'branch_seq') = ''
      or (v->>'inflow')::numeric <> round((v->>'inflow')::numeric,2)
      or (v->>'outflow')::numeric <> round((v->>'outflow')::numeric,2)
      or abs((v->>'inflow')::numeric) >= 10000000000000
      or abs((v->>'outflow')::numeric) >= 10000000000000
      or length(v->>'created_by') > 255
      or length(v->>'notes') > 10000) then
    return jsonb_build_object('status','invalid_rows');
  end if;

  -- Canonical multiset: independent of source row order and filename; retains multiplicity.
  select sha256(convert_to(jsonb_agg(v order by v)::text, 'UTF8')) into batch_digest
  from jsonb_array_elements(p_rows) j(v);
  -- Serialize imports. Existing dashboards are read-only. No direct insert grant should be added.
  perform pg_advisory_xact_lock(240101, 1);
  select r.inserted into prior_count from analytics_ingest.receipts r where r.digest = batch_digest;
  if found then
    return jsonb_build_object('status','already_saved','inserted',0,'original_count',prior_count);
  end if;

  -- A previously used branch/voucher/sequence requires review even if the
  -- imported dates disagree: the legacy client did not reliably preserve them.
  -- Repeated lines within one new voucher stay intact; never delete a row.
  if exists (
    select 1 from jsonb_populate_recordset(null::public.financial_transactions,p_rows) r
    join public.financial_transactions t on btrim(t.voucher_no) = r.voucher_no
      and btrim(t.branch_name) = r.branch_name and btrim(t.branch_seq) = r.branch_seq
  ) then
    return jsonb_build_object('status','overlap_needs_review','inserted',0);
  end if;

  insert into public.financial_transactions (
    voucher_no,branch_name,branch_seq,txn_date,sheet_date,customer_id,customer_name,plate_number,
    action_type,operation_type,financial_type,inflow,outflow,discount_amount,handover_amount,
    contract_no,payment_method,from_account,created_by,notes
  ) select voucher_no,branch_name,branch_seq,txn_date,(txn_date at time zone 'Asia/Riyadh')::date,
    customer_id,customer_name,plate_number,action_type,operation_type,
    case when inflow > 0 then 'إيرادات' when outflow > 0 then 'مصروفات' else 'قيد إداري' end,
    inflow,outflow,
    case when action_type like '%خصم%' or notes like '%خصم%' then
      coalesce(replace((regexp_match(notes,'بقيمة[[:space:]]*[(]?([0-9]+(?:,[0-9]{3})*(?:[.][0-9]{1,2})?)'))[1],',','')::numeric,outflow) else 0 end,
    case when action_type like '%إيداع نقدي%' or notes like '%تسليم%' then outflow else 0 end,
    contract_no,payment_method,from_account,created_by,notes
  from jsonb_populate_recordset(null::public.financial_transactions,p_rows);
  get diagnostics inserted_count = row_count;
  if inserted_count <> n then raise exception 'Unexpected insert count'; end if;
  insert into analytics_ingest.receipts (digest,actor,inserted) values (batch_digest,actor_id,inserted_count);
  return jsonb_build_object('status','saved','inserted',inserted_count);
end;
$$;
revoke all on function public.submit_analytics_upload(jsonb) from public, anon, authenticated;
grant execute on function public.submit_analytics_upload(jsonb) to authenticated;
commit;
