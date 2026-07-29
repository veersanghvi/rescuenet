
REVOKE SELECT ON public.cases FROM anon;
GRANT SELECT (id, species, description, location_text, latitude, longitude, photo_url, status, priority, created_at, updated_at) ON public.cases TO anon;
GRANT SELECT ON public.cases TO authenticated;

REVOKE SELECT ON public.lost_found FROM anon;
GRANT SELECT (id, post_type, species, description, location_text, photo_url, status, last_seen_at, created_at) ON public.lost_found TO anon;
GRANT SELECT ON public.lost_found TO authenticated;

CREATE OR REPLACE FUNCTION public.get_case_by_token(_token text)
RETURNS SETOF public.cases
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.cases WHERE reporter_token = _token LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_case_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_case_by_token(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_lost_found_by_token(_token text)
RETURNS SETOF public.lost_found
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.lost_found WHERE post_token = _token LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_lost_found_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_lost_found_by_token(text) TO anon, authenticated;

DROP POLICY IF EXISTS "case photos anyone upload" ON storage.objects;
DROP POLICY IF EXISTS "case photos public read" ON storage.objects;
DROP POLICY IF EXISTS "case photos read" ON storage.objects;
DROP POLICY IF EXISTS "case photos upload" ON storage.objects;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "anyone create case" ON public.cases;
CREATE POLICY "anyone create case" ON public.cases
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'reported' AND assigned_to IS NULL);

DROP POLICY IF EXISTS "anyone create lf" ON public.lost_found;
CREATE POLICY "anyone create lf" ON public.lost_found
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'open');
