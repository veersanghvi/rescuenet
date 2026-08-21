-- Fix missing search_path for handle_updated_at
ALTER FUNCTION public.handle_updated_at() SET search_path = public;

-- Revoke execute from public for all security definer functions to be safe
REVOKE EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) FROM public;
REVOKE EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) FROM public;
REVOKE EXECUTE ON FUNCTION public.get_case_by_token(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.get_lost_found_by_token(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public;

-- Ensure service_role can always execute
GRANT EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- Authenticated users need these for specific features
GRANT EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

-- Public (anon) needs these for the reporting/tracking flow
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO authenticated;
