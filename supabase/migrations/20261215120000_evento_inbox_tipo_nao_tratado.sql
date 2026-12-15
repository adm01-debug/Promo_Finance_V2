-- =============================================================================
-- Evento aceito e nunca processado deixa de ser silencioso
-- =============================================================================
-- O defeito: `private.processar_evento_recebido` (20261214100100_recebe_
-- pagamento_solicitado.sql:605-607) saía com `RETURN false` quando o tipo do
-- evento não era `pagamento.solicitado` nem um dos gatilhos de parcela:
--
--     IF e.tipo <> 'pagamento.solicitado' AND v_gatilho IS NULL THEN
--       RETURN false;                           -- tipo que o Finance ainda não trata
--     END IF;
--
-- Consequência, do ponto de vista de negócio: a edge `eventos-inbox` já tinha
-- respondido 202 ao remetente, então o sistema de origem considera o evento
-- entregue e nunca reenvia. A linha fica em `evento_inbox` com
-- `processado_em IS NULL` e NADA é escrito em `evento_inbox_erros`. No painel
-- (`eventos_painel_resumo`) ela entra em `entrada_total`, não entra em
-- `entrada_processada` e não entra em `entrada_com_erro`: nem feita, nem
-- quebrada. Silêncio com cara de sucesso — o mesmo padrão que deixou os crons
-- do Fast com 401 por dois meses enquanto as auditorias diziam "íntegro".
--
-- Hoje `pedido.criado` do Champions é exatamente um desses tipos: o Finance o
-- recebe pelo barramento e o descarta sem rastro.
--
-- O que muda:
--  1. Tipo sem tratamento passa a registrar `tipo_nao_tratado: <tipo>` em
--     `evento_inbox_erros`, com `resolvido_em` nulo. O evento continua com
--     `processado_em IS NULL` de propósito: quando o tratamento existir,
--     `eventos_reprocessar_entrada` reprocessa a mesma linha pelo mesmo trilho
--     e a função já marca o erro como resolvido.
--  2. `eventos_painel_resumo` ganha `entrada_parada`: evento recebido, não
--     processado e sem erro aberto. Com o item 1 aplicado esse número nasce 0 e
--     só sobe se aparecer um caminho novo de silêncio — é a trava do invariante,
--     não um contador decorativo.
--
-- Nada de destrutivo: duas funções substituídas, nenhuma tabela, coluna,
-- índice ou dado alterado.
-- =============================================================================

-- 1. Despacho por tipo: tipo sem tratamento vira erro visível ----------------
CREATE OR REPLACE FUNCTION private.processar_evento_recebido(p_evento_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_gatilho text;
  v_oc uuid;
BEGIN
  SELECT * INTO e FROM public.evento_inbox WHERE evento_id = p_evento_id;
  IF NOT FOUND OR e.processado_em IS NOT NULL THEN
    RETURN false;
  END IF;
  v_gatilho := private.gatilho_do_evento(e.tipo);
  IF e.tipo <> 'pagamento.solicitado' AND v_gatilho IS NULL THEN
    -- Tipo que o Finance ainda não trata: fica guardado, mas VISÍVEL.
    -- `processado_em` continua nulo para que `eventos_reprocessar_entrada`
    -- pegue a mesma linha quando o tratamento existir.
    INSERT INTO public.evento_inbox_erros (evento_id, tipo, erro)
    VALUES (e.evento_id, e.tipo, 'tipo_nao_tratado: ' || e.tipo)
    ON CONFLICT (evento_id) DO UPDATE
      SET erro = EXCLUDED.erro, tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(), resolvido_em = NULL;
    RETURN false;
  END IF;

  BEGIN
    IF e.tipo = 'pagamento.solicitado' THEN
      IF COALESCE(e.origem, '') NOT IN ('supply', 'promo_supply') THEN
        RAISE EXCEPTION 'pagamento.solicitado de origem não aceita: %', COALESCE(e.origem, '(vazia)');
      END IF;
      PERFORM private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    ELSE
      v_oc := private.oc_do_evento(e.ids, e.dados);
      IF v_oc IS NULL THEN
        RAISE EXCEPTION '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
      END IF;
      -- Mesma trava por OC da criação das parcelas: sem ela, um gatilho que
      -- confirma depois do EXISTS do pagamento mas antes do INSERT da parcela
      -- liberava zero linhas e a parcela ficava presa para sempre (o evento fica
      -- marcado como processado e nunca volta).
      PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
      -- Parcela ainda não criada: a criação consulta este evento no evento_inbox.
      PERFORM private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    END IF;

    UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = e.evento_id;
    UPDATE public.evento_inbox_erros SET resolvido_em = now()
     WHERE evento_id = e.evento_id AND resolvido_em IS NULL;
    RETURN true;
  EXCEPTION WHEN others THEN
    -- Tudo do bloco foi desfeito; o evento fica guardado e a falha registrada.
    INSERT INTO public.evento_inbox_erros (evento_id, tipo, erro)
    VALUES (e.evento_id, e.tipo, left(SQLERRM, 2000))
    ON CONFLICT (evento_id) DO UPDATE
      SET erro = EXCLUDED.erro, tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(), resolvido_em = NULL;
    RETURN false;
  END;
END
$fn$;

REVOKE ALL ON FUNCTION private.processar_evento_recebido(uuid) FROM PUBLIC, anon, authenticated;

-- 2. Painel: "entrada_parada" é o invariante que tem que ficar em zero -------
CREATE OR REPLACE FUNCTION public.eventos_painel_resumo()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v jsonb;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'destinos_total',      (SELECT count(*) FROM public.evento_destinos),
    'destinos_ativos',     (SELECT count(*) FROM public.evento_destinos WHERE ativo),
    'eventos_total',       (SELECT count(*) FROM public.outbox),
    'saida_pendente',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'pendente'),
    'saida_enviando',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'enviando'),
    'saida_entregue',      (SELECT count(*) FROM public.outbox_entregas WHERE status = 'entregue'),
    'saida_morta',         (SELECT count(*) FROM public.outbox_entregas WHERE status = 'morto'),
    -- Idade da entrega pendente mais velha: é o sinal de "o despachante parou".
    'atraso_minutos',      (SELECT COALESCE(
                              round(max(extract(epoch FROM (now() - e.proxima_tentativa_em)) / 60)::numeric, 1), 0)
                              FROM public.outbox_entregas e
                             WHERE e.status IN ('pendente', 'enviando')
                               AND e.proxima_tentativa_em <= now()),
    'ultima_entrega_em',   (SELECT max(entregue_em) FROM public.outbox_entregas),
    'entrada_total',       (SELECT count(*) FROM public.evento_inbox),
    'entrada_processada',  (SELECT count(*) FROM public.evento_inbox WHERE processado_em IS NOT NULL),
    'entrada_com_erro',    (SELECT count(*) FROM public.evento_inbox_erros WHERE resolvido_em IS NULL),
    -- Recebido, não processado e sem erro aberto: o buraco silencioso.
    -- Tem que ser 0; qualquer número aqui é evento perdido sem rastro.
    'entrada_parada',      (SELECT count(*) FROM public.evento_inbox i
                             WHERE i.processado_em IS NULL
                               AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros x
                                                WHERE x.evento_id = i.evento_id
                                                  AND x.resolvido_em IS NULL)),
    'medido_em',           now()
  ) INTO v;
  RETURN v;
END
$fn$;

REVOKE ALL ON FUNCTION public.eventos_painel_resumo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eventos_painel_resumo() TO authenticated;
