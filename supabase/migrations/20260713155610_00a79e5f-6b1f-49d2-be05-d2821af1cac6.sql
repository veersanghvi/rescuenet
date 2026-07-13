ALTER PUBLICATION supabase_realtime ADD TABLE public.cases;
ALTER PUBLICATION supabase_realtime ADD TABLE public.case_updates;
ALTER TABLE public.cases REPLICA IDENTITY FULL;
ALTER TABLE public.case_updates REPLICA IDENTITY FULL;
ALTER TABLE public.ngos ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false;
-- Mark seeded NGOs as verified (all currently-seeded ones from the trusted list)
UPDATE public.ngos SET verified = true;