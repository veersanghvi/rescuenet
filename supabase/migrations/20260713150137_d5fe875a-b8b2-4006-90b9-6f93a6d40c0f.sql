
-- ENUMS
CREATE TYPE public.app_role AS ENUM ('admin','volunteer','user');
CREATE TYPE public.case_status AS ENUM ('reported','assigned','in_progress','rescued','closed','cancelled');
CREATE TYPE public.case_priority AS ENUM ('low','medium','high','critical');
CREATE TYPE public.lf_type AS ENUM ('lost','found');
CREATE TYPE public.lf_status AS ENUM ('open','reunited','closed');

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles self read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles self upsert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles self update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- USER ROLES
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "roles self read" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

-- Trigger: profile + default role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- CASES
CREATE TABLE public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(12), 'hex'),
  reporter_name TEXT,
  reporter_contact TEXT,
  species TEXT NOT NULL,
  description TEXT NOT NULL,
  location_text TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  photo_url TEXT,
  status public.case_status NOT NULL DEFAULT 'reported',
  priority public.case_priority NOT NULL DEFAULT 'medium',
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX cases_status_idx ON public.cases(status);
CREATE INDEX cases_created_idx ON public.cases(created_at DESC);
GRANT SELECT ON public.cases TO anon;
GRANT INSERT ON public.cases TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cases TO authenticated;
GRANT ALL ON public.cases TO service_role;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
-- Anyone can create a case
CREATE POLICY "anyone create case" ON public.cases FOR INSERT TO anon, authenticated WITH CHECK (true);
-- Anyone can list cases (public transparency)
CREATE POLICY "anyone read cases" ON public.cases FOR SELECT TO anon, authenticated USING (true);
-- Volunteers/admins can update
CREATE POLICY "volunteers update cases" ON public.cases FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'volunteer') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins delete cases" ON public.cases FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

-- CASE UPDATES
CREATE TABLE public.case_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT,
  message TEXT NOT NULL,
  new_status public.case_status,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX case_updates_case_idx ON public.case_updates(case_id, created_at DESC);
GRANT SELECT ON public.case_updates TO anon;
GRANT SELECT, INSERT ON public.case_updates TO authenticated;
GRANT ALL ON public.case_updates TO service_role;
ALTER TABLE public.case_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone read updates" ON public.case_updates FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "volunteers add updates" ON public.case_updates FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'volunteer') OR public.has_role(auth.uid(),'admin'));

-- NGOs
CREATE TABLE public.ngos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  species_support TEXT[] NOT NULL DEFAULT '{}',
  city TEXT NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  phone TEXT,
  email TEXT,
  website TEXT,
  hours TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ngos_city_idx ON public.ngos(city);
GRANT SELECT ON public.ngos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ngos TO authenticated;
GRANT ALL ON public.ngos TO service_role;
ALTER TABLE public.ngos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read ngos" ON public.ngos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage ngos" ON public.ngos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- LOST & FOUND
CREATE TABLE public.lost_found (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(12), 'hex'),
  post_type public.lf_type NOT NULL,
  species TEXT NOT NULL,
  description TEXT NOT NULL,
  location_text TEXT NOT NULL,
  contact TEXT NOT NULL,
  photo_url TEXT,
  status public.lf_status NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX lf_type_status_idx ON public.lost_found(post_type, status);
GRANT SELECT, INSERT ON public.lost_found TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lost_found TO authenticated;
GRANT ALL ON public.lost_found TO service_role;
ALTER TABLE public.lost_found ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone read lf" ON public.lost_found FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone create lf" ON public.lost_found FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "volunteers update lf" ON public.lost_found FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'volunteer') OR public.has_role(auth.uid(),'admin'));

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS TRIGGER
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER cases_touch BEFORE UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Storage policies for case-photos (public bucket)
CREATE POLICY "case photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'case-photos');
CREATE POLICY "case photos anyone upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'case-photos');
