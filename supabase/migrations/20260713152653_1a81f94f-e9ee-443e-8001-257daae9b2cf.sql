
-- Lost & Found: contact + last seen
ALTER TABLE public.lost_found
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- Haversine-based nearby NGOs search (km)
CREATE OR REPLACE FUNCTION public.nearby_ngos(
  _lat double precision,
  _lng double precision,
  _radius_km double precision DEFAULT 25,
  _species text DEFAULT NULL,
  _q text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  name text,
  description text,
  species_support text[],
  city text,
  address text,
  latitude double precision,
  longitude double precision,
  phone text,
  email text,
  website text,
  hours text,
  distance_km double precision
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT n.id, n.name, n.description, n.species_support, n.city, n.address,
         n.latitude, n.longitude, n.phone, n.email, n.website, n.hours,
         (2 * 6371 * asin(sqrt(
           power(sin(radians((n.latitude - _lat)/2)), 2) +
           cos(radians(_lat)) * cos(radians(n.latitude)) *
           power(sin(radians((n.longitude - _lng)/2)), 2)
         )))::double precision AS distance_km
  FROM public.ngos n
  WHERE n.latitude IS NOT NULL AND n.longitude IS NOT NULL
    AND (_species IS NULL OR _species = ANY(n.species_support))
    AND (_q IS NULL OR (n.name || ' ' || COALESCE(n.city,'') || ' ' || COALESCE(n.description,'')) ILIKE '%' || _q || '%')
    AND (2 * 6371 * asin(sqrt(
           power(sin(radians((n.latitude - _lat)/2)), 2) +
           cos(radians(_lat)) * cos(radians(n.latitude)) *
           power(sin(radians((n.longitude - _lng)/2)), 2)
         ))) <= _radius_km
  ORDER BY distance_km ASC;
$$;

GRANT EXECUTE ON FUNCTION public.nearby_ngos(double precision, double precision, double precision, text, text) TO anon, authenticated;
