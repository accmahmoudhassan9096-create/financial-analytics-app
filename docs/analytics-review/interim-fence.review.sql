-- Narrow interim containment, for review pending explicit approval. Only analytics project.
BEGIN;
SET LOCAL lock_timeout = '5s';
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.financial_transactions FROM authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  INSERT INTO public.user_profiles(id,email,full_name,role,is_active)
  VALUES(new.id,new.email,left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''),split_part(new.email,'@',1)),150),'viewer',false)
  ON CONFLICT(id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_profiles p JOIN auth.users u ON p.id=u.id WHERE lower(u.email)='verified-owner@example.invalid' AND p.role='admin' AND p.is_active) THEN
    RAISE EXCEPTION '9050 active administrator not found';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) AS r(role_name) CROSS JOIN unnest(ARRAY['INSERT','UPDATE','DELETE','TRUNCATE']) AS p(privilege_name) WHERE has_table_privilege(r.role_name,'public.financial_transactions',p.privilege_name)) THEN
    RAISE EXCEPTION 'Direct mutation grant still present; nothing applied';
  END IF;
  IF NOT (has_table_privilege('anon','public.financial_transactions','SELECT') AND has_table_privilege('authenticated','public.financial_transactions','SELECT')) THEN
    RAISE EXCEPTION 'Read grants unexpectedly differ; nothing applied';
  END IF;
END;
$$;
COMMIT;
