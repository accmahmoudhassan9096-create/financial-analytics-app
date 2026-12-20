-- فهارس مركبة لتسريع مزامنة الفترات والترقيم (pagination) على جدول الحركات.
-- شغّل هذا الملف في Supabase SQL Editor مرة واحدة (آمن للتكرار).

create index if not exists idx_ft_sheet_id on public.financial_transactions (sheet_date, id);
create index if not exists idx_ft_branch_sheet on public.financial_transactions (branch_name, sheet_date);
create index if not exists idx_ft_txn_id on public.financial_transactions (txn_date, id);
