-- سجل تدقيق لأحداث المنصة الحساسة (تعديل المستخدمين، الحذف، الرفع).
-- شغّل هذا الملف في Supabase SQL Editor مرة واحدة (آمن للتكرار).

create table if not exists public.audit_log (
  id bigserial primary key,
  actor uuid default auth.uid() references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_created on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;

-- الأدمن فقط يقرأ السجل
drop policy if exists "Audit admin read" on public.audit_log;
create policy "Audit admin read" on public.audit_log
  for select to authenticated
  using (get_current_user_role() = 'admin');

-- أي مستخدم مسجل يضيف حدث باسمه فقط
drop policy if exists "Audit authenticated insert" on public.audit_log;
create policy "Audit authenticated insert" on public.audit_log
  for insert to authenticated
  with check (actor = auth.uid());

-- ممنوع التعديل أو الحذف: لا توجد سياسات update/delete
revoke all on public.audit_log from anon;
