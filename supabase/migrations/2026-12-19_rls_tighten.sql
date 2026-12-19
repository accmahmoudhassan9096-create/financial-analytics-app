-- تضييق صلاحيات الجدول المالي: المدقق يقرأ ويضيف فقط، وإزالة سياسة anon المفتوحة.
-- شغّل هذا الملف في Supabase SQL Editor مرة واحدة (آمن للتكرار).

-- 1) المدقق: قراءة
drop policy if exists "Auditor Insert and Read Transactions" on public.financial_transactions;
drop policy if exists "Auditor Read Transactions" on public.financial_transactions;
create policy "Auditor Read Transactions"
on public.financial_transactions
for select
to authenticated
using (get_current_user_role() = 'auditor');

-- 2) المدقق: إضافة فقط (بدون تعديل أو حذف)
drop policy if exists "Auditor Insert Transactions" on public.financial_transactions;
create policy "Auditor Insert Transactions"
on public.financial_transactions
for insert
to authenticated
with check (get_current_user_role() = 'auditor');

-- 3) إزالة سياسة anon المفتوحة (FOR ALL USING(true))
drop policy if exists "Public Fallback Policy" on public.financial_transactions;

-- 4) تأكد إن anon ممنوع من الجداول
revoke all on public.financial_transactions from anon;
revoke all on public.user_profiles from anon;

-- 5) إزالة قراءة البروفايلات للزوار (anon)
drop policy if exists "Public can read profiles" on public.user_profiles;
