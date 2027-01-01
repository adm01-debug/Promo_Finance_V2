-- Volta de 20270101150000_e725_sinal_cancelado_vira_credito.sql
-- Devolve o banco ao estado anterior SEM APAGAR DADO (regra do dono):
--   * o gatilho e as funcoes saem (o Finance deixa de gerar credito novo);
--   * as tabelas public.creditos_sinal e public.creditos_sinal_uso FICAM,
--     com as linhas que tiverem, e perdem a escrita (so SELECT do
--     financeiro/admin pela policy existente; escrita so pelo dono).
--   * nada de DROP TABLE, DROP COLUMN ou DELETE.
-- Ordem: gatilho antes das funcoes; revoke antes do drop para nada continuar
-- executavel por visitante/logado. Comandos nus, sem DO nem EXCEPTION.
-- Rode com: psql -v ON_ERROR_STOP=1 -f <este arquivo>
-- Reaplicar a ida depois desta volta devolve o mesmo estado.
BEGIN;

DROP TRIGGER IF EXISTS trg_contas_receber_cancelado_vira_credito ON public.contas_receber;

REVOKE ALL ON FUNCTION private.contas_receber_cancelado_vira_credito() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.compra_ja_ocorreu(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.abrir_credito_de_sinal_cancelado_interno(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.abrir_credito_de_sinal_cancelado(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.abater_credito_no_pedido(uuid, text, text, numeric) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS private.contas_receber_cancelado_vira_credito();
DROP FUNCTION IF EXISTS private.compra_ja_ocorreu(text);
DROP FUNCTION IF EXISTS private.abrir_credito_de_sinal_cancelado_interno(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.abrir_credito_de_sinal_cancelado(uuid, text);
DROP FUNCTION IF EXISTS public.abater_credito_no_pedido(uuid, text, text, numeric);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.creditos_sinal, public.creditos_sinal_uso FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE public.creditos_sinal IS
  'E725: crédito do sinal de pedido cancelado depois da compra. Volta aplicada: tabela preservada sem escrita (dados mantidos).';
COMMENT ON TABLE public.creditos_sinal_uso IS
  'E725: abatimentos de crédito do sinal em pedido novo. Volta aplicada: tabela preservada sem escrita (dados mantidos).';

COMMIT;
