export type GrupoSituacao = 'regular' | 'irregular' | 'encerrada' | 'desconhecida';

export interface EstiloSituacao {
  grupo: GrupoSituacao;
  rotulo: string;
  className: string;
}

const ESTILOS: Record<string, EstiloSituacao> = {
  ATIVA: {
    grupo: 'regular',
    rotulo: 'Ativa',
    className: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  },
  SUSPENSA: {
    grupo: 'irregular',
    rotulo: 'Suspensa',
    className: 'border-amber-300 bg-amber-100 text-amber-800',
  },
  INAPTA: {
    grupo: 'irregular',
    rotulo: 'Inapta',
    className: 'border-amber-300 bg-amber-100 text-amber-800',
  },
  BAIXADA: {
    grupo: 'encerrada',
    rotulo: 'Baixada',
    className: 'border-red-300 bg-red-100 text-red-800',
  },
  NULA: {
    grupo: 'encerrada',
    rotulo: 'Nula',
    className: 'border-red-300 bg-red-100 text-red-800',
  },
};

/** Normaliza a situação vinda da consulta: "Ativa", "ATIVA", "Baixada " → "ATIVA". */
export function normalizarSituacao(situacao: string | null | undefined): string {
  return (situacao || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
}

/** Cor e rótulo por situação cadastral. Situação desconhecida/ausente fica neutra. */
export function descreverSituacao(situacao: string | null | undefined): EstiloSituacao {
  const chave = normalizarSituacao(situacao);
  const estilo = ESTILOS[chave];
  if (estilo) return estilo;
  return {
    grupo: 'desconhecida',
    rotulo: situacao?.trim() || 'Não consultada',
    className: 'border-muted-foreground/30 bg-muted text-muted-foreground',
  };
}
