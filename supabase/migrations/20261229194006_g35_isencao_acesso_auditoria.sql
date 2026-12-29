-- Gate #35 — `acesso_auditoria` é trilha de auditoria permanente, sem expurgo.
--
-- A tabela nasceu no kit de acessos (20261226240000) sem linha em
-- retencao_politicas. Isenção = `dias IS NULL AND coluna IS NULL` (CHECK da
-- tabela); `ON CONFLICT` preserva política que já exista.

INSERT INTO public.retencao_politicas (tabela, coluna, dias, filtro, motivo) VALUES
  ('public.acesso_auditoria', NULL, NULL, NULL, 'Trilha de auditoria de papéis e acessos: registro permanente, sem expurgo')
ON CONFLICT (tabela) DO NOTHING;
