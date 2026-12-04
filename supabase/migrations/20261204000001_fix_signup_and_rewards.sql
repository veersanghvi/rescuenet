-- Fix signup trigger broken in 20260821091117 (a trigger function cannot be called via RETURN private.handle_new_user())
-- and restore default 'user' role assignment + full_name/display_name fallback.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
      NEW.email
    )
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- Ensure volunteer/admin case contact lookup exists
CREATE OR REPLACE FUNCTION public.get_case_contact(_case_id uuid)
RETURNS TABLE (reporter_name text, reporter_contact text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.reporter_name, c.reporter_contact
  FROM public.cases c
  WHERE c.id = _case_id
    AND (public.has_role(auth.uid(), 'volunteer') OR public.has_role(auth.uid(), 'admin'))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_case_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_case_contact(uuid) TO authenticated, service_role;
