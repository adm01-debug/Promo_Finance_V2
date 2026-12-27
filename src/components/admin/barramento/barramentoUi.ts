/** Formatação e leitura de erro compartilhadas pelos painéis do barramento. */
import type { StatusEntrega } from '@/hooks/admin/useBarramento';

export const fmtData = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

/**
 * Mensagem do servidor primeiro: as regras de negócio do barramento (somente
 * admin, https, prefixo PROMO_EVENTOS_, só o morto reenfileira) moram nas RPCs,
 * e é o texto delas que explica a recusa a quem está na tela.
 */
export function mensagemDoErro(erro: unknown, padrao: string): string {
  const m = (erro as { message?: string } | null)?.message;
  return m && m.trim() ? m : padrao;
}

export const CLASSE_BADGE: Record<StatusEntrega, string> = {
  morto: 'bg-destructive/20 text-destructive border-destructive/30',
  entregue: '',
  enviando: 'bg-blue-500/20 text-blue-600 border-blue-500/30',
  pendente: 'bg-yellow-500/20 text-yellow-600 border-yellow-500/30',
  // Falhou e espera a próxima tentativa (estado do kit de eventos 0.20.7).
  erro: 'bg-orange-500/20 text-orange-600 border-orange-500/30',
};
