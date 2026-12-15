-- Alinha os buckets de NF-e ao contrato verificado pelo prod-migrate.
--
-- O verificador pos-apply do .github/workflows/prod-migrate.yml exige:
--   * os 5 buckets esperados (financeiro, nfe-certificados, nfe-xml,
--     notas-fiscais-upload, relatorios-tributarios) privados (public=false);
--   * nfe-certificados: file_size_limit = 5 MiB e MIME PKCS#12/octet-stream;
--   * nfe-xml: file_size_limit = 50 MiB e MIME XML.
--
-- Esses buckets foram criados fora das migrations, entao o limite e o MIME
-- nunca ficaram versionados. Run 46220236550 falhou exatamente aqui
-- ("Buckets NF-e com drift de file_size_limit/allowed_mime_types em PROD"),
-- depois de o ledger ja estar em paridade.
--
-- Idempotente: cria se faltar, alinha a configuracao se ja existir. Nunca
-- torna bucket publico de volta nem mexe em conteudo.

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('nfe-certificados', 'nfe-certificados', false),
  ('nfe-xml', 'nfe-xml', false)
ON CONFLICT (id) DO NOTHING;

UPDATE storage.buckets
SET public = false
WHERE id IN ('nfe-certificados', 'nfe-xml')
  AND public IS DISTINCT FROM false;

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY[
      'application/pkcs12',
      'application/x-pkcs12',
      'application/octet-stream'
    ]::text[]
WHERE id = 'nfe-certificados';

UPDATE storage.buckets
SET file_size_limit = 52428800,
    allowed_mime_types = ARRAY['application/xml', 'text/xml']::text[]
WHERE id = 'nfe-xml';