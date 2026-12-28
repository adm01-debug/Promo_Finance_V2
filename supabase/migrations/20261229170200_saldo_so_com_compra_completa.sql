-- Saldo da compra só é liberado com a compra completa.
--
-- A triagem e o recebimento avisam por lote: 60 peças aprovadas de uma compra de 100 também
-- chegam como "total", porque aquele lote foi todo liberado. Agora a parcela que espera a
-- triagem ou o recebimento só é liberada quando o último aviso é inteiro (triagem total,
-- recebimento sem divergência) e a soma das peças cobre a quantidade comprada.
--
-- A quantidade vem do Promo Supply, no pedido de pagamento (compra.quantidade_total). Quando a
-- compra fecha com menos peças, quem encerra é Compras, no Supply, com a quantidade final e o
-- motivo (evento compra.encerrada): o Finance paga só as peças aceitas e guarda a diferença
-- para a Diretora Financeira. Sem uma coisa nem outra, a parcela fica retida e o motivo aparece
-- em `pendencias`. Entrada e gravação externa não mudam.
-- Contrato: docs/contratos/saldo-da-compra.md

CREATE OR REPLACE FUNCTION private.numero_ou_zero(p text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN p ~ '^[0-9]+([.][0-9]+)?$' THEN p::numeric WHEN p IS NOT NULL THEN 0 END
$function$;

CREATE OR REPLACE FUNCTION private.gatilho_do_evento(p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE p_tipo
    WHEN 'triagem.aprovada'        THEN 'triagem_aprovada'
    WHEN 'triagem.ok'              THEN 'triagem_aprovada'
    WHEN 'recebimento.conferido'   THEN 'recebimento_conferido'
    WHEN 'coleta.liberada'         THEN 'coleta_liberada'
    -- evento 18 do kit 0.19.13 (dono: Supply). Mesmo gatilho do nome antigo.
    WHEN 'compra.coleta_autorizada' THEN 'coleta_liberada'
    -- Não libera parcela por si: `liberar_parcelas` recalcula o saldo e aplica a regra.
    WHEN 'compra.encerrada'        THEN 'compra_encerrada'
  END
$function$;

-- Compras que o Supply encerrou com menos peças do que comprou.
CREATE TABLE IF NOT EXISTS public.compras_encerradas (
  supply_pedido_compra_id uuid PRIMARY KEY,
  evento_id uuid NOT NULL,
  empresa_id uuid REFERENCES public.empresas(id) ON DELETE CASCADE,
  compra_numero text,
  quantidade_total numeric NOT NULL CHECK (quantidade_total > 0),
  quantidade_final numeric NOT NULL CHECK (quantidade_final >= 0 AND quantidade_final <= quantidade_total),
  motivo text NOT NULL CHECK (btrim(motivo) <> ''),
  valor_faltante numeric CHECK (valor_faltante >= 0),
  valor_total numeric,
  valor_a_pagar numeric,
  valor_a_recuperar numeric NOT NULL DEFAULT 0,
  encerrada_em timestamptz NOT NULL,
  aplicada_em timestamptz,
  recebida_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.compras_encerradas IS
  'Compra encerrada pelo Supply com menos peças: o que se paga, a diferença e o que já saiu a mais. Só o servidor grava.';
COMMENT ON COLUMN public.compras_encerradas.valor_a_recuperar IS
  'Já pago ou abatido além das peças aceitas: a cobrar do fornecedor.';
CREATE INDEX IF NOT EXISTS compras_encerradas_empresa ON public.compras_encerradas (empresa_id);
ALTER TABLE public.compras_encerradas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compras_encerradas FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.compras_encerradas TO authenticated, service_role;
DROP POLICY IF EXISTS compras_encerradas_ler ON public.compras_encerradas;
CREATE POLICY compras_encerradas_ler ON public.compras_encerradas
  FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
         AND public.empresa_acessivel(empresa_id));

-- Quantas peças a compra tem. Nulo = o Supply não informou.
CREATE OR REPLACE FUNCTION private.quantidade_da_compra(p_oc uuid, p_compra jsonb DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE((
    -- Vale o pedido que criou as parcelas: o valor a pagar é o dele.
    SELECT NULLIF(private.numero_ou_zero(i.dados #>> '{compra,quantidade_total}'), 0)
      FROM public.pagamento_solicitado_parcelas p JOIN public.evento_inbox i ON i.evento_id = p.evento_id
     WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela LIMIT 1),
    -- Ele não informou: vale a maior quantidade que o Supply já disse, em qualquer ordem de chegada.
    -- Assim nenhum reenvio baixa o que ainda falta receber.
    GREATEST(private.numero_ou_zero(p_compra ->> 'quantidade_total'), (
    SELECT max(private.numero_ou_zero(i.dados #>> '{compra,quantidade_total}')) FROM public.evento_inbox i
     WHERE i.tipo = 'pagamento.solicitado' AND private.oc_do_evento(i.ids, i.dados) = p_oc
       AND i.origem IN ('supply', 'promo_supply')
       -- Pedido recusado também fica na caixa de entrada; esse não vale.
       AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros e WHERE e.evento_id = i.evento_id AND e.resolvido_em IS NULL))))
$function$;

-- Por que a parcela continua retida; nulo = pode liberar.
CREATE OR REPLACE FUNCTION private.saldo_retido(p_oc uuid, p_gatilho text, p_compra jsonb DEFAULT NULL)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH avisos AS (
    -- O mesmo lote ou recebimento reenviado vale uma vez, na versão mais nova.
    SELECT DISTINCT ON (k.chave) i.ocorrido_em,
           CASE p_gatilho WHEN 'triagem_aprovada' THEN i.dados ->> 'liberacao' = 'total'
                          ELSE i.dados ->> 'com_divergencia' = 'false' END AS inteiro,
           CASE p_gatilho
             WHEN 'triagem_aprovada'
               THEN LEAST(private.numero_ou_zero(i.dados ->> 'quantidade_aprovada'),
                          COALESCE(private.numero_ou_zero(NULLIF(i.dados ->> 'quantidade_liberada', '')),
                                   private.numero_ou_zero(i.dados ->> 'quantidade_aprovada')))
             ELSE private.numero_ou_zero(i.dados ->> 'quantidade_recebida') END AS pecas
      FROM public.evento_inbox i,
           LATERAL (SELECT COALESCE(
             CASE p_gatilho WHEN 'triagem_aprovada'
               THEN COALESCE(i.dados ->> 'estoki_triagem_id', i.ids ->> 'estoki_triagem_id',
                             (i.dados ->> 'lote') || '|' || (i.dados ->> 'aprovado_em'))
               ELSE i.ids ->> 'estoki_recebimento_id' END, i.evento_id::text)) k(chave)
     WHERE private.gatilho_do_evento(i.tipo) = p_gatilho
       AND private.oc_do_evento(i.ids, i.dados) = p_oc
     ORDER BY k.chave, i.ocorrido_em DESC, i.recebido_em DESC
  ),
  resumo AS (
    SELECT count(*) AS n, COALESCE(sum(pecas), 0) AS pecas,
           COALESCE((array_agg(inteiro ORDER BY ocorrido_em DESC))[1], false) AS ultimo_inteiro
      FROM avisos
  ),
  compra AS (
    SELECT q.quantidade, e.quantidade_final AS encerrada_com,
           -- Encerramento que chegou antes do pedido, falando de outra quantidade.
           COALESCE(q.quantidade, 0) > 0 AND e.quantidade_total <> q.quantidade AS divergente
      FROM (SELECT private.quantidade_da_compra(p_oc, p_compra) AS quantidade) q
      LEFT JOIN public.compras_encerradas e ON e.supply_pedido_compra_id = p_oc
  )
  SELECT CASE
    WHEN p_gatilho IS NULL OR p_gatilho NOT IN ('triagem_aprovada', 'recebimento_conferido') THEN NULL
    WHEN r.n = 0 THEN 'sem_aviso'
    WHEN c.divergente THEN 'encerramento_com_outra_quantidade'
    -- Encerrada por Compras: basta ter chegado e sido aprovado o que ela aceitou.
    WHEN c.encerrada_com IS NOT NULL
      THEN CASE WHEN r.pecas < c.encerrada_com THEN 'compra_incompleta' END
    WHEN NOT r.ultimo_inteiro
      THEN CASE p_gatilho WHEN 'triagem_aprovada' THEN 'triagem_parcial' ELSE 'recebimento_com_divergencia' END
    WHEN COALESCE(c.quantidade, 0) <= 0 THEN 'quantidade_da_compra_nao_informada'
    WHEN r.pecas < c.quantidade THEN 'compra_incompleta'
  END
    FROM resumo r, compra c
$function$;

-- Parcela do saldo cuja conta está aberta, sem dinheiro pago nem PIX a caminho.
CREATE OR REPLACE FUNCTION private.saldo_ajustavel(p public.pagamento_solicitado_parcelas, c public.contas_pagar)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p.gatilho IN ('triagem_aprovada', 'recebimento_conferido')
     AND c.status IN ('pendente', 'vencido') AND COALESCE(c.valor_pago, 0) = 0
     AND NOT EXISTS (SELECT 1 FROM public.asaas_transfers t
                      WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))
$function$;

-- Recalcula as parcelas do saldo que ainda não foram pagas. Paga o total da compra menos as
-- peças que faltaram; o que já saiu além disso fica como valor a recuperar.
CREATE OR REPLACE FUNCTION private.aplica_encerramento(p_oc uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  e public.compras_encerradas%ROWTYPE;
  r record;
  v_total numeric;
  v_empresa uuid;
  v_numero text;
  v_faltante numeric;
  v_resta numeric;
  v_nova numeric;
  v_recuperar numeric := 0;
BEGIN
  SELECT * INTO e FROM public.compras_encerradas x
   WHERE x.supply_pedido_compra_id = p_oc AND x.aplicada_em IS NULL FOR UPDATE;
  IF NOT FOUND OR e.quantidade_total <> COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total) THEN
    RETURN;   -- quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê
  END IF;
  -- Ninguém paga enquanto o valor muda.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(p.valor_solicitado) FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
    INTO v_total, v_empresa, v_numero, v_resta
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = p_oc;
  IF v_total IS NULL THEN
    RETURN;   -- o pedido de pagamento ainda não chegou; aplica quando as parcelas nascerem
  END IF;
  -- Sem preço informado, o unitário é o total dividido pela quantidade comprada.
  v_faltante := LEAST(v_total, round(COALESCE(e.valor_faltante,
    v_total / e.quantidade_total * (e.quantidade_total - e.quantidade_final)), 2));
  v_resta := v_total - v_faltante - COALESCE(v_resta, 0);

  FOR r IN
    SELECT p.*, c.valor AS conta_valor
      FROM public.pagamento_solicitado_parcelas p
      JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
     WHERE p.supply_pedido_compra_id = p_oc AND private.saldo_ajustavel(p, c)
     ORDER BY p.parcela
  LOOP
    v_nova := LEAST(r.valor_solicitado, GREATEST(v_resta, 0));
    v_resta := v_resta - v_nova;
    v_recuperar := v_recuperar + GREATEST(COALESCE(r.credito_abatido, 0) - v_nova, 0);
    v_nova := GREATEST(v_nova - COALESCE(r.credito_abatido, 0), 0);
    IF v_nova < r.conta_valor THEN
      UPDATE public.contas_pagar c
         SET valor = v_nova,
             status = CASE WHEN v_nova = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', r.conta_valor, 'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
    END IF;
  END LOOP;

  UPDATE public.compras_encerradas x
     SET empresa_id = v_empresa, compra_numero = COALESCE(x.compra_numero, v_numero),
         valor_total = v_total, valor_faltante = v_faltante, valor_a_pagar = v_total - v_faltante,
         valor_a_recuperar = v_recuperar + GREATEST(-v_resta, 0), aplicada_em = now()
   WHERE x.supply_pedido_compra_id = p_oc;
END
$function$;

CREATE OR REPLACE FUNCTION private.encerrar_compra(p_evento_id uuid, p_oc uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_antes public.compras_encerradas%ROWTYPE;
  v_total numeric;
  v_final numeric;
  v_faltante numeric;
  v_itens jsonb;
BEGIN
  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  IF COALESCE(i.origem, '') NOT IN ('supply', 'promo_supply') THEN
    RAISE EXCEPTION 'compra.encerrada de origem não aceita: %', COALESCE(i.origem, '(vazia)');
  END IF;
  v_total := private.numero_ou_zero(i.dados ->> 'quantidade_total');
  v_final := private.numero_ou_zero(i.dados ->> 'quantidade_final');
  v_itens := CASE WHEN jsonb_typeof(i.dados -> 'itens') = 'array' AND i.dados -> 'itens' <> '[]'::jsonb THEN i.dados -> 'itens' END;
  IF v_total IS NULL OR v_final IS NULL OR v_total <= 0 OR v_final > v_total
     OR i.dados ->> 'quantidade_final' !~ '^[0-9]+([.][0-9]+)?$' THEN
    RAISE EXCEPTION 'compra.encerrada: quantidade_total e quantidade_final inválidas (% de %)',
      i.dados ->> 'quantidade_final', i.dados ->> 'quantidade_total';
  END IF;
  IF NULLIF(btrim(i.dados ->> 'motivo'), '') IS NULL THEN
    RAISE EXCEPTION 'compra.encerrada sem motivo';
  END IF;
  IF v_itens IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) x
                WHERE (x ->> 'quantidade_comprada') !~ '^[0-9]+([.][0-9]+)?$' OR (x ->> 'quantidade_aceita') !~ '^[0-9]+([.][0-9]+)?$'
                   OR (x ->> 'preco_unitario') !~ '^[0-9]+([.][0-9]+)?$'
                   OR x ->> 'quantidade_comprada' IS NULL OR x ->> 'quantidade_aceita' IS NULL OR x ->> 'preco_unitario' IS NULL
                   OR (x ->> 'quantidade_aceita')::numeric > (x ->> 'quantidade_comprada')::numeric)
       OR (SELECT (sum((x ->> 'quantidade_comprada')::numeric), sum((x ->> 'quantidade_aceita')::numeric))
             FROM jsonb_array_elements(v_itens) x) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra.encerrada: os itens não fecham com % de %', v_final, v_total;
    END IF;
    SELECT sum(((x ->> 'quantidade_comprada')::numeric - (x ->> 'quantidade_aceita')::numeric) * (x ->> 'preco_unitario')::numeric)
      INTO v_faltante FROM jsonb_array_elements(v_itens) x;
  ELSIF i.dados ->> 'preco_unitario' ~ '^[0-9]+([.][0-9]+)?$' THEN
    v_faltante := (v_total - v_final) * (i.dados ->> 'preco_unitario')::numeric;
  END IF;

  IF COALESCE(private.quantidade_da_compra(p_oc), 0) > 0 AND private.quantidade_da_compra(p_oc) <> v_total THEN
    RAISE EXCEPTION 'compra.encerrada fala de % peças, e o pedido de pagamento desta compra, de %',
      v_total, private.quantidade_da_compra(p_oc);
  END IF;

  INSERT INTO public.compras_encerradas
    (supply_pedido_compra_id, evento_id, compra_numero, quantidade_total, quantidade_final, motivo, valor_faltante, encerrada_em)
  VALUES (p_oc, p_evento_id, NULLIF(btrim(i.dados ->> 'compra_numero'), ''), v_total, v_final,
          btrim(i.dados ->> 'motivo'), round(v_faltante, 2), COALESCE(i.ocorrido_em, now()))
  -- Encerramento que ainda não mexeu em valor pode ser corrigido por um mais novo.
  ON CONFLICT (supply_pedido_compra_id) DO UPDATE SET evento_id = excluded.evento_id, compra_numero = excluded.compra_numero,
    quantidade_total = excluded.quantidade_total, quantidade_final = excluded.quantidade_final, motivo = excluded.motivo,
    valor_faltante = excluded.valor_faltante, encerrada_em = excluded.encerrada_em
    WHERE compras_encerradas.aplicada_em IS NULL AND excluded.encerrada_em >= compras_encerradas.encerrada_em;
  IF NOT FOUND THEN
    SELECT * INTO v_antes FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc;
    IF (v_antes.quantidade_total, v_antes.quantidade_final) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra já encerrada com % de %; chegou outro encerramento com % de %',
        v_antes.quantidade_final, v_antes.quantidade_total, v_final, v_total;
    END IF;
  END IF;
  PERFORM private.aplica_encerramento(p_oc);
END
$function$;

CREATE OR REPLACE FUNCTION private.liberar_parcelas(p_evento_id uuid, p_oc uuid, p_gatilho text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r record;
  n integer := 0;
  v_retido text;
  c_motivos constant text[] := ARRAY['triagem_parcial', 'recebimento_com_divergencia',
                                     'quantidade_da_compra_nao_informada', 'compra_incompleta',
                                     'encerramento_com_outra_quantidade'];
BEGIN
  IF p_gatilho = 'compra_encerrada' THEN
    PERFORM private.encerrar_compra(p_evento_id, p_oc);
    RETURN private.liberar_parcelas(p_evento_id, p_oc, 'triagem_aprovada')
         + private.liberar_parcelas(p_evento_id, p_oc, 'recebimento_conferido');
  END IF;
  -- Ninguém paga enquanto a liberação muda. Mesma ordem do pagamento: a conta, depois a parcela.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc AND p.gatilho = p_gatilho ORDER BY p.parcela FOR UPDATE OF c;
  v_retido := private.saldo_retido(p_oc, p_gatilho);
  IF v_retido = 'sem_aviso' THEN
    RETURN 0;   -- só no encerramento: a mercadoria ainda não chegou
  END IF;
  -- O aviso foi corrigido e a compra deixou de estar completa: retém de novo o que não foi pago.
  IF v_retido IS NOT NULL THEN
    FOR r IN
      UPDATE public.pagamento_solicitado_parcelas p
         SET liberacao_status = 'aguardando_gatilho', liberada_em = NULL, liberada_por_evento_id = NULL
        FROM public.contas_pagar c
       WHERE c.id = p.conta_pagar_id AND p.supply_pedido_compra_id = p_oc AND p.gatilho = p_gatilho
         AND p.liberacao_status = 'liberada' AND private.saldo_ajustavel(p, c)
      RETURNING p.conta_pagar_id
    LOOP
      UPDATE public.contas_pagar c
         SET tags = array_append(array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || p_gatilho), 'aguardando_' || p_gatilho),
             metadata = (COALESCE(c.metadata, '{}'::jsonb) - 'liberada_em' - 'liberada_por_evento_id')
                        || jsonb_build_object('liberacao', 'aguardando_gatilho', 'retida_de_novo_em', now(),
                                              'retida_por_evento_id', p_evento_id)
       WHERE c.id = r.conta_pagar_id;
    END LOOP;
  END IF;
  FOR r IN
    UPDATE public.pagamento_solicitado_parcelas p
       SET liberacao_status = CASE WHEN v_retido IS NULL THEN 'liberada' ELSE p.liberacao_status END,
           liberada_em = CASE WHEN v_retido IS NULL THEN now() END,
           liberada_por_evento_id = CASE WHEN v_retido IS NULL THEN p_evento_id END,
           pendencias = ARRAY(SELECT x FROM unnest(p.pendencias) x WHERE x <> ALL (c_motivos))
                        || CASE WHEN v_retido IS NULL THEN '{}'::text[] ELSE ARRAY[v_retido] END
     WHERE p.supply_pedido_compra_id = p_oc
       AND p.gatilho = p_gatilho
       AND p.liberacao_status = 'aguardando_gatilho'
       -- Parcela que o encerramento zerou: não há o que pagar.
       AND NOT EXISTS (SELECT 1 FROM public.contas_pagar c
                        WHERE c.id = p.conta_pagar_id AND c.status = 'cancelado'
                          AND c.metadata ? 'valor_antes_do_encerramento')
    RETURNING p.*
  LOOP
    IF v_retido IS NOT NULL THEN
      CONTINUE;
    END IF;
    n := n + 1;
    UPDATE public.contas_pagar c
       SET tags = array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || r.gatilho),
           metadata = COALESCE(c.metadata, '{}'::jsonb)
                      || jsonb_build_object('liberacao', 'liberada', 'liberada_em', now(),
                                            'liberada_por_evento_id', p_evento_id)
     WHERE c.id = r.conta_pagar_id;
    PERFORM private.finance_fato_publicar(
      'conta_pagar.liberada', 'finance',
      jsonb_build_object('conta_pagar_id', r.conta_pagar_id, 'parcela', r.parcela,
                         'gatilho', r.gatilho, 'empresa_id', r.empresa_id,
                         'fornecedor_id', r.fornecedor_id),
      jsonb_build_object('supply_pedido_compra_id', r.supply_pedido_compra_id::text),
      'conta_pagar.liberada:' || r.parcela_chave
    );
  END LOOP;
  RETURN n;
END
$function$;
REVOKE ALL ON FUNCTION private.numero_ou_zero(text), private.gatilho_do_evento(text),
  private.quantidade_da_compra(uuid, jsonb), private.saldo_retido(uuid, text, jsonb), private.aplica_encerramento(uuid),
  private.saldo_ajustavel(public.pagamento_solicitado_parcelas, public.contas_pagar),
  private.encerrar_compra(uuid, uuid), private.liberar_parcelas(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;

-- Segunda porta: o aviso ou o encerramento chegou antes do pedido de pagamento. Mesma regra.
CREATE OR REPLACE FUNCTION private.processar_pagamento_solicitado(p_evento_id uuid, p_origem text, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc            uuid := private.oc_do_evento(p_ids, p_dados);
  v_compra        jsonb := p_dados -> 'compra';
  v_fav           jsonb := p_dados -> 'favorecido';
  v_emp           jsonb := p_dados -> 'empresa_pagadora';
  v_parcelas      jsonb := p_dados -> 'parcelas';
  v_numero        text := NULLIF(btrim(v_compra ->> 'numero'), '');
  v_total         numeric;
  v_cnpj_forn     text := regexp_replace(COALESCE(v_fav ->> 'cnpj', ''), '\D', '', 'g');
  v_cnpj_emp      text := regexp_replace(COALESCE(v_emp ->> 'cnpj', ''), '\D', '', 'g');
  v_razao         text := NULLIF(btrim(v_fav ->> 'razao_social'), '');
  v_forma         text := NULLIF(btrim(p_dados ->> 'forma_pagamento'), '');
  v_banco         text := NULLIF(btrim(p_dados ->> 'banco_pagador'), '');
  v_prioridade    text := NULLIF(btrim(p_dados ->> 'prioridade'), '');
  v_solicitante   uuid;
  v_empresa_id    uuid;
  v_fornecedor_id uuid;
  v_cc_id         uuid;
  v_n             integer;
  v_soma          numeric := 0;
  v_item          jsonb;
  v_k             integer;
  v_valor         numeric;
  v_gatilho       text;
  v_liberada      boolean;
  v_venc          date;
  v_pend_base     text[] := '{}';
  v_pend          text[];
  v_conta_id      uuid;
  v_abatido       numeric;
  v_resto         numeric;
  v_cred          record;
  v_uso           numeric;
  v_usos          jsonb;
  v_criadas       integer := 0;
  v_ja_existiam   integer := 0;
  v_chave_pix_ok  boolean;
  v_distintas     integer;
  v_min           integer;
  v_max           integer;
  v_residuo       numeric;
  v_evento_liberador uuid;
  v_retido        text;
BEGIN
  -- Checagem de dados completos: o que falta aqui recusa o evento inteiro.
  IF v_oc IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado sem a OC (dados.compra.id / ids.supply_pedido_compra_id)';
  END IF;
  IF jsonb_typeof(v_parcelas) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem a lista de parcelas', v_oc;
  END IF;
  v_n := jsonb_array_length(v_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com % parcelas (aceito: 1 a 12)', v_oc, v_n;
  END IF;
  BEGIN
    v_total := (v_compra ->> 'valor_total')::numeric;
  EXCEPTION WHEN others THEN
    v_total := NULL;
  END;
  IF v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem valor total', v_oc;
  END IF;
  IF length(v_cnpj_forn) <> 14 OR v_razao IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem favorecido completo (CNPJ e razão social)', v_oc;
  END IF;
  IF length(v_cnpj_emp) <> 14 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem o CNPJ da empresa pagadora', v_oc;
  END IF;
  IF v_prioridade IS NOT NULL AND v_prioridade NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com prioridade inválida: %', v_oc, v_prioridade;
  END IF;
  IF (p_dados ->> 'solicitante_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_solicitante := (p_dados ->> 'solicitante_id')::uuid;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_parcelas) LOOP
    IF COALESCE(v_item ->> 'gatilho', '') NOT IN
         ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'OC %: gatilho de parcela inválido: %', v_oc, COALESCE(v_item ->> 'gatilho', '(vazio)');
    END IF;
    IF COALESCE(v_item ->> 'parcela', '') !~ '^[0-9]{1,2}$'
       OR COALESCE((v_item ->> 'valor')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'OC %: parcela sem número ou sem valor positivo', v_oc;
    END IF;
    v_soma := v_soma + (v_item ->> 'valor')::numeric;
  END LOOP;
  SELECT count(DISTINCT (value ->> 'parcela')::int),
         min((value ->> 'parcela')::int),
         max((value ->> 'parcela')::int)
    INTO v_distintas, v_min, v_max
    FROM jsonb_array_elements(v_parcelas);
  IF v_distintas <> v_n THEN
    RAISE EXCEPTION 'OC %: número de parcela repetido', v_oc;
  END IF;
  -- Numeração obrigatoriamente 1..N: com buraco (ex.: só a parcela 2) a conta
  -- nasceria "parcela 2/1" e o total de parcelas ficaria errado.
  IF v_min <> 1 OR v_max <> v_n THEN
    RAISE EXCEPTION 'OC %: numeração de parcelas deve ser contígua de 1 a % (recebido: % a %)',
      v_oc, v_n, v_min, v_max;
  END IF;
  -- Soma divergente recusa. Resíduo de arredondamento de até 1 centavo é
  -- aceito (o percentual vem do Supply), mas fica registrado na conta em
  -- metadata.residuo_centavos: nada é absorvido em silêncio.
  v_residuo := round(v_soma - v_total, 2);
  IF abs(v_residuo) > 0.01 THEN
    RAISE EXCEPTION 'OC %: parcelas somam % e a compra vale %', v_oc, v_soma, v_total;
  END IF;

  -- Empresa pagadora (B6): pelo CNPJ; desconhecida recusa (pagar pela empresa
  -- errada é problema fiscal; nada de "empresa padrão").
  SELECT e.id INTO v_empresa_id
    FROM public.empresas e
   WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') = v_cnpj_emp
   ORDER BY e.ativo DESC, e.created_at
   LIMIT 1;
  IF v_empresa_id IS NULL THEN
    RAISE EXCEPTION 'OC %: empresa pagadora com CNPJ % não está cadastrada no Finance', v_oc, v_cnpj_emp;
  END IF;

  -- Serializa os pedidos da mesma OC (dois eventos ao mesmo tempo).
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));

  -- Pedido reenviado: valor e parcelas são os do primeiro. Parcela a mais criaria uma conta além do
  -- valor da compra; o Supply cancela e refaz.
  IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = v_oc)
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_parcelas) x
                  WHERE NOT EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                                     WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = (x.value ->> 'parcela')::int)) THEN
    RAISE EXCEPTION 'OC %: já existe pedido de pagamento com % parcela(s) e chegou outro com %', v_oc,
      (SELECT count(*) FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = v_oc), v_n;
  END IF;

  -- Favorecido por referência ao cadastro: fornecedor do Finance pelo CNPJ (da
  -- empresa pagadora ou sem empresa); ausente → cadastrado aqui, sem chave PIX
  -- (a chave só vale depois de validada, PR #772).
  --
  -- `fornecedores.cnpj` é UNIQUE global: dois pedidos de OCs diferentes com o
  -- mesmo CNPJ ainda não cadastrado colidiriam no INSERT (o perdedor perderia o
  -- evento inteiro). Trava pelo CNPJ normalizado serializa o cadastro — a
  -- consulta logo abaixo, já com a trava, enxerga a linha gravada pelo outro.
  PERFORM pg_advisory_xact_lock(hashtextextended('fornecedor.cnpj:' || v_cnpj_forn, 0));
  SELECT f.id INTO v_fornecedor_id
    FROM public.fornecedores f
   WHERE regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') = v_cnpj_forn
     AND (f.empresa_id = v_empresa_id OR f.empresa_id IS NULL)
   ORDER BY (f.empresa_id = v_empresa_id) DESC NULLS LAST, f.ativo DESC, f.created_at
   LIMIT 1;
  IF v_fornecedor_id IS NULL THEN
    INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id, ativo, observacoes)
    VALUES (left(v_razao, 255), v_cnpj_forn, v_empresa_id, true,
            'Cadastrado pelo pedido de pagamento do Promo Supply (RB-009). Chave PIX ainda não validada.')
    RETURNING id INTO v_fornecedor_id;
    v_pend_base := v_pend_base || 'fornecedor_cadastrado_pelo_pedido'::text;
  END IF;

  IF p_dados #>> '{centro_custo,code}' IS NOT NULL THEN
    SELECT c.id INTO v_cc_id
      FROM public.centros_custo c
     WHERE c.empresa_id = v_empresa_id AND c.codigo = p_dados #>> '{centro_custo,code}'
       AND COALESCE(c.ativo, true)
     LIMIT 1;
    IF v_cc_id IS NULL THEN
      v_pend_base := v_pend_base || 'centro_custo_sem_correspondencia'::text;
    END IF;
  END IF;

  IF v_banco IS NULL THEN
    v_pend_base := v_pend_base || 'banco_pagador_ausente'::text;
  END IF;
  IF COALESCE(v_forma, 'pix') = 'pix' THEN
    v_chave_pix_ok := false;
    IF to_regclass('public.fornecedor_chaves_pix') IS NOT NULL THEN
      EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.fornecedor_chaves_pix k
                               WHERE k.fornecedor_id = $1 AND k.status = ''validada'')'
         INTO v_chave_pix_ok USING v_fornecedor_id;
    END IF;
    IF NOT v_chave_pix_ok THEN
      v_pend_base := v_pend_base || 'chave_pix_validada_ausente'::text;
    END IF;
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(v_parcelas) ORDER BY (value ->> 'parcela')::int
  LOOP
    v_k := (v_item ->> 'parcela')::int;
    v_valor := round((v_item ->> 'valor')::numeric, 2);
    v_gatilho := v_item ->> 'gatilho';
    v_venc := COALESCE(NULLIF(v_item ->> 'vencimento', '')::date, CURRENT_DATE);

    IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = v_k) THEN
      v_ja_existiam := v_ja_existiam + 1;   -- nunca duas contas para a mesma parcela
      -- O valor também é o do primeiro; se veio outro, quem cuida do pagamento precisa ver.
      UPDATE public.pagamento_solicitado_parcelas p
         SET pendencias = array_append(array_remove(p.pendencias, 'valor_mudou_no_supply'), 'valor_mudou_no_supply')
       WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = v_k AND p.valor_solicitado <> v_valor;
      CONTINUE;
    END IF;

    -- Liberada: entrada sempre; as outras se o evento do gatilho já chegou.
    -- Guarda o evento que liberou: a parcela nasce 'liberada' e o
    -- `liberar_parcelas` não volta nela (só mexe em 'aguardando_gatilho'), então
    -- sem isso a trilha de auditoria da liberação ficaria vazia para sempre.
    v_evento_liberador := NULL;
    v_retido := private.saldo_retido(v_oc, v_gatilho, v_compra);
    IF v_gatilho <> 'entrada' AND v_retido IS NULL THEN
      SELECT i.evento_id INTO v_evento_liberador
        FROM public.evento_inbox i
       WHERE private.gatilho_do_evento(i.tipo) = v_gatilho
         AND private.oc_do_evento(i.ids, i.dados) = v_oc
       ORDER BY i.recebido_em DESC
       LIMIT 1;
    END IF;
    v_liberada := v_gatilho = 'entrada' OR v_evento_liberador IS NOT NULL;
    v_pend := v_pend_base;
    IF v_retido <> 'sem_aviso' THEN
      v_pend := v_pend || v_retido;
    END IF;
    v_conta_id := gen_random_uuid();

    -- Crédito do fornecedor (B7): FIFO, mesma empresa pagadora. Calculado antes
    -- de gravar a conta: ela já nasce com o valor a pagar (sem UPDATE depois).
    v_abatido := 0;
    v_resto := v_valor;
    v_usos := '[]'::jsonb;
    FOR v_cred IN
      SELECT c.id, c.saldo FROM public.fornecedor_creditos c
       WHERE c.fornecedor_id = v_fornecedor_id AND c.empresa_id = v_empresa_id
         AND c.status = 'ativo' AND c.saldo > 0
       ORDER BY c.criado_em, c.id
       FOR UPDATE
    LOOP
      EXIT WHEN v_resto <= 0;
      v_uso := least(v_cred.saldo, v_resto);
      UPDATE public.fornecedor_creditos
         SET saldo = saldo - v_uso,
             status = CASE WHEN saldo - v_uso = 0 THEN 'esgotado' ELSE status END
       WHERE id = v_cred.id;
      v_usos := v_usos || jsonb_build_object('credito_id', v_cred.id, 'valor', v_uso);
      v_abatido := v_abatido + v_uso;
      v_resto := v_resto - v_uso;
    END LOOP;
    IF v_resto = 0 THEN
      v_pend := '{}';    -- quitada pelo crédito: nada a pagar, nada pendente
    END IF;

    INSERT INTO public.contas_pagar (
      id, descricao, valor, data_vencimento, status, valor_pago, data_pagamento,
      fornecedor_id, fornecedor_nome, empresa_id, centro_custo_id, forma_pagamento,
      numero_documento, observacoes, parcela_atual, total_parcelas, tags, metadata
    ) VALUES (
      v_conta_id,
      left(format('OC %s — parcela %s/%s — %s', COALESCE(v_numero, v_oc::text), v_k, v_n, v_razao), 255),
      v_resto, v_venc,
      -- Quitada pelo crédito: só registro (status pago, nada pago em dinheiro).
      CASE WHEN v_resto = 0 THEN 'pago' ELSE 'pendente' END,
      CASE WHEN v_resto = 0 THEN 0 END,
      CASE WHEN v_resto = 0 THEN CURRENT_DATE END,
      v_fornecedor_id, left(v_razao, 255), v_empresa_id, v_cc_id,
      CASE WHEN v_resto = 0 THEN 'credito_fornecedor' ELSE v_forma END,
      format('OC %s/%s', COALESCE(v_numero, v_oc::text), v_k),
      format('Pedido de pagamento do Promo Supply. Gatilho: %s.', v_gatilho)
        || CASE WHEN v_abatido > 0
                THEN format(' Crédito do fornecedor abatido: R$ %s (parcela pedida: R$ %s).', v_abatido, v_valor)
                ELSE '' END,
      v_k, v_n,
      CASE WHEN v_liberada OR v_resto = 0 THEN ARRAY['supply'] ELSE ARRAY['supply', 'aguardando_' || v_gatilho] END,
      jsonb_strip_nulls(jsonb_build_object(
        'origem', 'promo_supply', 'evento_id', p_evento_id,
        'supply_pedido_compra_id', v_oc, 'compra_numero', v_numero,
        'parcela', v_k, 'total_parcelas', v_n, 'gatilho', v_gatilho,
        'liberacao', CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
        'supply_pagamento_id', v_item ->> 'pagamento_id',
        'solicitante_supply_id', v_solicitante, 'prioridade', v_prioridade,
        'banco_pagador', v_banco, 'centro_custo_supply', p_dados -> 'centro_custo',
        'valor_solicitado', v_valor,
        'credito_abatido', NULLIF(v_abatido, 0),
        'liberada_por_evento_id', v_evento_liberador,
        'residuo_centavos', NULLIF(v_residuo, 0),
        'pendencias', CASE WHEN cardinality(v_pend) > 0 THEN to_jsonb(v_pend) END
      ))
    );

    INSERT INTO public.fornecedor_credito_usos (credito_id, empresa_id, conta_pagar_id, valor)
    SELECT (u ->> 'credito_id')::uuid, v_empresa_id, v_conta_id, (u ->> 'valor')::numeric
      FROM jsonb_array_elements(v_usos) u;

    INSERT INTO public.pagamento_solicitado_parcelas (
      evento_id, origem, supply_pedido_compra_id, compra_numero, parcela, total_parcelas,
      parcela_chave, supply_pagamento_id, gatilho, liberacao_status, liberada_em,
      liberada_por_evento_id,
      percentual, valor_solicitado, credito_abatido, conta_pagar_id, empresa_id,
      fornecedor_id, solicitante_id, prioridade, pendencias
    ) VALUES (
      p_evento_id, COALESCE(p_origem, 'promo_supply'), v_oc, v_numero, v_k, v_n,
      COALESCE(NULLIF(v_item ->> 'idempotency_key', ''), v_oc::text || ':' || v_k::text),
      CASE WHEN (v_item ->> 'pagamento_id') ~* '^[0-9a-f-]{36}$' THEN (v_item ->> 'pagamento_id')::uuid END,
      v_gatilho,
      CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
      CASE WHEN v_liberada THEN now() END,
      v_evento_liberador,
      NULLIF(v_item ->> 'percentual', '')::numeric, v_valor, v_abatido, v_conta_id, v_empresa_id,
      v_fornecedor_id, v_solicitante, v_prioridade, v_pend
    );

    -- Gancho do RB-024 (tarefa "Pagar fornecedor"): sem destino, fica na outbox.
    PERFORM private.finance_fato_publicar(
      'conta_pagar.criada', 'finance',
      jsonb_build_object('conta_pagar_id', v_conta_id, 'parcela', v_k, 'total_parcelas', v_n,
                         'gatilho', v_gatilho, 'liberada', v_liberada, 'valor', v_resto,
                         'credito_abatido', v_abatido, 'empresa_id', v_empresa_id,
                         'fornecedor_id', v_fornecedor_id, 'prioridade', v_prioridade,
                         'solicitante_supply_id', v_solicitante, 'pendencias', to_jsonb(v_pend)),
      jsonb_build_object('supply_pedido_compra_id', v_oc::text),
      'conta_pagar.criada:' || v_oc::text || ':' || v_k::text
    );
    v_criadas := v_criadas + 1;
  END LOOP;

  -- O Supply reenviou o pedido com outra quantidade. Valor e parcelas seguem os do primeiro;
  -- quem cuida do pagamento precisa ver.
  IF v_ja_existiam > 0 AND private.numero_ou_zero(v_compra ->> 'quantidade_total') <> private.quantidade_da_compra(v_oc) THEN
    UPDATE public.pagamento_solicitado_parcelas p
       SET pendencias = array_append(array_remove(p.pendencias, 'quantidade_mudou_no_supply'), 'quantidade_mudou_no_supply')
     WHERE p.supply_pedido_compra_id = v_oc;
  END IF;
  -- Compra encerrada antes deste pedido: as parcelas nascem e já são ajustadas.
  PERFORM private.aplica_encerramento(v_oc);
  RETURN jsonb_build_object('oc', v_oc, 'criadas', v_criadas, 'ja_existiam', v_ja_existiam);
END
$function$;
