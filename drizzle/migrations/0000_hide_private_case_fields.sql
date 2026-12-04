REVOKE SELECT ON public.cases FROM anon, authenticated;
GRANT SELECT (id, species, description, location_text, latitude, longitude, photo_url, status, priority, assigned_to, created_at, updated_at) ON public.cases TO anon, authenticated;

REVOKE SELECT ON public.lost_found FROM anon, authenticated;
GRANT SELECT (id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at) ON public.lost_found TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.get_case_contact(_case_id uuid)
RETURNS TABLE(reporter_name text, reporter_contact text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.reporter_name, c.reporter_contact FROM public.cases c
  WHERE c.id = _case_id
    AND (public.has_role(auth.uid(), 'volunteer') OR public.has_role(auth.uid(), 'admin'));
$$;
REVOKE ALL ON FUNCTION private.get_case_contact(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.get_case_contact(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_case_contact(_case_id uuid)
RETURNS TABLE(reporter_name text, reporter_contact text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT * FROM private.get_case_contact(_case_id); $$;
REVOKE ALL ON FUNCTION public.get_case_contact(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_case_contact(uuid) TO authenticated;

DROP POLICY IF EXISTS "Anyone can report abuse" ON public.abuse_reports;
CREATE POLICY "Anyone can report abuse" ON public.abuse_reports FOR INSERT TO anon, authenticated
WITH CHECK (status = 'reported' AND verified_by IS NULL AND verified_at IS NULL AND reviewer_notes IS NULL);