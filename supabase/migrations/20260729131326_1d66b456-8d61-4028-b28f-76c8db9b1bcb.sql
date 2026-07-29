
REVOKE SELECT ON public.lost_found FROM anon;
GRANT SELECT (id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at) ON public.lost_found TO anon;
