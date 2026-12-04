-- 1. Token-verified status update for Lost & Found original posters
CREATE OR REPLACE FUNCTION public.update_lost_found_by_token(
  _id uuid,
  _token text,
  _status public.lf_status
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.lost_found
  SET status = _status
  WHERE id = _id
    AND post_token = _token;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.update_lost_found_by_token(uuid, text, public.lf_status) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_lost_found_by_token(uuid, text, public.lf_status) TO anon, authenticated, service_role;

-- 2. Spatial-temporal duplicate case check (same species within radius_km in last N minutes)
CREATE OR REPLACE FUNCTION public.find_nearby_recent_cases(
  _species text,
  _lat double precision,
  _lng double precision,
  _radius_km double precision DEFAULT 0.25,
  _minutes integer DEFAULT 30
)
RETURNS TABLE (
  id uuid,
  species text,
  location_text text,
  status public.case_status,
  created_at timestamptz,
  distance_km double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.species,
    c.location_text,
    c.status,
    c.created_at,
    (2 * 6371 * asin(sqrt(
      power(sin(radians((c.latitude - _lat) / 2)), 2) +
      cos(radians(_lat)) * cos(radians(c.latitude)) *
      power(sin(radians((c.longitude - _lng) / 2)), 2)
    )))::double precision AS distance_km
  FROM public.cases c
  WHERE c.latitude IS NOT NULL
    AND c.longitude IS NOT NULL
    AND lower(c.species) = lower(_species)
    AND c.status IN ('reported', 'assigned', 'in_progress')
    AND c.created_at >= now() - make_interval(mins => _minutes)
    AND (2 * 6371 * asin(sqrt(
      power(sin(radians((c.latitude - _lat) / 2)), 2) +
      cos(radians(_lat)) * cos(radians(c.latitude)) *
      power(sin(radians((c.longitude - _lng) / 2)), 2)
    ))) <= _radius_km
  ORDER BY distance_km ASC
  LIMIT 3;
$$;

REVOKE ALL ON FUNCTION public.find_nearby_recent_cases(text, double precision, double precision, double precision, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_nearby_recent_cases(text, double precision, double precision, double precision, integer) TO anon, authenticated, service_role;
