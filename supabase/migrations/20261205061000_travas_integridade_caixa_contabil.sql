-- Travas de integridade do caminho de caixa: empresa_id obrigatório, tipo/valor de
-- movimentação, domínio de status de transferência e domínio de status do razão.
--
-- Medições de 05/12/2026 em produção, antes de qualquer ALTER (todas as travas abaixo
-- entram com VALIDATE instantâneo porque o dado atual já as satisfaz):
--   contas_pagar      20 linhas, 0 com empresa_id NULL
--   contas_receber    20 linhas, 0 com empresa_id NULL
--   movimentacoes     42 linhas, 0 com empresa_id NULL, 0 com tipo NULL, 0 com valor <= 0
--   contas_bancarias   8 linhas, 0 com empresa_id NULL
--   transferencias     6 linhas, 0 com empresa_id NULL, 0 com valor <= 0,
--                      status só 'concluido' (0 NULL), tipo NULL em TODAS
--   lancamentos_contabeis 51 linhas, status em {ativo 21, confirmado 30}
--   partidas_contabeis   102 linhas, 0 com empresa_id NULL (e nenhuma com empresa
--                      divergente do lançamento — o gatilho de contabilização não grava)
-- Nenhum backfill é necessário; se algum dia for, ele vem ANTES da trava, como em
-- 20261130033000_isola_fornecedores_por_empresa.sql.
--
-- Nota de arquitetura: policies permissivas do Postgres somam em OR e a mais frouxa
-- manda, então isolamento por empresa não se faz com policy nova — a trava estrutural
-- (NOT NULL + FK) é a que vale para todo caminho de escrita, inclusive UPDATE direto
-- pelo PostgREST.
--
-- Reversão (uma linha por trava), na ordem inversa:
--   ALTER TABLE public.movimentacoes DROP CONSTRAINT chk_movimentacoes_vinculo_coerente;
--   ALTER TABLE public.transferencias DROP CONSTRAINT chk_transferencias_tipo;
--   ALTER TABLE public.transferencias DROP CONSTRAINT chk_transferencias_status;
--   ALTER TABLE public.transferencias DROP CONSTRAINT transferencias_valor_positivo;
--   ALTER TABLE public.movimentacoes DROP CONSTRAINT movimentacoes_valor_positivo;
--   ALTER TABLE public.lancamentos_contabeis DROP CONSTRAINT chk_lancamentos_contabeis_status;
--   ALTER TABLE public.<t> DROP CONSTRAINT <t>_empresa_id_fkey;
--   ALTER TABLE public.<t> ALTER COLUMN empresa_id DROP NOT NULL;   (t = as 7 tabelas)
--   ALTER TABLE public.movimentacoes ALTER COLUMN tipo DROP NOT NULL;

-- 1. Setor contábil: empresa_id NOT NULL + FK (sem ON DELETE CASCADE — apagar empresa
--    não pode apagar o razão em silêncio).
ALTER TABLE public.lancamentos_contabeis
  ADD CONSTRAINT lancamentos_contabeis_empresa_id_fkey
  FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) NOT VALID;
ALTER TABLE public.lancamentos_contabeis VALIDATE CONSTRAINT lancamentos_contabeis_empresa_id_fkey;
ALTER TABLE public.lancamentos_contabeis ALTER COLUMN empresa_id SET NOT NULL;

ALTER TABLE public.partidas_contabeis
  ADD CONSTRAINT partidas_contabeis_empresa_id_fkey
  FOREIGN KEY (empresa_id) REFERENCES public.empresas(id) NOT VALID;
ALTER TABLE public.partidas_contabeis VALIDATE CONSTRAINT partidas_contabeis_empresa_id_fkey;
ALTER TABLE public.partidas_contabeis ALTER COLUMN empresa_id SET NOT NULL;

-- 2. Setor de caixa: empresa_id NOT NULL (a FK de empresa_id já existe nestas cinco).
ALTER TABLE public.contas_pagar ALTER COLUMN empresa_id SET NOT NULL;
ALTER TABLE public.contas_receber ALTER COLUMN empresa_id SET NOT NULL;
ALTER TABLE public.movimentacoes ALTER COLUMN empresa_id SET NOT NULL;
ALTER TABLE public.contas_bancarias ALTER COLUMN empresa_id SET NOT NULL;
ALTER TABLE public.transferencias ALTER COLUMN empresa_id SET NOT NULL;

-- 3. movimentacoes: tipo deixa de aceitar NULL (CHECK de domínio nunca pega NULL) e
--    valor deixa de aceitar zero/negativo. Não há estorno de valor 0 no dado medido.
ALTER TABLE public.movimentacoes ALTER COLUMN tipo SET NOT NULL;
ALTER TABLE public.movimentacoes
  ADD CONSTRAINT movimentacoes_valor_positivo
  CHECK (valor > 0) NOT VALID;
ALTER TABLE public.movimentacoes VALIDATE CONSTRAINT movimentacoes_valor_positivo;

-- 4. transferencias: valor positivo, status NOT NULL com domínio e tipo coerente.
--    O domínio de status é o que os DOIS lados usam de fato: 'concluido' é o default da
--    coluna e é aceito pelo gatilho de transferência (20261027120000:267); 'realizado' é
--    o que src/components/financeiro/TransferenciaDialog.tsx e
--    src/hooks/useFinancialOperations.ts gravam no INSERT; 'cancelado' é o que o
--    cancelamento grava (useFinancialOperations.ts). 'pendente', 'agendado', 'estornado'
--    e 'erro' não têm gravador — ficam fora, e a lista cresce pelo CHECK quando surgir um.
--    tipo é NULL em 100% do dado atual e NÃO tem gravador (o gatilho nunca o preenche),
--    então a coluna segue nullable: `tipo IS NULL OR tipo IS NOT NULL` não é trava, e
--    estreitar o domínio de uma coluna sem gravador só criaria ruptura futura.
ALTER TABLE public.transferencias
  ADD CONSTRAINT transferencias_valor_positivo
  CHECK (valor > 0) NOT VALID;
ALTER TABLE public.transferencias VALIDATE CONSTRAINT transferencias_valor_positivo;
ALTER TABLE public.transferencias ALTER COLUMN status SET NOT NULL;
ALTER TABLE public.transferencias
  ADD CONSTRAINT chk_transferencias_status
  CHECK (status = ANY (ARRAY['concluido','realizado','cancelado']::text[])) NOT VALID;
ALTER TABLE public.transferencias VALIDATE CONSTRAINT chk_transferencias_status;

-- 5. Razão: status deixa de ser texto livre. Lista medida nos dois lados:
--    dado atual (ativo, confirmado), default da coluna ('ativo'), gatilho
--    gerar_lancamento_contabil_automatico e contabilizar_movimentacao (gravam 'ativo')
--    e o único leitor que filtra status — useDemonstrativosContabeis.ts exclui
--    'cancelado', que é o estado natural de um lançamento estornado.
ALTER TABLE public.lancamentos_contabeis
  ADD CONSTRAINT chk_lancamentos_contabeis_status
  CHECK (status = ANY (ARRAY['ativo','confirmado','cancelado']::text[])) NOT VALID;
ALTER TABLE public.lancamentos_contabeis VALIDATE CONSTRAINT chk_lancamentos_contabeis_status;

-- 6. movimentacoes: vínculo de título coerente com o tipo (etapa 115).
--    A trava é constraint e não RAISE dentro de fn_sync_valor_pago_movimentacao: aquele
--    gatilho é AFTER e só dispara em UPDATE OF de colunas específicas, então um UPDATE
--    que troque só o `tipo` passaria por fora. CHECK é avaliado em toda escrita.
ALTER TABLE public.movimentacoes
  ADD CONSTRAINT chk_movimentacoes_vinculo_coerente
  CHECK (
    (conta_pagar_id IS NULL OR tipo = 'saida')
    AND (conta_receber_id IS NULL OR tipo = 'entrada')
    AND NOT (conta_pagar_id IS NOT NULL AND conta_receber_id IS NOT NULL)
  ) NOT VALID;
ALTER TABLE public.movimentacoes VALIDATE CONSTRAINT chk_movimentacoes_vinculo_coerente;