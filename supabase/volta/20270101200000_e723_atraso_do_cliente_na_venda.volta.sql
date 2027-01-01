-- Volta de 20270101200000_e723_atraso_do_cliente_na_venda.sql
-- Devolve o banco ao estado anterior SEM APAGAR DADO (regra do dono):
--   * o gatilho e o agendamento saem (a situacao para de se atualizar sozinha);
--   * as funcoes saem; as tabelas public.cliente_situacao_credito e
--     public.venda_excecoes FICAM, com as linhas que tiverem, e perdem a escrita
--     (so SELECT do financeiro/admin pela policy existente).
--   * nada de DROP TABLE, DROP COLUMN ou DELETE.
-- Ordem: gatilho antes das funcoes; revoke antes do drop para nada continuar
-- executavel por visitante/logado. Comandos nus, sem DO nem EXCEPTION.
-- Rode com: psql -v ON_ERROR_STOP=1 -f <este arquivo>
-- Reaplicar a ida depois desta volta devolve o mesmo estado.
BEGIN;

DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'recalcular-atraso-dos-clientes') THEN
    PERFORM cron.unschedule('recalcular-atraso-dos-clientes');
  END IF;
END
$cron$;

DROP TRIGGER IF EXISTS trg_contas_receber_situacao_do_cliente ON public.contas_receber;

REVOKE ALL ON FUNCTION private.contas_receber_atualiza_situacao_do_cliente() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.revogar_excecao_venda(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.liberar_excecao_venda(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.venda_excecao_valida(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pode_vender_para(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recalcular_atraso_dos_clientes(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.recalcular_situacao_do_pedido(uuid, uuid, text, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.condicao_da_faixa(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.faixa_do_atraso(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.e_dono_do_financeiro(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.e_diretora_financeira(uuid) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS private.contas_receber_atualiza_situacao_do_cliente();
DROP FUNCTION IF EXISTS public.revogar_excecao_venda(uuid, text);
DROP FUNCTION IF EXISTS public.liberar_excecao_venda(uuid, text, text, integer);
DROP FUNCTION IF EXISTS public.venda_excecao_valida(uuid, text);
DROP FUNCTION IF EXISTS public.pode_vender_para(uuid, text);
DROP FUNCTION IF EXISTS public.recalcular_atraso_dos_clientes(uuid);
DROP FUNCTION IF EXISTS private.recalcular_situacao_do_pedido(uuid, uuid, text, date);
DROP FUNCTION IF EXISTS private.condicao_da_faixa(integer);
DROP FUNCTION IF EXISTS private.faixa_do_atraso(integer);
DROP FUNCTION IF EXISTS private.e_dono_do_financeiro(uuid);
DROP FUNCTION IF EXISTS private.e_diretora_financeira(uuid);

-- As tabelas ficam; escrita so pelo dono do banco (o app perde a liberacao).
REVOKE INSERT, UPDATE ON public.venda_excecoes FROM service_role;
REVOKE INSERT, UPDATE, DELETE ON public.cliente_situacao_credito FROM service_role;
REVOKE ALL ON public.cliente_situacao_credito, public.venda_excecoes FROM anon;

COMMIT;

