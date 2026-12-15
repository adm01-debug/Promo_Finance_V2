-- 20261214110000_copia_dispositivos_conhecidos_para_user_devices.sql
-- Login/segurança: o front passa a registrar e listar dispositivos em `user_devices`
-- (tem ip_address, location_country, first_seen_at e é a tabela referenciada por
-- `new_device_alerts.device_id` e por `is_known_device`). Até aqui o app gravava em
-- `dispositivos_conhecidos`, e o INSERT em `new_device_alerts` violava a FK (0 alertas
-- gravados com 14 dispositivos registrados).
--
-- Esta migration só COPIA os dispositivos já conhecidos (e o flag de confiança) para
-- `user_devices`, para que ninguém receba "novo dispositivo" por aparelho que já usava.
-- Idempotente (ON CONFLICT DO NOTHING na chave única user_id + fingerprint) e não
-- altera nem remove `dispositivos_conhecidos`. Sem DDL; RLS de `user_devices` já existe
-- (usuário só enxerga/gerencia os próprios dispositivos).
--
-- Aplicar ANTES de publicar o front desta PR.

-- Reprodutibilidade (replay do zero): em produção `user_devices` já tem estas colunas e a
-- chave única, mas nenhuma migration anterior as criava (a 20260825110000 cria a tabela só com
-- id/user_id/device_name/device_type/last_seen_at/created_at). Em produção tudo abaixo é no-op.
ALTER TABLE public.user_devices
  ADD COLUMN IF NOT EXISTS device_fingerprint text,
  ADD COLUMN IF NOT EXISTS ip_address inet,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS browser text,
  ADD COLUMN IF NOT EXISTS os text,
  ADD COLUMN IF NOT EXISTS is_trusted boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS first_seen_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS location_city text,
  ADD COLUMN IF NOT EXISTS location_country text;
CREATE UNIQUE INDEX IF NOT EXISTS user_devices_user_id_device_fingerprint_key
  ON public.user_devices (user_id, device_fingerprint);

INSERT INTO public.user_devices
  (user_id, device_fingerprint, user_agent, browser, os, device_name, is_trusted,
   first_seen_at, last_seen_at)
SELECT d.user_id,
       d.device_fingerprint,
       d.user_agent,
       d.browser,
       d.os,
       COALESCE(NULLIF(btrim(d.device_name), ''), concat_ws(' em ', d.browser, d.os)),
       COALESCE(d.is_trusted, false),
       COALESCE(d.last_login, d.last_seen_at, now()),
       COALESCE(d.last_seen_at, d.last_login, now())
FROM public.dispositivos_conhecidos d
WHERE d.user_id IS NOT NULL
  AND d.device_fingerprint IS NOT NULL
ON CONFLICT (user_id, device_fingerprint) DO NOTHING;
