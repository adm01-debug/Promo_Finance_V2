-- O kit de eventos tem um RPC para o caso "o banco do destino voltou de um dump":
-- as entregas daquela janela estão 'entregue' na origem, o destino não as tem
-- mais, e nada reenvia — a origem considera o trabalho feito. O Supply já tem o
-- RPC (`public.eventos_reenviar_janela`, modelo do kit em
-- promo-tarefas/sql/promo_eventos_modelo.sql:376-407); o Finance tem as outras 12
-- funções do kit e não tem esta. Hoje, se o Supply for restaurado de backup, os
-- `pagamento.efetuado` já entregues ficam sem nenhum caminho de volta e os
-- comprovantes se perdem do lado de Compras.
--
-- Cópia fiel do modelo do kit (versão 0.12.0): mesma assinatura, mesmo corpo,
-- mesmos grants. Reenviar não duplica nada no destino, porque a inbox de lá
-- deduplica por evento_id (`public.eventos_receber`).
--
-- As 8 colunas que a função toca existem em public.outbox_entregas desta base
-- (conferido em produção: evento_id, destino, status, tentativas,
-- proxima_tentativa_em, reservado_em, ultimo_erro, entregue_em), e 'pendente' é
-- valor aceito pelo CHECK outbox_entregas_status_check.

create or replace function public.eventos_reenviar_janela(
  p_destino text,
  p_de timestamptz,
  p_ate timestamptz
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if p_destino is null or p_de is null or p_ate is null or p_de > p_ate then
    raise exception 'janela_invalida' using errcode = '22023';
  end if;
  update public.outbox_entregas e
     set status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = null,
         entregue_em = null,
         ultimo_erro = 'reenvio_janela'
   where e.destino = p_destino
     and e.status = 'entregue'
     and e.entregue_em >= p_de and e.entregue_em <= p_ate;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.eventos_reenviar_janela(text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.eventos_reenviar_janela(text, timestamptz, timestamptz) to service_role;
