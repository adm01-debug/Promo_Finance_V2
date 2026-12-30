import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const ESPERA: Record<string, string> = {
  triagem_aprovada: 'O saldo sai quando toda a mercadoria comprada for aprovada na triagem.',
  recebimento_conferido: 'O saldo sai quando o Estoque conferir toda a mercadoria comprada.',
  coleta_liberada: 'O pagamento sai quando a coleta for liberada.',
};

const MOTIVO: Record<string, string> = {
  ocorrencia_aberta: 'Há uma ocorrência aberta nesta compra. Sai quando Compras resolver.',
  ocorrencia_sem_valor:
    'A ocorrência foi resolvida com desconto, e falta Compras informar o valor.',
  aguarda_encerramento:
    'Houve devolução. Compras precisa encerrar a compra com a quantidade aceita.',
  triagem_parcial: 'A triagem aprovou só parte da compra.',
  compra_incompleta: 'Ainda faltam peças.',
  triagem_repetida:
    'O mesmo lote foi triado mais de uma vez. O Estoque precisa corrigir a triagem.',
  recebimento_com_divergencia: 'O último recebimento teve divergência.',
  quantidade_da_compra_nao_informada: 'Compras ainda não informou a quantidade comprada.',
  encerramento_com_outra_quantidade:
    'Compras encerrou a compra com uma quantidade diferente da pedida. Precisa mandar de novo.',
};

/** Parcela de compra que ainda não pode ser paga: devolve o motivo, em uma frase. */
export function useParcelaEmEspera(contaId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['parcela-em-espera', contaId],
    queryFn: async () => {
      if (!contaId) return null;
      const { data, error } = await supabase
        .from('pagamento_solicitado_parcelas')
        .select('gatilho, liberacao_status, pendencias')
        .eq('conta_pagar_id', contaId)
        .maybeSingle();
      if (error) throw error;
      if (data?.liberacao_status !== 'aguardando_gatilho') return null;
      const motivos = (data.pendencias ?? []).map((p) => MOTIVO[p]).filter(Boolean);
      return [...motivos, ESPERA[data.gatilho] ?? 'Falta a liberação de Compras.'].join(' ');
    },
    enabled: enabled && !!contaId,
    staleTime: 0,
  });
}
