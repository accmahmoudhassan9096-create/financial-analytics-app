// Supabase Edge Function: send-report
// Sends a report as a formatted Arabic RTL HTML email via the Resend API.
//
// One-time setup (run once, in the Supabase dashboard / CLI):
//   1. Create a free Resend account and get an API key (https://resend.com/api-keys).
//   2. Deploy this function:  supabase functions deploy send-report
//   3. Add the two secrets in the Supabase dashboard (Edge Functions -> Secrets):
//        RESEND_API_KEY     (the Resend API key)
//        REPORT_FROM_EMAIL  (the verified sender address, e.g. reports@yourdomain.com)
//
// Request body: { to: string, subject: string, html: string }
// Response: { ok: true, id } on success, or { ok: false, error } with an HTTP error status.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("REPORT_FROM_EMAIL");
  if (!apiKey || !from) {
    return json(
      {
        ok: false,
        error: "missing_config",
        message: "RESEND_API_KEY or REPORT_FROM_EMAIL is not set on the Supabase project.",
      },
      500,
    );
  }

  let payload: { to?: unknown; subject?: unknown; html?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const to = typeof payload.to === "string" ? payload.to.trim() : "";
  const subject = typeof payload.subject === "string" ? payload.subject.trim() : "";
  const html = typeof payload.html === "string" ? payload.html : "";
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return json({ ok: false, error: "invalid_recipient" }, 400);
  }
  if (!subject || !html) {
    return json({ ok: false, error: "missing_content" }, 400);
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return json(
      { ok: false, error: "resend_error", detail: (data as { message?: string })?.message || res.statusText },
      502,
    );
  }
  return json({ ok: true, id: (data as { id?: string })?.id || null });
});
