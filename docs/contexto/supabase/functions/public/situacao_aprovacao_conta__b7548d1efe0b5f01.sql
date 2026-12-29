CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
  v_na_alcada numeric;
  v_exige boolean;
  v_ausente jsonb := private.titulares_fora(p_conta_pagar_id);
  v_solicitacao uuid;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  v_na_alcada := private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia);
  v_exige := NOT private.dispensa_aprovacao(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id)
          OR v_na_alcada > private.alcada_limite_analista();
  SELECT x.id INTO v_solicitacao FROM public.solicitacoes_aprovacao x WHERE x.conta_pagar_id = v_conta.id
   ORDER BY x.solicitado_em DESC, x.created_at DESC, x.id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'exige', v_exige,
    'liberada', CASE WHEN v_exige THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', v_na_alcada,
    'limite_analista', private.alcada_limite_analista(),
    'cadastro', private.situacao_do_cadastro(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id),
    -- As contas que somam com esta para quem recebe, para quem aprova ver a lista junta.
    'somam', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('descricao', c.descricao, 'fornecedor', c.fornecedor_nome, 'valor', q.valor, 'vencimento', c.data_vencimento, 'pago', c.status IN ('pago', 'parcial'))
                       ORDER BY c.data_vencimento, c.created_at)
        FROM private.contas_que_somam(v_conta.id, p_dia) q JOIN public.contas_pagar c ON c.id = q.conta_pagar_id
       WHERE public.empresa_acessivel(c.empresa_id)), '[]'::jsonb),
    'eu_pedi', v_exige AND private.pediu_e_quer_pagar(v_conta.id, auth.uid()),
    'titular_ausente', v_ausente,
    'libera_em', private.dupla_libera_em(v_solicitacao, v_na_alcada),
    -- Só interessa com a titular ausente: quem pode assinar esta conta, dois a dois.
    'substitutos', CASE WHEN v_ausente IS NOT NULL THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'eu', x.id = auth.uid()) ORDER BY COALESCE(p.full_name, p.email))
        FROM private.substitutos_da_conta(v_conta.id) x(id) LEFT JOIN public.profiles p ON p.id = x.id), '[]'::jsonb) END,
    'assinaturas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'em', a.assinado_em, 'como', a.como, 'eu', a.user_id = auth.uid()) ORDER BY a.assinado_em)
        FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
       WHERE a.solicitacao_id = v_solicitacao), '[]'::jsonb));
END
$function$
