-- =============================================================================
-- E723: informar o atraso do cliente (1, 15, 30 e 45 dias) e quem liberou
-- =============================================================================
-- Regras do dono (20-DECISOES-DINHEIRO.md, decisoes 2, 3 e 4):
--   * 1 dia:      o vendedor e avisado (so ele);
--   * 15 dias:    o cliente so compra pagando ANTES da entrega;
--   * 30 dias:    so pagando tudo antes de PRODUZIR;
--   * 45 dias:    nenhum pedido novo sem acordo;
--   * excecao:    quem libera uma venda e a Danila (uma excecao por pedido);
--                 a partir de 45 dias, a Danila E o dono (decisao 4).
--   * pagou:      volta ao normal sozinho; se restar outro titulo vencido, a
--                 faixa passa a ser a do maior atraso que sobrou.
--   * a faixa e a do pedido: pedido de outro cliente nunca entra na conta.
--
-- Como funciona:
--   * "atraso" = dias corridos entre o vencimento e hoje (America/Sao_Paulo) do
--     titulo de AQUELE cliente e AQUELE pedido que ainda se deve;
--   * `cliente_situacao_credito` guarda a conta pronta (uma linha por
--     cliente/pedido), recalculada pelo gatilho de `contas_receber` (cancelamento,
--     baixa, vencimento novo) e pela rotina diaria `recalcular_atraso_dos_clientes`;
--     recalcular nao depende da hora: rodar duas vezes no mesmo dia da o mesmo
--     resultado (grava so quando muda);
--   * `venda_excecoes` guarda a liberacao, uma validade por (empresa, pedido);
--     duas conexoes liberando ao mesmo tempo continuam dando UMA validade — a
--     segunda precisa de uma identidade que ainda nao liberou (indice unico);
--   * o papel e conferido no servidor, pelo mecanismo que ja existe:
--     `papeis_alcada_pagamento` (diretora_financeira) e `user_roles` (admin);
--     nunca por nome ou e-mail.
--
-- LACUNAS (a ordem manda registrar, nao escolher por conta propria):
--   1. Pagamento PARCIAL e acordo: o DOMINIO nao define a faixa (a ordem manda
--      seguir a secao 9). Aqui o titulo parcial continua contando pelo atraso em
--      aberto — mesma conta de titulo vencido.
--   2. Qual sistema BLOQUEIA o pedido (venda/producao) e de quem e o Supply: a
--      trava em si e do sistema que emite o pedido (`pode_vender_para` devolve
--      liberado + motivo; `venda_excecao_valida` diz se aquele pedido ja esta
--      liberado). Nenhuma tela deste app trava pedido — ele nao emite venda.
--   3. Aviso ao vendedor (1 dia) e o "informar o atraso": e leitura pronta em
--      `cliente_situacao_credito.vendedor_avisar`; o envio continua desligado
--      (decisao do dono: nada automatico para cliente).

-- 1. A conta pronta por cliente e pedido -------------------------------------
CREATE TABLE IF NOT EXISTS public.cliente_situacao_credito (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE RESTRICT,
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  cliente_nome text NOT NULL CHECK (btrim(cliente_nome) <> ''),
  -- Pedido com saldo em aberto (mesmo vocabulario de contas_receber.pedido_numero).
  pedido_numero text NOT NULL CHECK (btrim(pedido_numero) <> ''),
  -- Dias corridos do titulo vencido mais antigo deste pedido que segue em aberto
  -- (0 = em dia). NULL = este cliente/pedido nao tem mais titulo em aberto.
  dias_atraso integer CHECK (dias_atraso IS NULL OR dias_atraso >= 0),
  -- 0 = normal, 1, 15, 30, 45 (a faixa que vale para a venda).
  faixa integer NOT NULL DEFAULT 0 CHECK (faixa IN (0, 1, 15, 30, 45)),
  -- Como a venda deste pedido fica: normal, paga_antes_de_entregar,
  -- paga_tudo_antes_de_produzir, sem_pedido_novo_sem_acordo.
  condicao text NOT NULL DEFAULT 'normal'
    CHECK (condicao = ANY (ARRAY['normal', 'paga_antes_de_entregar',
      'paga_tudo_antes_de_produzir', 'sem_pedido_novo_sem_acordo']::text[])),
  -- 1 dia de atraso: avisar o vendedor (decisao 2).
  vendedor_avisar boolean NOT NULL DEFAULT false,
  -- Valor ainda devido neste pedido (titulos nao quitados e nao cancelados).
  saldo_devedor numeric(15,2) NOT NULL DEFAULT 0 CHECK (saldo_devedor >= 0),
  qtd_titulos_abertos integer NOT NULL DEFAULT 0 CHECK (qtd_titulos_abertos >= 0),
  -- Vencimento do titulo que definiu o atraso (a data que a tela mostra).
  vencimento_mais_antigo date,
  calculado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cliente_situacao_credito_faixa_conta CHECK (
    (dias_atraso IS NULL AND faixa = 0 AND condicao = 'normal')
    OR (dias_atraso = 0 AND faixa = 0 AND condicao = 'normal')
    OR (dias_atraso BETWEEN 1 AND 14 AND faixa = 1 AND condicao = 'normal')
    OR (dias_atraso BETWEEN 15 AND 29 AND faixa = 15 AND condicao = 'paga_antes_de_entregar')
    OR (dias_atraso BETWEEN 30 AND 44 AND faixa = 30 AND condicao = 'paga_tudo_antes_de_produzir')
    OR (dias_atraso >= 45 AND faixa = 45 AND condicao = 'sem_pedido_novo_sem_acordo')
  ),
  CONSTRAINT cliente_situacao_credito_vendedor_so_na_faixa_1 CHECK (NOT vendedor_avisar OR faixa = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cliente_situacao_credito_pedido
  ON public.cliente_situacao_credito (empresa_id, cliente_id, pedido_numero);
CREATE INDEX IF NOT EXISTS idx_cliente_situacao_credito_faixa
  ON public.cliente_situacao_credito (empresa_id, faixa) WHERE faixa > 0;
CREATE INDEX IF NOT EXISTS idx_cliente_situacao_credito_cliente_id_fk
  ON public.cliente_situacao_credito (cliente_id);

COMMENT ON TABLE public.cliente_situacao_credito IS
  'E723: atraso do cliente por pedido (1, 15, 30 e 45 dias) e o que a venda pode fazer. Recalculada pelo gatilho de contas_receber e pela rotina diaria.';
COMMENT ON COLUMN public.cliente_situacao_credito.faixa IS
  '0 normal; 1 aviso ao vendedor; 15 paga antes de entregar; 30 paga tudo antes de produzir; 45 sem pedido novo sem acordo (decisoes 2 e 3 do dono).';
COMMENT ON COLUMN public.cliente_situacao_credito.dias_atraso IS
  'Dias corridos do titulo vencido mais antigo do MESMO cliente e pedido que continua em aberto. Pagou tudo: vira 0/normal.';

-- 2. A liberacao da excecao, uma por pedido --------------------------------
CREATE TABLE IF NOT EXISTS public.venda_excecoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE RESTRICT,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE RESTRICT,
  cliente_nome text NOT NULL CHECK (btrim(cliente_nome) <> ''),
  pedido_numero text NOT NULL CHECK (btrim(pedido_numero) <> ''),
  -- Faixa em que a excecao foi concedida: com 45 dias ela so vale com as duas.
  faixa integer NOT NULL CHECK (faixa IN (1, 15, 30, 45)),
  -- 45 dias ou mais: exige tambem a segunda assinatura do dono.
  precisa_de_dono boolean NOT NULL DEFAULT false,
  -- Quem liberou (a Danila) e, com 45 dias, tambem o dono.
  liberado_por uuid NOT NULL,
  dono_liberou uuid,
  justificativa text NOT NULL CHECK (btrim(justificativa) <> ''),
  liberado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  validade_ate timestamptz NOT NULL DEFAULT 'infinity',
  revogado_por uuid,
  revogado_em timestamptz,
  -- Pode faltar a segunda assinatura enquanto o pedido ainda nao chegou a 45
  -- dias (a Danila libera sozinha e o dono assina quando o pedido chega la).
  CONSTRAINT venda_excecoes_dono_confere CHECK (
    -- A primeira assinatura e sempre da Diretora Financeira (decisao 4).
    -- dono_liberou NULL = pendente da segunda assinatura do dono (qualquer faixa).
    -- dono_liberou preenchido = o dono completou (exige 45 dias e pessoas diferentes).
    dono_liberou IS NULL OR (faixa >= 45 AND dono_liberou <> liberado_por)
  )
);
-- Uma validade por pedido: a segunda liberacao simultanea nao cria outra.
CREATE UNIQUE INDEX IF NOT EXISTS uq_venda_excecoes_valida_por_pedido
  ON public.venda_excecoes (empresa_id, pedido_numero) WHERE revogado_em IS NULL;
CREATE INDEX IF NOT EXISTS idx_venda_excecoes_cliente_id_fk
  ON public.venda_excecoes (cliente_id);
CREATE INDEX IF NOT EXISTS idx_venda_excecoes_pedido ON public.venda_excecoes (pedido_numero);

-- A trava do dono admite a segunda assinatura pendente ate o pedido chegar a 45 dias.
ALTER TABLE public.venda_excecoes DROP CONSTRAINT IF EXISTS venda_excecoes_dono_confere;
ALTER TABLE public.venda_excecoes ADD CONSTRAINT venda_excecoes_dono_confere CHECK (
  -- A primeira assinatura e sempre da Diretora Financeira (decisao 4).
  -- dono_liberou NULL = pendente da segunda assinatura do dono (qualquer faixa).
  -- dono_liberou preenchido = o dono completou (exige 45 dias e pessoas diferentes).
  dono_liberou IS NULL OR (faixa >= 45 AND dono_liberou <> liberado_por)
);

COMMENT ON TABLE public.venda_excecoes IS
  'E723: pedido liberado apesar do atraso do cliente. Uma validade por pedido; com 45 dias exige a Danila E o dono (decisao 4).';
COMMENT ON COLUMN public.venda_excecoes.precisa_de_dono IS
  'true a partir de 45 dias: so vale com a Danila E o dono; false ate 44 dias: a Danila assina sozinha.';

-- 3. Permissoes -------------------------------------------------------------
ALTER TABLE public.cliente_situacao_credito ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venda_excecoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cliente_situacao_credito, public.venda_excecoes
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.cliente_situacao_credito, public.venda_excecoes TO authenticated, service_role;
GRANT INSERT, UPDATE ON public.venda_excecoes TO service_role;

DROP POLICY IF EXISTS cliente_situacao_credito_leitura ON public.cliente_situacao_credito;
CREATE POLICY cliente_situacao_credito_leitura ON public.cliente_situacao_credito
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS venda_excecoes_leitura ON public.venda_excecoes;
CREATE POLICY venda_excecoes_leitura ON public.venda_excecoes
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
    AND public.empresa_acessivel(empresa_id)
  );
-- Escrita so pela funcao `liberar_excecao_venda` (SECURITY DEFINER): ninguem
-- grava liberacao direto pela API, e a trilha guarda quem, de quando e por que.

-- 4. Quem e a Danila e quem e o dono ---------------------------------------
-- Mecanismo ja existente: `papeis_alcada_pagamento` (papel ativo) e `user_roles`
-- (admin ativo e na validade). Nada de nome ou e-mail fixo no codigo.
CREATE OR REPLACE FUNCTION private.e_diretora_financeira(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.papeis_alcada_pagamento p
     WHERE p.user_id = p_user_id
       AND p.ativo
       AND p.papel = 'diretora_financeira'
  );
$fn$;
REVOKE ALL ON FUNCTION private.e_diretora_financeira(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.e_diretora_financeira(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.e_dono_do_financeiro(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles r
     WHERE r.user_id = p_user_id
       AND r.role = 'admin'::public.app_role
       AND COALESCE(r.is_active, true)
       AND (r.expires_at IS NULL OR r.expires_at > now())
  );
$fn$;
REVOKE ALL ON FUNCTION private.e_dono_do_financeiro(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.e_dono_do_financeiro(uuid) TO authenticated;

-- A faixa a partir dos dias de atraso. Uma conta so, usada pelo calculo e pela
-- liberacao: tela e servidor nunca divergem.
CREATE OR REPLACE FUNCTION private.faixa_do_atraso(p_dias integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT CASE
    WHEN COALESCE(p_dias, 0) >= 45 THEN 45
    WHEN p_dias >= 30 THEN 30
    WHEN p_dias >= 15 THEN 15
    WHEN p_dias >= 1  THEN 1
    ELSE 0
  END;
$fn$;
REVOKE ALL ON FUNCTION private.faixa_do_atraso(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.faixa_do_atraso(integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.condicao_da_faixa(p_faixa integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT CASE p_faixa
    WHEN 45 THEN 'sem_pedido_novo_sem_acordo'
    WHEN 30 THEN 'paga_tudo_antes_de_produzir'
    WHEN 15 THEN 'paga_antes_de_entregar'
    WHEN 1  THEN 'normal'
    ELSE 'normal'
  END;
$fn$;
REVOKE ALL ON FUNCTION private.condicao_da_faixa(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.condicao_da_faixa(integer) TO authenticated, service_role;

-- 5. O calculo, um pedido por vez (chamado pelo gatilho e pela rotina) -------
CREATE OR REPLACE FUNCTION private.recalcular_situacao_do_pedido(
  p_empresa_id uuid,
  p_cliente_id uuid,
  p_pedido_numero text,
  p_hoje date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_hoje date := COALESCE(p_hoje, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
  v_pedido text := btrim(COALESCE(p_pedido_numero, ''));
  v_nome text;
  v_dias integer;
  v_venc date;
  v_saldo numeric(15,2);
  v_qtd integer;
  v_faixa integer;
  v_anterior public.cliente_situacao_credito%ROWTYPE;
BEGIN
  IF p_empresa_id IS NULL OR p_cliente_id IS NULL OR v_pedido = '' THEN
    RETURN jsonb_build_object('recalculado', false, 'motivo', 'chave_incompleta');
  END IF;

  SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome)
    INTO v_nome
    FROM public.clientes c WHERE c.id = p_cliente_id;

  -- So o que desse cliente e desse pedido ainda se deve. Titulo quitado,
  -- cancelado ou apagado nao conta: pagou tudo, o cliente volta ao normal.
  SELECT floor(max(v_hoje - cr.data_vencimento))::integer,
         COALESCE(sum(GREATEST(COALESCE(cr.valor, 0) - COALESCE(cr.valor_recebido, 0), 0)), 0)::numeric(15,2),
         count(*)
    INTO v_dias, v_saldo, v_qtd
    FROM public.contas_receber cr
   WHERE cr.empresa_id = p_empresa_id
     AND cr.cliente_id = p_cliente_id
     AND btrim(COALESCE(cr.pedido_numero, '')) = v_pedido
     AND cr.deleted_at IS NULL
     AND cr.status NOT IN ('pago', 'recebido', 'cancelado','em_acordo');

  v_dias := GREATEST(COALESCE(v_dias, 0), 0);
  v_faixa := private.faixa_do_atraso(v_dias);

  SELECT cr.data_vencimento INTO v_venc
    FROM public.contas_receber cr
   WHERE cr.empresa_id = p_empresa_id
     AND cr.cliente_id = p_cliente_id
     AND btrim(COALESCE(cr.pedido_numero, '')) = v_pedido
     AND cr.deleted_at IS NULL
     AND cr.status NOT IN ('pago', 'recebido', 'cancelado','em_acordo')
     AND cr.data_vencimento < v_hoje
   ORDER BY cr.data_vencimento ASC
   LIMIT 1;

  SELECT * INTO v_anterior FROM public.cliente_situacao_credito
   WHERE empresa_id = p_empresa_id AND cliente_id = p_cliente_id
     AND pedido_numero = v_pedido;

  IF v_qtd = 0 THEN
    -- Sem nada em aberto: a linha sai (nao guarda dado velho dizendo que deve).
    DELETE FROM public.cliente_situacao_credito
     WHERE empresa_id = p_empresa_id AND cliente_id = p_cliente_id
       AND pedido_numero = v_pedido;
    RETURN jsonb_build_object('recalculado', true, 'faixa', 0, 'dias_atraso', 0,
                              'situacao', 'sem_saldo', 'apagou_linha', FOUND);
  END IF;

  IF v_anterior.id IS NOT NULL
     AND v_anterior.dias_atraso IS NOT DISTINCT FROM v_dias
     AND v_anterior.faixa = v_faixa
     AND v_anterior.saldo_devedor = v_saldo
     AND v_anterior.qtd_titulos_abertos = v_qtd
     AND v_anterior.vencimento_mais_antigo IS NOT DISTINCT FROM v_venc
     AND v_anterior.cliente_nome = COALESCE(v_nome, v_anterior.cliente_nome) THEN
    RETURN jsonb_build_object('recalculado', true, 'mudou', false, 'faixa', v_faixa,
                              'dias_atraso', v_dias);
  END IF;

  INSERT INTO public.cliente_situacao_credito
    (empresa_id, cliente_id, cliente_nome, pedido_numero, dias_atraso, faixa, condicao,
     vendedor_avisar, saldo_devedor, qtd_titulos_abertos, vencimento_mais_antigo, calculado_em)
  VALUES (p_empresa_id, p_cliente_id, COALESCE(v_nome, NULLIF(v_anterior.cliente_nome, ''), 'Cliente nao identificado'),
          v_pedido, v_dias, v_faixa, private.condicao_da_faixa(v_faixa),
          v_faixa = 1, v_saldo, v_qtd, v_venc, now())
  ON CONFLICT (empresa_id, cliente_id, pedido_numero) DO UPDATE
    SET cliente_nome = EXCLUDED.cliente_nome,
        dias_atraso = EXCLUDED.dias_atraso,
        faixa = EXCLUDED.faixa,
        condicao = EXCLUDED.condicao,
        vendedor_avisar = EXCLUDED.vendedor_avisar,
        saldo_devedor = EXCLUDED.saldo_devedor,
        qtd_titulos_abertos = EXCLUDED.qtd_titulos_abertos,
        vencimento_mais_antigo = EXCLUDED.vencimento_mais_antigo,
        calculado_em = now();

  RETURN jsonb_build_object('recalculado', true, 'mudou', true, 'faixa', v_faixa,
                            'dias_atraso', v_dias);
END
$fn$;
REVOKE ALL ON FUNCTION private.recalcular_situacao_do_pedido(uuid, uuid, text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.recalcular_situacao_do_pedido(uuid, uuid, text, date) TO service_role;

-- 6. A rotina do dia: recalcula TODOS os clientes/pedidos com saldo ----------
-- Idempotente: rodar duas vezes no mesmo dia nao muda nada (grava so o que muda).
CREATE OR REPLACE FUNCTION public.recalcular_atraso_dos_clientes(p_empresa_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  r record;
  v_chaves integer := 0;
  v_mudou integer := 0;
  v_apagou integer := 0;
  v_por_faixa jsonb := '{}'::jsonb;
  v_res jsonb;
BEGIN
  FOR r IN
    SELECT DISTINCT cr.empresa_id, cr.cliente_id, btrim(cr.pedido_numero) AS pedido_numero
      FROM public.contas_receber cr
     WHERE cr.cliente_id IS NOT NULL
       AND btrim(COALESCE(cr.pedido_numero, '')) <> ''
       AND cr.deleted_at IS NULL
       AND cr.status NOT IN ('pago', 'recebido', 'cancelado')
       AND (p_empresa_id IS NULL OR cr.empresa_id = p_empresa_id)
    UNION
    SELECT s.empresa_id, s.cliente_id, s.pedido_numero
      FROM public.cliente_situacao_credito s
     WHERE p_empresa_id IS NULL OR s.empresa_id = p_empresa_id
  LOOP
    v_res := private.recalcular_situacao_do_pedido(r.empresa_id, r.cliente_id, r.pedido_numero, v_hoje);
    v_chaves := v_chaves + 1;
    IF COALESCE((v_res->>'mudou')::boolean, false)
       OR COALESCE((v_res->>'apagou_linha')::boolean, false) THEN
      v_mudou := v_mudou + 1;
      IF COALESCE((v_res->>'apagou_linha')::boolean, false) THEN
        v_apagou := v_apagou + 1;
      ELSE
        v_por_faixa := jsonb_set(v_por_faixa, ARRAY[(v_res->>'faixa')],
                                 to_jsonb(COALESCE((v_por_faixa->>(v_res->>'faixa'))::int, 0) + 1));
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('data_ref', v_hoje, 'chaves', v_chaves, 'mudou', v_mudou,
                            'sem_saldo', v_apagou, 'por_faixa', v_por_faixa, 'empresa_id', p_empresa_id);
END
$fn$;
REVOKE ALL ON FUNCTION public.recalcular_atraso_dos_clientes(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalcular_atraso_dos_clientes(uuid) TO service_role;

-- 7. A trava de verdade na venda ------------------------------------------
-- Devolve o que a venda PODE fazer para este cliente/pedido. `liberado` ja
-- considera a excecao daquele pedido: pedido A nao abre o pedido B.
CREATE OR REPLACE FUNCTION public.pode_vender_para(p_cliente_id uuid, p_pedido_numero text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_dias integer;
  v_faixa integer;
  v_cond text;
  v_empresa uuid;
  v_nome text;
  v_excecao public.venda_excecoes%ROWTYPE;
BEGIN
  IF p_cliente_id IS NULL THEN
    RAISE EXCEPTION 'cliente_obrigatorio' USING ERRCODE = '23514';
  END IF;
  SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome),
         c.empresa_id
    INTO v_nome, v_empresa
    FROM public.clientes c WHERE c.id = p_cliente_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'cliente_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND NOT COALESCE(public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
                      AND public.empresa_acessivel(v_empresa), false) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501',
      DETAIL = 'A trava e a excecao so sao visiveis para admin/financeiro da empresa.';
  END IF;

  -- A faixa do cliente: a do pedido com o maior atraso dele (a trava mais
  -- dura vale para qualquer pedido; a excecao e sempre do pedido informado).
  SELECT max(dias_atraso) INTO v_dias
    FROM public.cliente_situacao_credito
   WHERE cliente_id = p_cliente_id AND empresa_id = v_empresa;
  v_dias := GREATEST(COALESCE(v_dias, 0), 0);
  v_faixa := private.faixa_do_atraso(v_dias);
  v_cond := private.condicao_da_faixa(v_faixa);

  -- Ate 14 dias (faixa 1) o vendedor e avisado e a venda segue normal.
  IF v_faixa <= 1 THEN
    RETURN jsonb_build_object('liberado', true, 'faixa', v_faixa, 'dias_atraso', v_dias,
                              'condicao', 'normal', 'cliente_nome', v_nome,
                              'pode_vender', true, 'excecao_id', null,
                              'aviso_vendedor', v_faixa = 1);
  END IF;

  IF btrim(COALESCE(p_pedido_numero, '')) <> '' THEN
    SELECT * INTO v_excecao FROM public.venda_excecoes
     WHERE empresa_id = v_empresa AND pedido_numero = btrim(p_pedido_numero)
       AND cliente_id = p_cliente_id
       AND revogado_em IS NULL AND validade_ate > now();
  END IF;

  -- Pedido que ja esta em 45 dias: a excecao so vale com a segunda assinatura.
  IF v_faixa = 45 AND v_excecao.id IS NOT NULL AND v_excecao.dono_liberou IS NULL THEN
    v_excecao.id := NULL;
  END IF;

  RETURN jsonb_build_object(
    'liberado', v_excecao.id IS NOT NULL,
    'faixa', v_faixa,
    'dias_atraso', v_dias,
    'condicao', v_cond,
    'cliente_nome', v_nome,
    -- Com 45 dias: nenhum pedido novo sem acordo. Ate 44: so pagando antes.
    'pode_vender', v_faixa = 1,
    'precisa_do_dono', v_faixa = 45,
    'excecao_id', v_excecao.id,
    'excecao_liberada_por', v_excecao.liberado_por,
    'excecao_dono', v_excecao.dono_liberou,
    'excecao_validade', v_excecao.validade_ate,
    'aviso_vendedor', v_faixa = 1
  );
END
$fn$;
REVOKE ALL ON FUNCTION public.pode_vender_para(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_vender_para(uuid, text) TO authenticated, service_role;

-- Ha liberacao valida para este pedido? (a trava do sistema que emite a venda)
CREATE OR REPLACE FUNCTION public.venda_excecao_valida(p_empresa_id uuid, p_pedido_numero text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT
    (COALESCE(auth.role(), '') = 'service_role'
     OR COALESCE(public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
                 AND public.empresa_acessivel(p_empresa_id), false))
    AND EXISTS (
      SELECT 1 FROM public.venda_excecoes e
       WHERE e.empresa_id = p_empresa_id
         AND e.pedido_numero = btrim(COALESCE(p_pedido_numero, ''))
         AND btrim(COALESCE(p_pedido_numero, '')) <> ''
         AND e.revogado_em IS NULL
         AND e.validade_ate > now()
         AND (e.dono_liberou IS NOT NULL
              OR NOT EXISTS (SELECT 1 FROM public.cliente_situacao_credito s
                              WHERE s.empresa_id = e.empresa_id
                                AND s.cliente_id = e.cliente_id
                                AND s.dias_atraso >= 45))
    );
$fn$;
REVOKE ALL ON FUNCTION public.venda_excecao_valida(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venda_excecao_valida(uuid, text) TO authenticated, service_role;

-- 8. Liberar a excecao (o papel e conferido aqui, nunca na tela) -------------
-- p_pedido_numero: o pedido especifico (um por vez, decisao 4).
-- p_justificativa: obrigatoria (a trilha diz por que a trava foi aberta).
CREATE OR REPLACE FUNCTION public.liberar_excecao_venda(
  p_cliente_id uuid,
  p_pedido_numero text,
  p_justificativa text,
  p_validade_dias integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid;
  v_faixa integer;
  v_atraso integer;
  v_empresa uuid;
  v_nome text;
  v_existente public.venda_excecoes%ROWTYPE;
  v_nova public.venda_excecoes%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  -- Quem pode (decisao 4): a Danila (diretora financeira ativa) sempre abre;
  -- o dono (admin ativo) so entra como segunda assinatura, a partir de 45 dias.
  -- O papel e conferido antes de qualquer leitura: quem nao tem o papel
  -- recebe sem_permissao sem descobrir nada do cliente.
  IF NOT (private.e_diretora_financeira(v_uid) OR private.e_dono_do_financeiro(v_uid)) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501',
      DETAIL = 'Quem libera a venda de cliente em atraso e a Diretora Financeira (decisao 4).';
  END IF;
  IF btrim(COALESCE(p_pedido_numero, '')) = '' THEN
    RAISE EXCEPTION 'pedido_obrigatorio' USING ERRCODE = '23514',
      DETAIL = 'A excecao vale para um pedido por vez.';
  END IF;
  IF btrim(COALESCE(p_justificativa, '')) = '' THEN
    RAISE EXCEPTION 'justificativa_obrigatoria' USING ERRCODE = '23514';
  END IF;
  IF p_validade_dias IS NULL OR p_validade_dias < 1 OR p_validade_dias > 30 THEN
    RAISE EXCEPTION 'validade_invalida' USING ERRCODE = '23514',
      DETAIL = 'A validade da excecao vai de 1 a 30 dias.';
  END IF;

  SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome),
         c.empresa_id
    INTO v_nome, v_empresa
    FROM public.clientes c WHERE c.id = p_cliente_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'cliente_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- A faixa do cliente: o maior atraso entre os pedidos dele.
  SELECT max(dias_atraso) INTO v_atraso
    FROM public.cliente_situacao_credito
   WHERE cliente_id = p_cliente_id AND empresa_id = v_empresa;
  v_atraso := GREATEST(COALESCE(v_atraso, 0), 0);
  v_faixa := private.faixa_do_atraso(v_atraso);

  IF v_faixa = 0 THEN
    RAISE EXCEPTION 'cliente_em_dia' USING ERRCODE = '23514',
      DETAIL = 'O cliente nao esta em atraso neste pedido: nada a liberar.';
  END IF;
  IF v_faixa = 1 THEN
    RAISE EXCEPTION 'cliente_em_dia' USING ERRCODE = '23514',
      DETAIL = 'Com 1 dia de atraso so o vendedor e avisado: nao ha trava a liberar.';
  END IF;

  SELECT * INTO v_existente FROM public.venda_excecoes
   WHERE empresa_id = v_empresa AND pedido_numero = btrim(p_pedido_numero)
     AND revogado_em IS NULL
   FOR UPDATE;

  -- Ja existe validade para este pedido (de outro cliente com o mesmo numero
  -- de pedido nao e deste cliente).
  IF FOUND THEN
    IF v_existente.cliente_id IS DISTINCT FROM p_cliente_id THEN
      RAISE EXCEPTION 'pedido_de_outro_cliente' USING ERRCODE = '23514';
    END IF;
    IF v_existente.validade_ate <= now() THEN
      RAISE EXCEPTION 'excecao_vencida' USING ERRCODE = '23505',
        DETAIL = 'A liberacao deste pedido venceu: revogue e libere de novo.';
    END IF;
    IF v_existente.liberado_por = v_uid THEN
      RAISE EXCEPTION 'ja_liberou' USING ERRCODE = '23505',
        DETAIL = 'Voce ja liberou este pedido: a mesma pessoa nao assina duas vezes.';
    END IF;
    IF v_existente.dono_liberou IS NULL
       AND private.e_diretora_financeira(v_existente.liberado_por)
       AND private.e_dono_do_financeiro(v_uid) THEN
      IF GREATEST(v_existente.faixa, v_faixa) < 45 THEN
        RAISE EXCEPTION 'dono_nao_necessario' USING ERRCODE = '23514',
          DETAIL = 'A excecao ao dono so vale a partir de 45 dias de atraso.';
      END IF;
      UPDATE public.venda_excecoes
         SET dono_liberou = v_uid, faixa = 45, precisa_de_dono = true
       WHERE id = v_existente.id
      RETURNING * INTO v_nova;
      RETURN jsonb_build_object('excecao_id', v_nova.id, 'repetido', false, 'assinou_dono', true,
                                'faixa', v_nova.faixa, 'dias_atraso', v_atraso,
                                'validade_ate', v_nova.validade_ate);
    END IF;
    RAISE EXCEPTION 'excecao_ja_liberada' USING ERRCODE = '23505',
      DETAIL = 'Este pedido ja esta liberado; outra pessoa precisa assinar.';
  END IF;

  -- 45 dias: a Danila abre e o dono assina (as duas identidades no servidor).
  IF NOT private.e_diretora_financeira(v_uid) THEN
    RAISE EXCEPTION 'diretora_assina_primeiro' USING ERRCODE = '42501',
      DETAIL = 'A liberacao comeca pela Diretora Financeira; o dono so completa como segunda assinatura.';
  END IF;
  INSERT INTO public.venda_excecoes
    (empresa_id, cliente_id, cliente_nome, pedido_numero, faixa, precisa_de_dono,
     liberado_por, dono_liberou, justificativa, validade_ate)
  VALUES (v_empresa, p_cliente_id, COALESCE(NULLIF(v_nome, ''), 'Cliente nao identificado'),
          btrim(p_pedido_numero), v_faixa, v_faixa = 45,
          v_uid, NULL, left(btrim(p_justificativa), 2000),
          now() + make_interval(days => p_validade_dias))
  ON CONFLICT (empresa_id, pedido_numero) WHERE revogado_em IS NULL DO NOTHING
  RETURNING * INTO v_nova;

  IF v_nova.id IS NULL THEN
    -- Outra conexao liberou no mesmo instante: devolve a validade que ficou.
    SELECT * INTO v_nova FROM public.venda_excecoes
     WHERE empresa_id = v_empresa AND pedido_numero = btrim(p_pedido_numero)
       AND revogado_em IS NULL;
    IF v_nova.cliente_id IS DISTINCT FROM p_cliente_id THEN
      RAISE EXCEPTION 'pedido_de_outro_cliente' USING ERRCODE = '23514';
    END IF;
    RETURN jsonb_build_object('excecao_id', v_nova.id, 'repetido', true,
                              'ja_liberada_por', v_nova.liberado_por,
                              'precisa_do_dono', v_nova.precisa_de_dono,
                              'faixa', v_nova.faixa, 'dias_atraso', v_atraso,
                              'validade_ate', v_nova.validade_ate);
  END IF;

  RETURN jsonb_build_object('excecao_id', v_nova.id, 'repetido', false,
                            'precisa_do_dono', v_nova.precisa_de_dono,
                            'faixa', v_nova.faixa, 'dias_atraso', v_atraso,
                            'validade_ate', v_nova.validade_ate);
END
$fn$;
REVOKE ALL ON FUNCTION public.liberar_excecao_venda(uuid, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.liberar_excecao_venda(uuid, text, text, integer) TO authenticated;

-- Revogar: so quem liberaria de novo (Danila ou dono), com registro da trilha.
CREATE OR REPLACE FUNCTION public.revogar_excecao_venda(p_excecao_id uuid, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid uuid;
  v_row public.venda_excecoes%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;
  IF NOT (private.e_diretora_financeira(v_uid) OR private.e_dono_do_financeiro(v_uid)) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  UPDATE public.venda_excecoes
     SET revogado_em = clock_timestamp(),
         revogado_por = v_uid,
         justificativa = left(justificativa || ' | revogada: ' || btrim(p_motivo), 2000)
   WHERE id = p_excecao_id AND revogado_em IS NULL
  RETURNING * INTO v_row;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'excecao_nao_encontrada_ou_ja_revogada' USING ERRCODE = 'P0002';
  END IF;
  RETURN jsonb_build_object('excecao_id', v_row.id, 'revogada', true,
                            'pedido_numero', v_row.pedido_numero);
END
$fn$;
REVOKE ALL ON FUNCTION public.revogar_excecao_venda(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revogar_excecao_venda(uuid, text) TO authenticated;

-- 9. O gatilho: a conta acompanha o titulo sozinha --------------------------
-- Vencimento novo, baixa, cancelamento, exclusao ou troca de pedido: recalcula
-- aquele cliente/pedido. Quando o pedido muda, recalcula tambem o antigo.
CREATE OR REPLACE FUNCTION private.contas_receber_atualiza_situacao_do_cliente()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.cliente_id IS NOT NULL THEN
      PERFORM private.recalcular_situacao_do_pedido(OLD.empresa_id, OLD.cliente_id, OLD.pedido_numero);
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.cliente_id IS NOT NULL THEN
    PERFORM private.recalcular_situacao_do_pedido(NEW.empresa_id, NEW.cliente_id, NEW.pedido_numero);
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.cliente_id IS NOT NULL
     AND (OLD.cliente_id IS DISTINCT FROM NEW.cliente_id
          OR btrim(COALESCE(OLD.pedido_numero, '')) IS DISTINCT FROM btrim(COALESCE(NEW.pedido_numero, ''))
          OR OLD.empresa_id IS DISTINCT FROM NEW.empresa_id) THEN
    PERFORM private.recalcular_situacao_do_pedido(OLD.empresa_id, OLD.cliente_id, OLD.pedido_numero);
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION private.contas_receber_atualiza_situacao_do_cliente() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.contas_receber_atualiza_situacao_do_cliente() TO service_role;

DROP TRIGGER IF EXISTS trg_contas_receber_situacao_do_cliente ON public.contas_receber;
CREATE TRIGGER trg_contas_receber_situacao_do_cliente
  AFTER INSERT OR DELETE OR UPDATE OF status, valor, valor_recebido, data_vencimento,
    pedido_numero, cliente_id, empresa_id, deleted_at
  ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION private.contas_receber_atualiza_situacao_do_cliente();

-- 10. A rotina diaria (mesmo caminho do marcar-contas-vencidas) -------------
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'recalcular-atraso-dos-clientes') THEN
      PERFORM cron.unschedule('recalcular-atraso-dos-clientes');
    END IF;
    PERFORM cron.schedule('recalcular-atraso-dos-clientes', '25 3 * * *',
                          'SELECT public.recalcular_atraso_dos_clientes();');
  END IF;
END
$cron$;

-- Carga inicial: a tabela nasce vazia e o gatilho so enche quando o titulo muda.
-- Sem isto, entre a aplicacao e a primeira rotina o cliente com 45 dias leria
-- faixa 0 e sairia liberado. Idempotente (atualiza linhas velhas na reaplicacao).
SELECT public.recalcular_atraso_dos_clientes();