CREATE OR REPLACE FUNCTION public.marcar_ausencia_alcada(p_inicio date, p_fim date, p_motivo text DEFAULT NULL::text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_quem uuid := COALESCE(p_user_id, v_uid);
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = v_quem AND p.ativo) THEN
    RAISE EXCEPTION 'A ausência só vale para quem tem papel na alçada' USING ERRCODE = '42501';
  END IF;
  -- Falta de última hora: um titular registra a de qualquer um; a reserva, só a de um titular, porque a
  -- de um substituto daria a assinatura a ela. Os dois substitutos não registram a falta de ninguém.
  IF v_quem <> v_uid AND NOT EXISTS (
       SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = v_uid AND p.ativo
       HAVING bool_or(p.papel IN ('diretora_financeira', 'socio'))
           OR (bool_or(p.papel = 'substituto_reserva') AND NOT bool_or(p.papel = 'substituto_diretora')
               AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento q
                            WHERE q.user_id = v_quem AND q.ativo AND q.papel IN ('diretora_financeira', 'socio')))) THEN
    RAISE EXCEPTION 'Um titular registra a falta de qualquer pessoa; a reserva, só a de um titular' USING ERRCODE = '42501';
  END IF;
  IF p_inicio IS NULL OR p_fim IS NULL OR p_fim < p_inicio OR p_inicio < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     OR p_fim > p_inicio + 90 THEN
    RAISE EXCEPTION 'Período inválido: de hoje em diante, até 90 dias' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('ausencia_alcada:' || v_quem, 0));
  IF EXISTS (SELECT 1 FROM public.ausencias_alcada a
              WHERE a.user_id = v_quem AND a.encerrada_em IS NULL AND a.inicio <= p_fim AND a.fim >= p_inicio) THEN
    RAISE EXCEPTION 'Já existe uma ausência marcada nesse período' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ausencias_alcada (user_id, inicio, fim, motivo, registrada_por)
  VALUES (v_quem, p_inicio, p_fim, NULLIF(btrim(p_motivo), ''), v_uid) RETURNING id INTO v_id;
  PERFORM private.avisa_ausencia(v_quem, p_inicio, p_fim);
  IF v_quem <> v_uid THEN
    PERFORM private.avisa_alcada(ARRAY[v_quem], 'Marcaram você como fora',
      format('De %s a %s, por %s. Se você está em serviço, desminta agora na tela de Aprovações.', to_char(p_inicio, 'DD/MM'), to_char(p_fim, 'DD/MM/YYYY'),
             (SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = v_uid)));
  END IF;
  RETURN v_id;
END
$function$
