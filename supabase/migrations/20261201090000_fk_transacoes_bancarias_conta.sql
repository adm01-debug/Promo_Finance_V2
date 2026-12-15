-- FK transacoes_bancarias.conta_bancaria_id -> contas_bancarias(id).
--
-- Por quê: a tabela não tinha a chave estrangeira, então o PostgREST não
-- reconhece o relacionamento e todo embed `contas_bancarias(...)` a partir de
-- `transacoes_bancarias` falha ("Could not find a relationship"). Isso já
-- quebrava a auditoria de pendências da conciliação (useConciliacaoAudit) e a
-- prévia de regras (RegrasConciliacaoPanel), que recortam por empresa via
-- `contas_bancarias(empresa_id)`, e deixa a integridade referencial a cargo
-- só do app. Verificado antes em produção (2026-12-01): 16 linhas, 0 órfãs,
-- 0 com conta nula. O índice idx_transacoes_conta já cobre a coluna.
--
-- Sem ON DELETE CASCADE de propósito: excluir uma conta com extrato não pode
-- apagar o histórico bancário em silêncio.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'transacoes_bancarias_conta_bancaria_id_fkey'
      AND conrelid = 'public.transacoes_bancarias'::regclass
  ) THEN
    ALTER TABLE public.transacoes_bancarias
      ADD CONSTRAINT transacoes_bancarias_conta_bancaria_id_fkey
      FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
