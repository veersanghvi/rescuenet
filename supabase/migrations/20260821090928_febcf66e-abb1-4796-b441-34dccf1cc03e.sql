-- Revoke execute from public/anon/authenticated for all functions first
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Grant back only what is strictly necessary for the app to function

-- 1. Search/Directory (Public)
GRANT EXECUTE ON FUNCTION public.nearby_ngos(double precision, double precision, double precision, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO anon, authenticated, service_role;

-- 2. Auth/Roles (Internal/Authenticated)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;

-- 3. Abuse Reporting/Review (Authenticated only)
-- Note: verified_abuse_report has two overloads
GRANT EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) TO authenticated, service_role;

-- 4. Utility/Trigger functions (Service role only)
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.touch_updated_at() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_updated_at() TO service_role;

-- Special: handle_new_user is used by a trigger on auth.users, so it needs to be callable by the role that does the insert.
-- Usually, that's the postgres or service_role, but triggers run as the user doing the action.
-- Since it's on auth.users, it's fine for service_role/postgres.
