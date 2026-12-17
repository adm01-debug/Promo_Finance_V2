-- FIS: `empresas.credito_icms` – o crit?rio de cr?dito acumulado do motor de
-- recomenda??o tribut?ria nunca disparava porque a coluna n?o existia.
--
-- Evid?ncia (produ??o em 2026-12-17):
--   information_schema.columns WHERE table_name='empresas'
--   AND column_name ILIKE '%credito%'  ->  0 linhas
--   `src/lib/tributario/recomendar-empresa.ts:89` l? `emp.creditoIcms` e
--   `src/lib/tributario/empresa-candidata.ts:54-55` documenta que a coluna
--   "n?o tem fonte nenhuma", ent?o o crit?rio fica inerte na sugest?o de
--   empresa em contas a pagar, contas a receber, boletos e no assistente de
--   CNPJ.
--
-- Por que cadastro manual e n?o c?lculo: as duas fontes poss?veis de saldo
-- est?o vazias em produ??o na mesma data ? `public.operacoes_icms` (0 linhas)
-- e `public.notas_fiscais_itens` (0 linhas), e `notas_fiscais` n?o tem CFOP
-- nem coluna de entrada/sa?da, logo n?o h? como derivar d?bito de sa?da de
-- forma confi?vel. O saldo passa a ser declarado pelo operador no cadastro da
-- empresa (mesmo caminho de `aliquota_rat` e `aliquota_terceiros`, que tamb?m
-- s?o cadastrais) e o motor j? sabe consumi-lo.
--
-- NULL = nunca informado (o motor ignora o crit?rio); 0 = informado e zerado.
-- Nada ? apagado nem reescrito em linhas existentes.

ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS credito_icms numeric(15,2);

COMMENT ON COLUMN public.empresas.credito_icms IS
  'Saldo de cr?dito de ICMS acumulado declarado pelo operador, em reais. NULL = nunca informado; 0 = informado e zerado. Lido por src/lib/tributario/recomendar-empresa.ts (crit?rio de cr?dito acumulado).';

ALTER TABLE public.empresas
  DROP CONSTRAINT IF EXISTS empresas_credito_icms_nao_negativo;

ALTER TABLE public.empresas
  ADD CONSTRAINT empresas_credito_icms_nao_negativo
  CHECK (credito_icms IS NULL OR credito_icms >= 0);
