-- Volta da 20270101130000: para de gravar o histórico financeiro. As linhas já
-- gravadas ficam (trilha não se apaga).
BEGIN;
DO $gatilhos$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['contas_pagar', 'contas_receber', 'contas_bancarias', 'movimentacoes',
                           'transferencias', 'centros_custo', 'lancamentos_contabeis', 'partidas_contabeis'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_auditoria_' || t, t);
  END LOOP;
END
$gatilhos$;
DROP INDEX IF EXISTS public.idx_auditoria_financeira_registro;
DROP FUNCTION IF EXISTS public.fn_auditoria_financeira();
COMMIT;
