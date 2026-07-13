
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;

-- Storage: anyone can upload to case-photos; anyone can read (bucket is private, needs signed URL)
CREATE POLICY "case photos upload" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'case-photos');
CREATE POLICY "case photos read" ON storage.objects FOR SELECT
  USING (bucket_id = 'case-photos');
