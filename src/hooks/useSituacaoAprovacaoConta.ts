import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** ok = tem cadastro; isento = categoria dispensada; avisar e bloquear = sem cadastro. */
export type SituacaoCadastro = 'ok' | 'isento' | 'avisar' | 'bloquear';

export interface SituacaoAprovacaoConta {
  /** Precisa de aprovação: fornecedor cadastrado, ou soma do dia acima do limite. */
  exige: boolean;
  /** A aprovação que existe cobre o pagamento neste dia; nulo quando não exige. */
  liberada: boolean | null;
  cadastro: SituacaoCadastro;
  /** Maior entre a conta, a ordem de compra e a soma do dia do fornecedor. */
  valor_na_alcada: number;
  limite_analista: number;
  /** As outras contas que somam com esta para quem recebe, no dia e em sete dias. */
  somam?: { descricao: string; valor: number; vencimento: string; pago: boolean }[];
  /** A pessoa logada lançou a conta ou pediu a aprovação: não aprova nem paga. */
  eu_pedi?: boolean;
  /** Quem aprova sozinho e está fora hoje; nulo quando ninguém está. */
  titular_ausente?: { nome: string; origem: 'ferias' | 'marcada'; ate: string }[] | null;
  /** Dupla acima do valor combinado: só sai depois desta hora. */
  libera_em?: string | null;
  /** Com titular fora: quem pode assinar esta conta, dois a dois. */
  substitutos?: { nome: string; eu: boolean }[] | null;
  assinaturas?: { nome: string; em: string; como: 'titular' | 'substituto' | null; eu: boolean }[];
}

/**
 * Pergunta ao banco se a conta precisa de aprovação, se a que existe ainda vale e se quem
 * recebe tem cadastro. Outra conta para a mesma pessoa pode ter levado a soma do dia para a
 * faixa da Diretora Financeira.
 */
export function useSituacaoAprovacaoConta(
  contaId: string | undefined,
  dia: string | undefined,
  enabled: boolean
) {
  return useQuery({
    queryKey: ['situacao-aprovacao-conta', contaId, dia],
    queryFn: async () => {
      if (!contaId) return null;
      const { data, error } = await supabase.rpc('situacao_aprovacao_conta', {
        p_conta_pagar_id: contaId,
        p_dia: dia || undefined,
      });
      if (error) throw error;
      return data as unknown as SituacaoAprovacaoConta;
    },
    enabled: enabled && !!contaId,
    staleTime: 0,
  });
}
