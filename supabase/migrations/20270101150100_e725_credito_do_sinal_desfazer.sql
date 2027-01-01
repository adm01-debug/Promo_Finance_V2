-- ============================================================
-- Desfazer da E725 (20270101150000_e725_sinal_cancelado_vira_credito.sql)
--
-- Devolve o banco ao estado anterior SEM APAGAR DADO (regra do dono):
--   * o gatilho e as funcoes saem (o Finance deixa de gerar credito novo);
--   * as tabelas public.creditos_sinal e public.creditos_sinal_uso FICAM,
--     com as linhas que tiverem, e perdem a escrita (só SELECT do
--     financeiro/admin pela policy existente; escrita so pelo dono).
--     A coluna creditos_sinal_uso.valor_pedido tambem fica.
--   * nada de DROP TABLE, DROP COLUMN ou DELETE.
--
-- Ordem: gatilho antes da funcao (drop function recusa com gatilho apontando);
-- revoke antes do drop para nada continuar executavel por visitante/logado.
-- Rode com: psql -v ON_ERROR_STOP=1 -f <este arquivo>
-- Reaplicar a ida depois desta volta devolve o mesmo estado (as funcoes
-- usam CREATE OR REPLACE e o CREATE TABLE usa IF NOT EXISTS).
-- ============================================================
BEGIN;

DROP TRIGGER IF EXISTS trg_contas_receber_cancelado_vira_credito ON public.contas_receber;

DO $volta$
DECLARE
  f text;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure::text
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE (n.nspname = 'private' AND p.proname IN ('contas_receber_cancelado_vira_credito', 'compra_ja_ocorreu', 'credito_de_sinal_ja_existe', 'abrir_credito_de_sinal_cancelado_interno'))
        OR (n.nspname = 'public' AND p.proname IN ('abrir_credito_de_sinal_cancelado', 'abater_credito_no_pedido'))
  LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC, anon, authenticated';
    EXECUTE 'DROP FUNCTION ' || f;
  END LOOP;
END
$volta$;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.creditos_sinal, public.creditos_sinal_uso FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE public.creditos_sinal IS
  'E725: crédito do sinal de pedido cancelado depois da compra. Volta aplicada: tabela preservada sem escrita (dados mantidos).';
COMMENT ON TABLE public.creditos_sinal_uso IS
  'E725: abatimentos de crédito do sinal em pedido novo. Volta aplicada: tabela preservada sem escrita (dados mantidos).';

COMMIT;
