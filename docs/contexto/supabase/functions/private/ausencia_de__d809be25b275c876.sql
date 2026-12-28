CREATE OR REPLACE FUNCTION private.ausencia_de(p_user_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH hoje AS (SELECT COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia)
  SELECT jsonb_build_object('user_id', p_user_id, 'origem', y.origem, 'ate', y.fim,
                            'nome', (SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = p_user_id))
    FROM hoje h, LATERAL (
      SELECT 'ferias' AS origem, f.fim FROM public.tarefa_ferias f
        JOIN public.acesso_usuario u ON f.colaborador_id IN (u.colaborador_id, u.dp_colaborador_id)
       WHERE p_user_id IN (u.auth_user_id, u.user_id) AND f.situacao = 'marcada' AND h.dia BETWEEN f.inicio AND f.fim
      UNION ALL
      SELECT 'marcada', a.fim FROM public.ausencias_alcada a
       WHERE a.user_id = p_user_id AND a.encerrada_em IS NULL AND h.dia BETWEEN a.inicio AND a.fim
    ) y ORDER BY y.fim DESC LIMIT 1
$function$
