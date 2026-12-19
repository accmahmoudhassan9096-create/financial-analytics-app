-- قراءة سجل الرفعات السحابية (receipts) من واجهة المنصة للأدمن فقط.
-- شغّل هذا الملف في Supabase SQL Editor مرة واحدة (آمن للتكرار).

create or replace function public.list_analytics_receipts(p_limit integer default 50)
returns table (
  digest_short text,
  actor_email text,
  inserted integer,
  received_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select
    encode(r.digest, 'hex'),
    coalesce(p.email, ''),
    r.inserted,
    r.received_at
  from analytics_ingest.receipts r
  left join public.user_profiles p on p.id = r.actor
  where exists (
    select 1 from public.user_profiles me
    where me.id = auth.uid() and me.role = 'admin' and me.is_active is true
  )
  order by r.received_at desc
  limit least(coalesce(p_limit, 50), 200);
$$;

revoke all on function public.list_analytics_receipts(integer) from public, anon, authenticated;
grant execute on function public.list_analytics_receipts(integer) to authenticated;
