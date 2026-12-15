-- Renumerada de 20261214180000 para 20261214180100: colidia com
-- 20261214180000_remove_funcoes_superadas_sem_chamador.sql (mesmo timestamp,
-- dois agentes no mesmo minuto). A colisao bloqueava o prod-migrate desde
-- 10/12: `supabase db push` abortava em "duplicate key value violates unique
-- constraint schema_migrations_pkey" ao tentar inserir a segunda migration
-- com a mesma PK de versao (producao ja tinha 20261214180000 registrado com
-- o nome remove_funcoes_superadas_sem_chamador). Conteudo inalterado.
--
-- EX-02 (anexo ANDAMENTO-EXECUCAO.md do manual do ecossistema): reservar_pix_fornecedor
-- (20261213100000) nunca checou pagamento_solicitado_parcelas.liberacao_status —
-- só podia, porque a tabela só nasceu um dia depois, em 20261214100100. O
-- gatilho trg_contas_pagar_parcela_liberada (DD-48, RN-34), criado na mesma
-- migration da tabela, só trava quando alguém tenta marcar contas_pagar como
-- 'pago'/'parcial'. reservar_pix_fornecedor insere em asaas_transfers com
-- status 'PENDING' ANTES disso — é essa inserção que o processo que fala com
-- o Asaas lê para disparar o PIX de verdade. A trava de marcar "pago" chega
-- tarde: o dinheiro já pode ter saído.
--
-- Esta migration só adiciona o mesmo gate (mesma condição do trigger: existe
-- parcela desta conta com liberacao_status <> 'liberada') em
-- reservar_pix_fornecedor, falhando com o mesmo padrão de resposta
-- jsonb({liberado:false,...}) que toda outra checagem da função já usa — não
-- levanta exceção, não muda nenhuma outra regra (chave, alçada, duplicidade).
-- Conta a pagar sem linha em pagamento_solicitado_parcelas (criada antes do
-- RB-009/#777 existir) continua liberando normalmente — o gate só se aplica
-- quando existe parcela cadastrada, igual ao trigger.
CREATE OR REPLACE FUNCTION public.reservar_pix_fornecedor(
  p_user_id uuid,
  p_empresa_id uuid,
  p_conta_pagar_id uuid,
  p_valor numeric,
  p_idempotency_key text,
  p_chave_informada text DEFAULT NULL,
  p_descricao text DEFAULT NULL,
  p_confirmar_duplicado boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_existente public.asaas_transfers%ROWTYPE;
  v_reserva public.asaas_transfers%ROWTYPE;
  v_conta record;
  v_chave public.fornecedor_chaves_pix%ROWTYPE;
  v_cnpj text;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_duplicado boolean;
  v_gatilho text;
BEGIN
  IF p_user_id IS NULL OR p_empresa_id IS NULL OR p_conta_pagar_id IS NULL
     OR btrim(coalesce(p_idempotency_key, '')) = '' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'dados_incompletos',
      'mensagem', 'Informe a conta a pagar, a empresa e a chave de idempotência.');
  END IF;

  -- Idempotência: a mesma chave devolve a reserva existente, sem novo PIX.
  SELECT * INTO v_existente
    FROM public.asaas_transfers t
   WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  SELECT cp.id, cp.empresa_id, cp.fornecedor_id, cp.valor, cp.valor_pago, cp.status, cp.deleted_at
    INTO v_conta
    FROM public.contas_pagar cp
   WHERE cp.id = p_conta_pagar_id;

  IF NOT FOUND OR v_conta.deleted_at IS NOT NULL OR v_conta.empresa_id IS DISTINCT FROM p_empresa_id THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_nao_encontrada',
      'mensagem', 'Conta a pagar não encontrada nesta empresa.');
  END IF;

  IF v_conta.fornecedor_id IS NULL THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_sem_fornecedor',
      'mensagem', 'O PIX só sai para conta a pagar de fornecedor cadastrado.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('pix_fornecedor:' || v_conta.fornecedor_id::text, 0));

  IF v_conta.status IN ('pago', 'cancelado') THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_encerrada',
      'mensagem', 'Esta conta já está paga ou cancelada.');
  END IF;

  -- EX-02: mesmo gate do trigger trg_contas_pagar_parcela_liberada (DD-48,
  -- RN-34), aplicado aqui — antes de existir qualquer reserva em
  -- asaas_transfers, não só na hora de marcar "pago".
  SELECT p.gatilho INTO v_gatilho
    FROM public.pagamento_solicitado_parcelas p
   WHERE p.conta_pagar_id = v_conta.id AND p.liberacao_status <> 'liberada';
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'parcela_aguardando_gatilho',
      'mensagem', format('Parcela aguardando o gatilho "%s": ainda não pode ser paga.', v_gatilho));
  END IF;

  IF p_valor IS NULL OR p_valor <= 0
     OR p_valor > v_conta.valor - coalesce(v_conta.valor_pago, 0) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'valor_invalido',
      'mensagem', 'O valor precisa ser positivo e no máximo o saldo da conta.');
  END IF;

  SELECT * INTO v_chave
    FROM public.fornecedor_chaves_pix c
   WHERE c.fornecedor_id = v_conta.fornecedor_id
     AND c.status <> 'revogada';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_nao_cadastrada',
      'mensagem', 'O fornecedor não tem chave PIX cadastrada.');
  END IF;

  IF v_chave.status <> 'validada' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_aguardando_validacao',
      'mensagem', 'A chave PIX do fornecedor aguarda a validação por videochamada gravada.');
  END IF;

  IF v_chave.cadastrada_em > now() - interval '24 hours' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_em_espera',
      'mensagem', 'Chave PIX nova ou trocada: o pagamento só é liberado 24 h depois do cadastro.',
      'liberada_em', v_chave.cadastrada_em + interval '24 hours');
  END IF;

  SELECT regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_cnpj
    FROM public.fornecedores f
   WHERE f.id = v_conta.fornecedor_id;

  IF v_chave.empresa_id IS DISTINCT FROM p_empresa_id
     OR coalesce(v_cnpj, '') = '' OR v_chave.titular_documento IS DISTINCT FROM v_cnpj THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'titular_diferente',
      'mensagem', 'O titular da chave PIX não é o CNPJ do fornecedor.');
  END IF;

  IF btrim(coalesce(p_chave_informada, '')) <> ''
     AND private.normalizar_chave_pix(p_chave_informada, v_chave.tipo_chave)
         IS DISTINCT FROM private.normalizar_chave_pix(v_chave.chave_pix, v_chave.tipo_chave) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_diferente_do_cadastro',
      'mensagem', 'A chave informada não é a chave cadastrada e validada do fornecedor.');
  END IF;

  IF NOT private.pagamento_fornecedor_aprovado(v_conta.id, GREATEST(v_conta.valor, p_valor)) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'sem_aprovacao_na_alcada',
      'mensagem', format(
        'Pagamento sem aprovação na alçada: até R$ %s aprova o analista financeiro; acima, só o coordenador financeiro.',
        private.alcada_limite_analista()));
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.asaas_transfers t
     WHERE t.fornecedor_id = v_conta.fornecedor_id
       AND t.valor = p_valor
       AND t.chave_pix = v_chave.chave_pix
       AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED')
       AND (t.created_at AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) INTO v_duplicado;

  IF v_duplicado AND NOT coalesce(p_confirmar_duplicado, false) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'possivel_duplicidade',
      'mensagem', 'Já existe PIX hoje para este fornecedor, com a mesma chave e o mesmo valor. Confirme para pagar de novo.');
  END IF;

  INSERT INTO public.asaas_transfers
    (empresa_id, valor, chave_pix, tipo_chave, descricao, status, idempotency_key, user_id,
     conta_pagar_id, fornecedor_id, fornecedor_chave_pix_id, metadata)
  VALUES
    (p_empresa_id, p_valor, v_chave.chave_pix, v_chave.tipo_chave, p_descricao, 'PENDING',
     p_idempotency_key, p_user_id, v_conta.id, v_conta.fornecedor_id, v_chave.id,
     jsonb_build_object('duplicidade_confirmada', v_duplicado))
  ON CONFLICT (empresa_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_reserva;

  IF v_reserva.id IS NULL THEN
    SELECT * INTO v_existente
      FROM public.asaas_transfers t
     WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  RETURN jsonb_build_object('liberado', true, 'nova', true, 'reserva', to_jsonb(v_reserva));
END
$$;

REVOKE ALL ON FUNCTION public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)
  TO service_role;
