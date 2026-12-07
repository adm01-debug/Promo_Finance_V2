/**
 * Políticas de retenção de dados (`public.retencao_politicas`).
 *
 * A tabela governa o expurgo de 66 tabelas em produção: é lida pelo job
 * `cleanup_log_tables` e pelo Gate #35 do CI (`gate_35_tabelas_sem_retencao`).
 * Nada no app a expunha — a regra que apaga dado do cliente era invisível ao
 * dono do negócio.
 *
 * A leitura usa a RPC `get_retencao_politicas_status()` (SECURITY DEFINER,
 * `EXECUTE` já concedido a `authenticated`), que foi criada exatamente para
 * isso e nunca era chamada. A RPC levanta `42501 Acesso negado` para quem não
 * é admin, e `retencao_politicas` só tem policy de SELECT para admin — por
 * isso a consulta é habilitada apenas para admin e não existe escrita aqui.
 */
import { useQuery } from '@tanstack/react-query';
import { supabaseDyn } from '@/lib/supabase-dynamic';

export interface PoliticaRetencao {
  tabela: string;
  coluna: string | null;
  dias: number | null;
  ativo: boolean;
  motivo: string;
}

export interface ResumoRetencao {
  total: number;
  ativas: number;
  inativas: number;
  semPrazo: number;
  menorPrazo: number | null;
  maiorPrazo: number | null;
}

/**
 * `supabaseDyn.rpc` rejeita com `{ message: string }`, não com `Error`
 * (src/lib/supabase-dynamic.ts) — checar só `instanceof Error` perderia o
 * motivo real.
 */
export function mensagemDeErroRetencao(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return 'Erro ao consultar get_retencao_politicas_status.';
}

export function resumirRetencao(politicas: PoliticaRetencao[]): ResumoRetencao {
  const prazos = politicas
    .filter((p) => p.ativo && typeof p.dias === 'number' && p.dias > 0)
    .map((p) => p.dias as number);

  return {
    total: politicas.length,
    ativas: politicas.filter((p) => p.ativo).length,
    inativas: politicas.filter((p) => !p.ativo).length,
    // `dias IS NULL` = retenção indefinida (o CHECK de coerência da tabela
    // exige `coluna IS NULL` junto): o dado nunca é expurgado.
    semPrazo: politicas.filter((p) => p.dias == null).length,
    menorPrazo: prazos.length > 0 ? Math.min(...prazos) : null,
    maiorPrazo: prazos.length > 0 ? Math.max(...prazos) : null,
  };
}

export function useRetencaoPoliticas(habilitado: boolean) {
  return useQuery<PoliticaRetencao[]>({
    queryKey: ['retencao-politicas'],
    queryFn: async () => {
      const { data, error } = await supabaseDyn.rpc<PoliticaRetencao[]>(
        'get_retencao_politicas_status',
        {}
      );
      if (error) throw error;
      // A RPC devolve `jsonb` — `null` quando a tabela está vazia.
      const linhas = (data as unknown as PoliticaRetencao[] | null) ?? [];
      return [...linhas].sort((a, b) => a.tabela.localeCompare(b.tabela, 'pt-BR'));
    },
    enabled: habilitado,
    staleTime: 300_000,
  });
}
