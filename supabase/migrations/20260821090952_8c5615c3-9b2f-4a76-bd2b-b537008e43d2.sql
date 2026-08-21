-- Drop old overloads to avoid confusion and linter issues
DROP FUNCTION IF EXISTS public.verify_abuse_report(uuid, uuid);

-- Re-verify permissions for all SD functions
REVOKE ALL ON FUNCTION public.verify_abuse_report(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_abuse_report(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_case_by_token(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_lost_found_by_token(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Grant only what's needed
GRANT EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO anon, authenticated, service_role;

-- handle_new_user should NOT be executable by authenticated or anon
-- Trigger functions only need to be executable by the owner or service_role in most Supabase setups
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
