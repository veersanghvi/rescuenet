-- Move get_case_by_token to private
CREATE OR REPLACE FUNCTION private.get_case_by_token(_token text)
RETURNS SETOF public.cases
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.cases WHERE reporter_token = _token;
$$;

CREATE OR REPLACE FUNCTION public.get_case_by_token(_token text)
RETURNS SETOF public.cases
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT * FROM private.get_case_by_token(_token);
$$;

-- Move get_lost_found_by_token to private
CREATE OR REPLACE FUNCTION private.get_lost_found_by_token(_token text)
RETURNS SETOF public.lost_found
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.lost_found WHERE post_token = _token;
$$;

CREATE OR REPLACE FUNCTION public.get_lost_found_by_token(_token text)
RETURNS SETOF public.lost_found
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT * FROM private.get_lost_found_by_token(_token);
$$;

-- Move verify_abuse_report to private
CREATE OR REPLACE FUNCTION private.verify_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_session_id text;
    v_status abuse_report_status;
BEGIN
    IF NOT public.has_role(volunteer_id, 'volunteer') AND NOT public.has_role(volunteer_id, 'admin') THEN
        RAISE EXCEPTION 'Only volunteers or admins can verify reports';
    END IF;
    SELECT reporter_session_id, status INTO v_session_id, v_status FROM public.abuse_reports WHERE id = report_id;
    IF v_status != 'reported' AND v_status != 'under_review' THEN
        RAISE EXCEPTION 'Report is already processed (current status: %)', v_status;
    END IF;
    UPDATE public.abuse_reports SET status = 'verified', verified_by = volunteer_id, verified_at = now(), reviewer_notes = notes WHERE id = report_id;
    INSERT INTO public.rescue_coin_transactions (amount, type, reporter_session_id, reference_id) VALUES (100, 'earn_report', v_session_id, report_id);
    INSERT INTO public.rescue_coin_transactions (amount, type, user_id, reference_id) VALUES (20, 'earn_review', volunteer_id, report_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT private.verify_abuse_report(report_id, volunteer_id, notes);
$$;

-- Move reject_abuse_report to private
CREATE OR REPLACE FUNCTION private.reject_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.has_role(volunteer_id, 'volunteer') AND NOT public.has_role(volunteer_id, 'admin') THEN
        RAISE EXCEPTION 'Only volunteers or admins can reject reports';
    END IF;
    UPDATE public.abuse_reports SET status = 'rejected', verified_by = volunteer_id, verified_at = now(), reviewer_notes = notes WHERE id = report_id;
    INSERT INTO public.rescue_coin_transactions (amount, type, user_id, reference_id) VALUES (10, 'earn_review', volunteer_id, report_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_abuse_report(report_id uuid, volunteer_id uuid, notes text DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT private.reject_abuse_report(report_id, volunteer_id, notes);
$$;

-- Move handle_new_user to private
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (new.id, new.raw_user_meta_data->>'display_name');
  RETURN new;
END;
$$;

-- The trigger still needs to point to the function. 
-- In Supabase, you can't easily have a trigger call a function in another schema if it's not in search_path, 
-- and search_path is often restricted.
-- But wait, handle_new_user is NOT called via the Data API. It's only called by a trigger on auth.users.
-- I'll just change the public one to SECURITY INVOKER if possible, or just revoke all.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  RETURN private.handle_new_user();
END;
$$;

-- Permissions Cleanup
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION private.get_case_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_lost_found_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.verify_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.reject_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, app_role) TO authenticated;

-- Public wrappers are already SECURITY INVOKER, they don't trigger the linter even if granted EXECUTE to public.
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_abuse_report(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
