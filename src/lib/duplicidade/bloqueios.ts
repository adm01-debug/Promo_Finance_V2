/**
 * Ciclo de vida de um bloqueio de duplicidade (`public.bloqueios_duplicidade.status`).
 *
 * ativo      -> aguardando revisão
 * confirmado -> revisado: era duplicidade de fato; o bloqueio vale
 * liberado   -> revisado: lançamento legítimo; o próximo envio idêntico passa uma vez
 * utilizado  -> a liberação já foi consumida por um lançamento
 */

export const STATUS_BLOQUEIO = ['ativo', 'confirmado', 'liberado', 'utilizado'] as const;
export type StatusBloqueio = (typeof STATUS_BLOQUEIO)[number];
export type AcaoBloqueio = 'liberar' | 'confirmar';

export const OBSERVACAO_LIBERACAO_MIN = 10;
export const OBSERVACAO_MAX = 500;

export function normalizarStatusBloqueio(status: string | null | undefined): StatusBloqueio {
  const valor = (status ?? '').trim().toLowerCase();
  return (STATUS_BLOQUEIO as readonly string[]).includes(valor)
    ? (valor as StatusBloqueio)
    : 'ativo';
}

export function rotuloStatusBloqueio(status: string | null | undefined): string {
  switch (normalizarStatusBloqueio(status)) {
    case 'confirmado':
      return 'Duplicidade confirmada';
    case 'liberado':
      return 'Liberado';
    case 'utilizado':
      return 'Liberação utilizada';
    default:
      return 'Aguardando revisão';
  }
}

/** Só bloqueio ainda aguardando revisão pode ser liberado ou confirmado. */
export function podeResolverBloqueio(status: string | null | undefined): boolean {
  return normalizarStatusBloqueio(status) === 'ativo';
}

export type ResultadoResolucao =
  { ok: true; acao: AcaoBloqueio; observacao: string | null } | { ok: false; erro: string };

/** Liberar exige justificativa (trilha de auditoria); confirmar aceita observação opcional. */
export function validarResolucaoBloqueio(
  acao: AcaoBloqueio,
  observacao: string | null | undefined
): ResultadoResolucao {
  const texto = (observacao ?? '').trim();
  if (texto.length > OBSERVACAO_MAX) {
    return { ok: false, erro: `A observação pode ter no máximo ${OBSERVACAO_MAX} caracteres.` };
  }
  if (acao === 'liberar' && texto.length < OBSERVACAO_LIBERACAO_MIN) {
    return {
      ok: false,
      erro: `Para liberar, explique o motivo (mínimo ${OBSERVACAO_LIBERACAO_MIN} caracteres).`,
    };
  }
  return { ok: true, acao, observacao: texto || null };
}
