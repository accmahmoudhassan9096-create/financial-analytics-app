// Edge Function: admin-users
// إدارة حسابات الدخول (إنشاء مستخدم / إعادة تعيين كلمة المرور) للأدمن فقط.
// مفتاح service_role بيقعد هنا على السيرفر ولا يوصل للمتصفح أبدًا.
//
// النشر:
//   supabase functions deploy admin-users
// (SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY و SUPABASE_ANON_KEY متاحين تلقائيًا للدالة)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    if (!url || !serviceKey || !anonKey || !token) return json(401, { error: 'unauthorized' });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: who, error: whoErr } = await caller.auth.getUser(token);
    if (whoErr || !who?.user) return json(401, { error: 'unauthorized' });

    const { data: profile } = await admin.from('user_profiles').select('role,is_active').eq('id', who.user.id).single();
    if (!profile || profile.role !== 'admin' || !profile.is_active) return json(403, { error: 'admin required' });

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const action = String((body as any).action || '');

    if (action === 'create') {
      const email = String((body as any).email || '').trim().toLowerCase();
      const password = String((body as any).password || '');
      const fullName = String((body as any).full_name || '').trim();
      const role = String((body as any).role || 'viewer');
      const branch = (body as any).branch ? String((body as any).branch).trim() : null;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return json(400, { error: 'invalid input' });
      if (!['admin', 'auditor', 'operations', 'viewer'].includes(role)) return json(400, { error: 'invalid role' });
      if (['viewer', 'operations'].includes(role) && !branch) return json(400, { error: 'branch required' });

      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: fullName || email.split('@')[0] }
      });
      if (createErr || !created?.user) return json(400, { error: createErr?.message || 'create failed' });

      const { error: profileErr } = await admin.from('user_profiles').upsert({
        id: created.user.id, email, full_name: fullName || email.split('@')[0], role, allowed_branch: branch, is_active: true
      });
      if (profileErr) return json(500, { error: profileErr.message });
      return json(200, { ok: true, id: created.user.id });
    }

    if (action === 'reset_password') {
      const id = String((body as any).id || '');
      const password = String((body as any).password || '');
      if (!/^[0-9a-f-]{36}$/i.test(id) || password.length < 8) return json(400, { error: 'invalid input' });
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) return json(400, { error: error.message });
      return json(200, { ok: true });
    }

    return json(400, { error: 'unknown action' });
  } catch (e) {
    return json(500, { error: String((e as Error)?.message || e) });
  }
});
