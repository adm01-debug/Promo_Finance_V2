CREATE OR REPLACE FUNCTION public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  -- Teste de rota (4.3): prova assinatura e caminho, nao e fato de negocio. Fica
  -- na inbox ja processado, para nenhum tratador (nem o de tarefas) o enxergar.
  if p_tipo = 'kit.rota.teste' then
    insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
    values (p_evento_id, p_tipo, p_origem, p_ocorrido_em, coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb), now())
    on conflict (evento_id) do nothing;
    return found;
  end if;
  -- Papel de acesso só entra dizendo que foi o DP que assinou (0.23.3). A recusa vem ANTES de guardar:
  -- guardado e recusado depois, quem mandou recebia "ok", não tentava de novo, e a pessoa ficava com
  -- o acesso que o DP tirou. Acontece com função de borda antiga e banco novo.
  if p_tipo in ('acesso.provisionar', 'acesso.revogar')
     and coalesce(current_setting('promo_eventos.remetente', true), '') <> 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501',
      hint = 'suba as funções de borda da 0.23.3 e cadastre PROMO_EVENTOS_DE_DP antes de aplicar o banco';
  end if;
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, remetente, historico)
  values (p_evento_id, p_tipo, p_origem, p_ocorrido_em, coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb),
          nullif(current_setting('promo_eventos.remetente', true), ''),
          coalesce(current_setting('promo_eventos.historico', true), '') = 'sim')
  on conflict (evento_id) do nothing;
  v_novo := found;
  -- O gatilho da caixa ja tratou o aviso na hora. Se falhou, nao repete no mesmo instante (0.23.3): o
  -- tratador rodaria duas vezes a cada falha. Volta por eventos_reprocessar_erros.
  if v_novo and (p_processar is not null
                 or not exists (select 1 from public.evento_inbox_erros x where x.evento_id = p_evento_id)) then
    begin
      perform public.evento_inbox_processar(p_evento_id, p_processar);
    exception when others then
      -- O recebimento nao pode morrer com o processamento: o remetente tentaria de
      -- novo um evento que ja esta gravado. O erro fica em evento_inbox_erros e o
      -- reprocessamento (eventos_reprocessar_entrada) volta a tentar.
      null;
    end;
  end if;
  return v_novo;
end;
$function$
