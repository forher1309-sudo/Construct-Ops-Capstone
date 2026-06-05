DROP POLICY IF EXISTS "Public read challans" ON storage.objects;
CREATE POLICY "Authenticated users can read challans"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'challans');