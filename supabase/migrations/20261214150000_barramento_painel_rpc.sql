-- =============================================================================
-- Barramento de eventos (kit promo-tarefas) — RPCs do painel de saúde.
--
-- Por que existe: a 20261214100000_promo_eventos.sql criou a fila e anotou, na
-- própria seção 5, "painel de saúde da fila, se vier, entra com o promo-acessos".
-- O painel nunca veio. As 5 tabelas do barramento (evento_destinos, outbox,
-- outbox_entregas, evento_inbox, evento_inbox_erros) são service_role-only, e
-- isso está certo: a fila carrega envelope de negócio. Mas sem GRANT e sem
-- policy para `authenticated`, nenhuma linha chega ao app — e não havia tela
-- nenhuma para cadastrar uma rota. Medido em 09/12/2026 no banco oficial
-- bwwbeyolnnzppeuhgkcd: evento_destinos 0 linhas, outbox 0, outbox_entregas 0,
-- evento_inbox 0, evento_inbox_erros 0. O barramento nunca rodou.
--
-- O que este arquivo faz: abre o barramento para o admin SEM afrouxar o GRANT.
-- Toda leitura e escrita passa por função SECURITY DEFINER que exige
-- public.is_user_admin(). As tabelas seguem deny-all para anon e authenticated.
--
-- Regras de negócio decididas aqui, e o motivo de cada uma:
--  1. Só admin. A fila atravessa os sistemas do ecossistema; quem a lê vê o
--     tráfego de todas as empresas, então não é dado de tenant.
--  2. O painel NUNCA devolve `dados` nem `ids` do envelope. Para diagnosticar
--     bastam tipo, origem, status, tentativas, horários e o erro; a carga é
--     dado de negócio (e pode ter PII). Diagnóstico sem vazar payload.
--  3. O segredo do destino nunca aparece: o banco guarda só o NOME da variável
--     de ambiente (`segredo_env`) e é isso que o painel mostra.
--  4. Destino se DESATIVA, nunca se apaga. outbox_entregas referencia
--     evento_destinos; apagar a rota apagaria (ou travaria) o histórico de
--     entrega. `eventos_destino_ativar` é a única saída.
--  5. URL de destino só `https://`. O CHECK original da tabela aceita `http://`;
--     o painel recusa, porque entrega assinada em claro expõe o envelope na
--     rede. Exceção: `http://localhost` e `http://127.0.0.1`, para teste local.
--  6. Reenfileirar só o que está 'morto', zerando as tentativas. É um ato
--     humano depois de consertar o destino, não um retry automático — o retry
--     automático já existe no backoff de eventos_finalizar.
--  7. Reprocessar entrada chama private.processar_evento_recebido, a MESMA
--     função do gatilho de recebimento. Nada de caminho paralelo: um evento que
--     falhou no processamento volta pelo mesmo trilho, com a mesma trava por OC.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Resumo: um número por estado, para o cabeçalho do painel.
-- -----------------------------------------------------------------------------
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
    'medido_em',           now()
  ) INTO v;
  RETURN v;
END
$fn$;

-- -----------------------------------------------------------------------------
-- 2. Destinos (rotas), com a fila de cada um. Sem segredo: só o nome do env.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_painel_destinos()
RETURNS TABLE (
  nome text, url text, tipos text[], segredo_env text, ativo boolean,
  max_tentativas integer, criado_em timestamptz,
  pendentes bigint, entregues bigint, mortos bigint, ultima_entrega_em timestamptz,
  ultimo_erro text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.nome, d.url, d.tipos, d.segredo_env, d.ativo, d.max_tentativas, d.criado_em,
         COALESCE(f.pendentes, 0), COALESCE(f.entregues, 0), COALESCE(f.mortos, 0),
         f.ultima_entrega_em, f.ultimo_erro
    FROM public.evento_destinos d
    LEFT JOIN (
      SELECT e.destino,
             count(*) FILTER (WHERE e.status IN ('pendente', 'enviando')) AS pendentes,
             count(*) FILTER (WHERE e.status = 'entregue')                AS entregues,
             count(*) FILTER (WHERE e.status = 'morto')                   AS mortos,
             max(e.entregue_em)                                           AS ultima_entrega_em,
             (ARRAY_AGG(e.ultimo_erro ORDER BY e.reservado_em DESC NULLS LAST)
                FILTER (WHERE e.ultimo_erro IS NOT NULL))[1]              AS ultimo_erro
        FROM public.outbox_entregas e
       GROUP BY e.destino
    ) f ON f.destino = d.nome
   ORDER BY d.nome;
END
$fn$;

-- -----------------------------------------------------------------------------
-- 3. Fila de saída. Sem `dados` e sem `ids` (regra 2).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_painel_fila(
  p_status text DEFAULT NULL,
  p_limite integer DEFAULT 100
)
RETURNS TABLE (
  evento_id uuid, destino text, status text, tentativas integer,
  proxima_tentativa_em timestamptz, reservado_em timestamptz, entregue_em timestamptz,
  ultimo_erro text, tipo text, origem text, ocorrido_em timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('pendente', 'enviando', 'entregue', 'morto') THEN
    RAISE EXCEPTION 'barramento: status inválido (%)', p_status USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT e.evento_id, e.destino, e.status, e.tentativas,
         e.proxima_tentativa_em, e.reservado_em, e.entregue_em, e.ultimo_erro,
         o.tipo, o.origem, o.ocorrido_em
    FROM public.outbox_entregas e
    JOIN public.outbox o ON o.evento_id = e.evento_id
   WHERE p_status IS NULL OR e.status = p_status
   ORDER BY e.proxima_tentativa_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END
$fn$;

-- -----------------------------------------------------------------------------
-- 4. Erros da caixa de entrada (o que chegou e o Finance não conseguiu tratar).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_painel_entrada_erros(
  p_resolvidos boolean DEFAULT false,
  p_limite integer DEFAULT 100
)
RETURNS TABLE (
  evento_id uuid, tipo text, erro text, tentativas integer,
  primeiro_em timestamptz, ultimo_em timestamptz, resolvido_em timestamptz,
  origem text, recebido_em timestamptz, processado_em timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT x.evento_id, x.tipo, x.erro, x.tentativas,
         x.primeiro_em, x.ultimo_em, x.resolvido_em,
         i.origem, i.recebido_em, i.processado_em
    FROM public.evento_inbox_erros x
    LEFT JOIN public.evento_inbox i ON i.evento_id = x.evento_id
   WHERE COALESCE(p_resolvidos, false) OR x.resolvido_em IS NULL
   ORDER BY x.ultimo_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END
$fn$;

-- -----------------------------------------------------------------------------
-- 5. Reenfileirar uma entrega morta (regra 6).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_reenfileirar(
  p_evento_id uuid,
  p_destino text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_status text;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  UPDATE public.outbox_entregas e
     SET status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = NULL
   WHERE e.evento_id = p_evento_id
     AND e.destino = p_destino
     AND e.status = 'morto'                      -- só o morto volta; o resto já tem backoff
  RETURNING e.status INTO v_status;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'barramento: entrega % para % não está morta (ou não existe)',
      p_evento_id, p_destino USING ERRCODE = '22023';
  END IF;
  RETURN v_status;
END
$fn$;

-- -----------------------------------------------------------------------------
-- 6. Reprocessar um evento recebido que falhou (regra 7).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_reprocessar_entrada(p_evento_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_ok boolean;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_inbox i WHERE i.evento_id = p_evento_id) THEN
    RAISE EXCEPTION 'barramento: evento % não está na caixa de entrada', p_evento_id
      USING ERRCODE = '22023';
  END IF;

  v_ok := private.processar_evento_recebido(p_evento_id);
  RETURN v_ok;                                   -- false = já processado ou falhou de novo
END
$fn$;

-- -----------------------------------------------------------------------------
-- 7. Cadastrar/alterar um destino (regras 3, 4 e 5).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_destino_salvar(
  p_nome text,
  p_url text,
  p_tipos text[],
  p_segredo_env text,
  p_ativo boolean DEFAULT true,
  p_max_tentativas integer DEFAULT 8
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_tipo text;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  IF p_nome IS NULL OR btrim(p_nome) = '' THEN
    RAISE EXCEPTION 'barramento: destino sem nome' USING ERRCODE = '22023';
  END IF;
  -- Regra 5: entrega assinada em claro expõe o envelope na rede.
  IF p_url IS NULL OR NOT (
       p_url ~ '^https://'
       OR p_url ~ '^http://localhost(:[0-9]+)?(/|$)'
       OR p_url ~ '^http://127\.0\.0\.1(:[0-9]+)?(/|$)'
     ) THEN
    RAISE EXCEPTION 'barramento: a URL do destino precisa ser https (http só em localhost): %',
      COALESCE(p_url, '(vazia)') USING ERRCODE = '22023';
  END IF;
  IF p_tipos IS NULL OR cardinality(p_tipos) = 0 THEN
    RAISE EXCEPTION 'barramento: destino sem nenhum tipo assinado (use ''*'' para todos)'
      USING ERRCODE = '22023';
  END IF;
  FOREACH v_tipo IN ARRAY p_tipos LOOP
    IF v_tipo <> '*' AND v_tipo !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$' THEN
      RAISE EXCEPTION 'barramento: tipo de evento inválido (%); use dominio.fato ou ''*''', v_tipo
        USING ERRCODE = '22023';
    END IF;
  END LOOP;
  -- Regra 3: só o NOME da variável, e com o prefixo que a edge aceita ler.
  IF p_segredo_env IS NULL OR p_segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$' THEN
    RAISE EXCEPTION 'barramento: segredo_env precisa ser o NOME de uma variável PROMO_EVENTOS_*: %',
      COALESCE(p_segredo_env, '(vazio)') USING ERRCODE = '22023';
  END IF;
  IF COALESCE(p_max_tentativas, 8) NOT BETWEEN 1 AND 20 THEN
    RAISE EXCEPTION 'barramento: max_tentativas fora de 1..20 (%)', p_max_tentativas
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
  VALUES (btrim(p_nome), p_url, p_tipos, p_segredo_env,
          COALESCE(p_ativo, true), COALESCE(p_max_tentativas, 8))
  ON CONFLICT (nome) DO UPDATE
    SET url = EXCLUDED.url,
        tipos = EXCLUDED.tipos,
        segredo_env = EXCLUDED.segredo_env,
        ativo = EXCLUDED.ativo,
        max_tentativas = EXCLUDED.max_tentativas;
  RETURN btrim(p_nome);
END
$fn$;

-- -----------------------------------------------------------------------------
-- 8. Ligar/desligar um destino (regra 4: é isto, e não DELETE).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.eventos_destino_ativar(
  p_nome text,
  p_ativo boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_ativo boolean;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF p_ativo IS NULL THEN
    RAISE EXCEPTION 'barramento: ativo não pode ser nulo' USING ERRCODE = '22023';
  END IF;

  UPDATE public.evento_destinos d
     SET ativo = p_ativo
   WHERE d.nome = p_nome
  RETURNING d.ativo INTO v_ativo;

  IF v_ativo IS NULL THEN
    RAISE EXCEPTION 'barramento: destino % não existe', COALESCE(p_nome, '(vazio)')
      USING ERRCODE = '22023';
  END IF;
  RETURN v_ativo;
END
$fn$;

-- -----------------------------------------------------------------------------
-- 9. Privilégios: as tabelas seguem deny-all; só estas 8 funções abrem a porta,
--    e todas exigem is_user_admin() na primeira linha.
-- -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.eventos_painel_resumo()                                           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_painel_destinos()                                         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_painel_fila(text, integer)                                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_painel_entrada_erros(boolean, integer)                    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_reenfileirar(uuid, text)                                  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_reprocessar_entrada(uuid)                                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_destino_salvar(text, text, text[], text, boolean, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.eventos_destino_ativar(text, boolean)                             FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.eventos_painel_resumo()                                           TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_painel_destinos()                                         TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_painel_fila(text, integer)                                TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_painel_entrada_erros(boolean, integer)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_reenfileirar(uuid, text)                                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_reprocessar_entrada(uuid)                                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_destino_salvar(text, text, text[], text, boolean, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_destino_ativar(text, boolean)                             TO authenticated;

COMMENT ON FUNCTION public.eventos_painel_resumo() IS
  'Painel do barramento: um número por estado da fila. Só admin (is_user_admin).';
COMMENT ON FUNCTION public.eventos_painel_destinos() IS
  'Painel do barramento: rotas e a fila de cada uma. Mostra o NOME do env do segredo, nunca o segredo.';
COMMENT ON FUNCTION public.eventos_painel_fila(text, integer) IS
  'Painel do barramento: fila de saída sem `dados`/`ids` do envelope (diagnóstico sem vazar carga).';
COMMENT ON FUNCTION public.eventos_painel_entrada_erros(boolean, integer) IS
  'Painel do barramento: o que chegou e o Finance não conseguiu tratar.';
COMMENT ON FUNCTION public.eventos_reenfileirar(uuid, text) IS
  'Painel do barramento: devolve à fila uma entrega morta, zerando as tentativas. Ato humano.';
COMMENT ON FUNCTION public.eventos_reprocessar_entrada(uuid) IS
  'Painel do barramento: reprocessa um evento recebido pelo mesmo trilho do gatilho.';
COMMENT ON FUNCTION public.eventos_destino_salvar(text, text, text[], text, boolean, integer) IS
  'Painel do barramento: cadastra/altera uma rota. Exige https e segredo_env PROMO_EVENTOS_*.';
COMMENT ON FUNCTION public.eventos_destino_ativar(text, boolean) IS
  'Painel do barramento: liga/desliga uma rota. Rota não se apaga (FK de outbox_entregas).';
