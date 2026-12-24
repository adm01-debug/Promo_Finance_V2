-- fn_audit_tributario: a acao gravada passa a seguir o tipo real da coluna
-- auditoria_tributaria.acao, sem citar o enum pelo nome.
--
-- Em producao (bwwbeyolnnzppeuhgkcd, lido em 22/12/2026) a coluna `acao` e
-- `text` com CHECK ('insert','update','delete') e o tipo
-- public.acao_auditoria_tributaria NAO existe. A versao de 20261209170000
-- faz `lower(TG_OP)::public.acao_auditoria_tributaria`, que la aborta com
-- 42704 (type does not exist). Como o gatilho e AFTER INSERT/UPDATE/DELETE em
-- apuracoes_tributarias, regime_decision_cache, verificacoes_conformidade e
-- relatorios_tributarios_agendados, toda escrita nessas 4 tabelas falha:
-- auditoria_tributaria tem 0 linhas e os 2 agendamentos de relatorio seguem
-- com proximo_envio_em parado em agosto/2026, entao o cron de hora em hora
-- reenvia o mesmo relatorio sem nunca conseguir marcar o envio.
--
-- No replay do zero a coluna e do enum (migration 20260418140233). A variavel
-- declarada com %TYPE assume o tipo que a coluna tiver, e a atribuicao do
-- plpgsql converte o texto por entrada/saida: serve para `text` e para o enum.
CREATE OR REPLACE FUNCTION public.fn_audit_tributario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_acao public.auditoria_tributaria.acao%TYPE := lower(TG_OP);
BEGIN
  INSERT INTO public.auditoria_tributaria
    (empresa_id, user_id, user_email, acao, entidade_tipo, entidade_id,
     payload_anterior, payload_novo, criado_em)
  VALUES (
    COALESCE(NEW.empresa_id, OLD.empresa_id),
    auth.uid(),
    (auth.jwt() ->> 'email'),
    v_acao,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
    now()
  );
  RETURN COALESCE(NEW, OLD);
END;
$function$;
