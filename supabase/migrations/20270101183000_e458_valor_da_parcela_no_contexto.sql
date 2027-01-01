-- =============================================================================
-- RB-024 · R-01 — "Pagar fornecedor": o pedido de pagamento do Supply vira
-- tarefa no quadro Contas a Pagar e fecha sozinha quando o pagamento sai.
--
-- O que já existia (e não muda aqui):
--   * `pagamento.solicitado` do Supply entra pela `eventos-inbox`, vira uma conta
--     a pagar por parcela (20261214100100_recebe_pagamento_solicitado.sql) e
--     publica `conta_pagar.criada` na outbox — o gancho que aquele arquivo deixou
--     escrito para esta tarefa ("sem destino até o RB-024");
--   * a parcela que espera triagem/recebimento/coleta publica `conta_pagar.liberada`
--     quando o gatilho chega;
--   * o PIX confirmado com comprovante publica `pagamento.efetuado` para o Supply
--     (20261215110000_pagamento_efetuado_evento.sql).
--
-- O que este arquivo liga: esses três fatos do próprio Finance passam a alimentar
-- o motor de tarefas do Finance (`tarefas_processar_evento`), na mesma transação.
-- A regra dispara na `conta_pagar.criada` e não direto no `pagamento.solicitado`
-- porque o pedido do Supply traz a lista de parcelas num evento só, e a tarefa é
-- uma por parcela (manual, anexo TAREFAS-KANBAN-CALENDARIO §3, regra 1) — além de
-- só existir tarefa quando a conta a pagar existe.
--
-- Regras do dono aplicadas (REGRAS-PAGAMENTO-FORNECEDOR A9; DD-43; DD-141):
--   * até R$ 5.000 a tarefa vai para o papel `analista_financeiro`; acima, para
--     `diretora_financeira`. A alçada olha o total da OC e a soma das OCs do mesmo
--     fornecedor pedidas no mesmo dia, o que for maior;
--   * responsável sempre por PAPEL, nunca por pessoa fixa: quem ocupa o papel está
--     em `acesso_usuario`/`acesso_papeis`. Papel sem ocupante deixa a tarefa na
--     fila do time e abre "Papel … sem ocupante" (comportamento do motor);
--   * a tarefa fecha só pelo evento `pagamento.efetuado` da mesma OC e parcela
--     (`conclusao = por_evento`): ninguém marca "pago" à mão no quadro.
--
-- Depende de 20261224000990_promo_tarefas_quadros_financeiro.sql (quadro Contas a
-- Pagar e colunas). Reaplicável: funções com OR REPLACE, gatilho recriado, regras
-- e robôs só entram se ainda não existem (pelo nome).
--
-- Fora deste arquivo, de propósito: quem ocupa os dois papéis (dado de pessoas,
-- carga à parte) e o prazo de 2 h úteis da etapa de aprovação (o motor guarda um
-- prazo por tarefa; aqui ele é o vencimento da parcela).
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- 1. O que a regra precisa saber do pagamento ---------------------------------
-- Junta os ids do envelope aos dados (como a `tarefas-inbox` faz) e acrescenta o
-- que só o Finance sabe da parcela: número da OC, fornecedor, valor, vencimento,
-- se já está liberada e o valor que decide a alçada.
CREATE OR REPLACE FUNCTION private.tarefas_contexto_pagamento(p_ids jsonb, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  c_uuid   constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_dados  jsonb := COALESCE(p_dados, '{}'::jsonb) || COALESCE(p_ids, '{}'::jsonb);
  v_psp    public.pagamento_solicitado_parcelas%ROWTYPE;
  v_forn   text;
  v_venc   date;
  v_valor  numeric;
  v_oc     numeric;
  v_dia    numeric;
BEGIN
  IF lower(COALESCE(v_dados ->> 'conta_pagar_id', '')) ~ c_uuid THEN
    SELECT * INTO v_psp FROM public.pagamento_solicitado_parcelas p
     WHERE p.conta_pagar_id = (v_dados ->> 'conta_pagar_id')::uuid;
  END IF;
  IF v_psp.id IS NULL
     AND lower(COALESCE(v_dados ->> 'supply_pedido_compra_id', '')) ~ c_uuid
     AND COALESCE(v_dados ->> 'parcela', '') ~ '^[0-9]{1,2}$' THEN
    SELECT * INTO v_psp FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (v_dados ->> 'supply_pedido_compra_id')::uuid
       AND p.parcela = (v_dados ->> 'parcela')::int;
  END IF;
  IF v_psp.id IS NULL THEN
    RETURN v_dados;                       -- não é parcela pedida pelo Supply
  END IF;

  SELECT f.razao_social INTO v_forn FROM public.fornecedores f WHERE f.id = v_psp.fornecedor_id;
  SELECT c.data_vencimento, c.valor INTO v_venc, v_valor
    FROM public.contas_pagar c WHERE c.id = v_psp.conta_pagar_id;

  -- Total da OC: o do pedido original. As parcelas entram uma a uma, então somar
  -- as já gravadas daria só a primeira quando a primeira tarefa nasce.
  SELECT CASE WHEN (i.dados #>> '{compra,valor_total}') ~ '^[0-9]+(\.[0-9]+)?$'
              THEN (i.dados #>> '{compra,valor_total}')::numeric END
    INTO v_oc
    FROM public.evento_inbox i WHERE i.evento_id = v_psp.evento_id;
  v_oc := COALESCE(v_oc, v_psp.valor_solicitado);

  -- Soma do dia do mesmo fornecedor (DD-43): uma vez por OC, pelo total do pedido.
  SELECT COALESCE(sum(t.total), 0) INTO v_dia
    FROM (SELECT DISTINCT ON (p.supply_pedido_compra_id)
                 CASE WHEN (i.dados #>> '{compra,valor_total}') ~ '^[0-9]+(\.[0-9]+)?$'
                      THEN (i.dados #>> '{compra,valor_total}')::numeric
                      ELSE p.valor_solicitado END AS total
            FROM public.pagamento_solicitado_parcelas p
            LEFT JOIN public.evento_inbox i ON i.evento_id = p.evento_id
           WHERE p.fornecedor_id = v_psp.fornecedor_id
             AND p.empresa_id = v_psp.empresa_id
             AND (p.criado_em AT TIME ZONE 'America/Sao_Paulo')::date
                 = (v_psp.criado_em AT TIME ZONE 'America/Sao_Paulo')::date
           ORDER BY p.supply_pedido_compra_id, p.parcela) t;

  RETURN v_dados || jsonb_strip_nulls(jsonb_build_object(
    'supply_pedido_compra_id', v_psp.supply_pedido_compra_id,
    'conta_pagar_id', v_psp.conta_pagar_id,
    'parcela', v_psp.parcela,
    'total_parcelas', v_psp.total_parcelas,
    'oc', COALESCE(NULLIF(btrim(v_psp.compra_numero), ''), v_psp.supply_pedido_compra_id::text),
    'fornecedor', COALESCE(NULLIF(btrim(v_forn), ''), 'fornecedor sem nome'),
    'gatilho', v_psp.gatilho,
    'liberada', v_psp.liberacao_status = 'liberada',
    'prioridade_supply', v_psp.prioridade,
    -- `valor` sem sufixo é o nome que as regras R-01 leem (`valor > 0`: parcela
    -- quitada pelo crédito do fornecedor não vira tarefa); os demais nomes ficam
    -- como estão. Sem esta chave a regra descartava toda parcela e nenhuma tarefa
    -- nascia no quadro Contas a Pagar.
    'valor', COALESCE(v_valor, v_psp.valor_solicitado),
    'valor_parcela', COALESCE(v_valor, v_psp.valor_solicitado),
    'valor_parcela_texto', replace(replace(replace(
        to_char(COALESCE(v_valor, v_psp.valor_solicitado), 'FM999,999,999,990.00'), ',', '#'), '.', ','), '#', '.'),
    'valor_oc', v_oc,
    'valor_alcada', GREATEST(v_oc, v_dia),
    -- Fim do expediente do dia do vencimento, em Brasília (régua da Parte 5.11).
    'vencimento', to_char(((v_venc + time '18:00') AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC',
                          'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'vencimento_data', to_char(v_venc, 'DD/MM/YYYY'),
    -- Colunas uuid da tarefa: a conta a pagar e a compra do Supply.
    'ref_tipo', 'conta_pagar',
    'ref_id', v_psp.conta_pagar_id,
    'compra_id', v_psp.supply_pedido_compra_id));
END
$fn$;

REVOKE ALL ON FUNCTION private.tarefas_contexto_pagamento(jsonb, jsonb) FROM PUBLIC, anon, authenticated;

-- 2. Os fatos do Finance alimentam o motor de tarefas -------------------------
-- A tarefa é consequência do fato: se o motor falhar, a conta a pagar (ou o
-- pagamento) continua gravada e a falha fica VISÍVEL em evento_publicacao_falha,
-- com motivo próprio (não entra na conta de `sem_destino` do evento_fila_saude).
CREATE OR REPLACE FUNCTION private.outbox_alimenta_tarefas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  BEGIN
    PERFORM public.tarefas_processar_evento(
      NEW.evento_id, NEW.tipo, NEW.origem,
      private.tarefas_contexto_pagamento(NEW.ids, NEW.dados));
  EXCEPTION WHEN others THEN
    INSERT INTO public.evento_publicacao_falha (evento_id, tipo, chave_negocio, origem, motivo)
    VALUES (NEW.evento_id, NEW.tipo, NEW.chave_unica, NEW.origem,
            'tarefa_nao_processada: ' || left(SQLERRM, 500));
    RAISE WARNING 'tarefa_nao_processada: % %: %', NEW.tipo, NEW.evento_id, SQLERRM;
  END;
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION private.outbox_alimenta_tarefas() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_outbox_alimenta_tarefas ON public.outbox;
CREATE TRIGGER trg_outbox_alimenta_tarefas
  AFTER INSERT ON public.outbox
  FOR EACH ROW
  WHEN (NEW.origem = 'finance'
        AND NEW.tipo IN ('conta_pagar.criada', 'conta_pagar.liberada', 'pagamento.efetuado'))
  EXECUTE FUNCTION private.outbox_alimenta_tarefas();

-- 3. As regras (R-01) ---------------------------------------------------------
-- Quatro linhas porque a regra do motor tem UMA coluna e UM responsável:
-- liberada ou não (coluna) × até ou acima de R$ 5.000 (papel).
-- `valor > 0`: parcela quitada inteira pelo crédito do fornecedor nasce paga,
-- não há o que pagar e nenhum `pagamento.efetuado` viria fechar a tarefa.
INSERT INTO public.regras_tarefa (
  sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id,
  quadro_id, coluna_id, responsavel, prazo_campo, chave_negocio, conclusao,
  evento_conclusao, prioridade)
SELECT 'finance', r.nome, 'conta_pagar.criada', r.condicao, 'pagar_fornecedor',
       'Pagar fornecedor {fornecedor} — OC {oc}, parcela {parcela} de {total_parcelas}',
       'Parcela de R$ {valor_parcela_texto}, vencimento em {vencimento_data}. Pedido de pagamento do Promo Supply.',
       q.time_id, q.id, c.id, r.responsavel, 'vencimento',
       'compra:{supply_pedido_compra_id}:parcela:{parcela}', 'por_evento',
       'pagamento.efetuado', 'medium'
  FROM (VALUES
    ('R-01 Pagar fornecedor (liberada, até R$ 5.000)', 'Pedidos de pagamento',
     '{"todos":[{"campo":"liberada","op":"eq","valor":true},{"campo":"valor_alcada","op":"lte","valor":5000},{"campo":"valor","op":"gt","valor":0}]}'::jsonb,
     '{"tipo":"papel","papel":"analista_financeiro"}'::jsonb),
    ('R-01 Pagar fornecedor (liberada, acima de R$ 5.000)', 'Pedidos de pagamento',
     '{"todos":[{"campo":"liberada","op":"eq","valor":true},{"campo":"valor_alcada","op":"gt","valor":5000},{"campo":"valor","op":"gt","valor":0}]}'::jsonb,
     '{"tipo":"papel","papel":"diretora_financeira"}'::jsonb),
    ('R-01 Pagar fornecedor (aguardando gatilho, até R$ 5.000)', 'Futuras / aguardando gatilho',
     '{"todos":[{"campo":"liberada","op":"eq","valor":false},{"campo":"valor_alcada","op":"lte","valor":5000},{"campo":"valor","op":"gt","valor":0}]}'::jsonb,
     '{"tipo":"papel","papel":"analista_financeiro"}'::jsonb),
    ('R-01 Pagar fornecedor (aguardando gatilho, acima de R$ 5.000)', 'Futuras / aguardando gatilho',
     '{"todos":[{"campo":"liberada","op":"eq","valor":false},{"campo":"valor_alcada","op":"gt","valor":5000},{"campo":"valor","op":"gt","valor":0}]}'::jsonb,
     '{"tipo":"papel","papel":"diretora_financeira"}'::jsonb)
  ) AS r(nome, coluna, condicao, responsavel)
  JOIN public.tarefa_quadros q ON q.sistema = 'finance' AND q.slug = 'contas-a-pagar'
  JOIN public.tarefa_colunas c ON c.quadro_id = q.id AND c.nome = r.coluna
 WHERE NOT EXISTS (SELECT 1 FROM public.regras_tarefa x
                    WHERE x.sistema = 'finance' AND x.nome = r.nome);

-- 4. Parcela liberada depois: o cartão sai de "Futuras" sozinho ---------------
INSERT INTO public.tarefa_robos (sistema, quadro_id, nome, gatilho, evento, regra_id, chave_negocio, acoes)
SELECT 'finance', g.quadro_id, 'Liberou a parcela: ' || g.nome, 'evento', 'conta_pagar.liberada', g.id,
       'compra:{supply_pedido_compra_id}:parcela:{parcela}',
       jsonb_build_array(jsonb_build_object('acao', 'mover', 'coluna_id', c.id))
  FROM public.regras_tarefa g
  JOIN public.tarefa_colunas c ON c.quadro_id = g.quadro_id AND c.nome = 'Pedidos de pagamento'
 WHERE g.sistema = 'finance'
   AND g.nome LIKE 'R-01 Pagar fornecedor (aguardando gatilho,%'
   AND NOT EXISTS (SELECT 1 FROM public.tarefa_robos x
                    WHERE x.sistema = 'finance' AND x.regra_id = g.id AND x.evento = 'conta_pagar.liberada');
