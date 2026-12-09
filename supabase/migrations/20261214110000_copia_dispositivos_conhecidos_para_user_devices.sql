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
