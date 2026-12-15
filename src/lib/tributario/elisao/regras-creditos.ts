// Regras de crédito tributário (public.elisao_regras_creditos): casamento regra x item,
// cálculo do crédito e filtros do cadastro. Funções puras, sem acesso a banco.
//
// Convenção do catálogo: `ncm` guarda um NCM exato (8 dígitos); `ncm_prefixo` guarda um
// prefixo (2 a 8 dígitos). NCM vazio ou "00000000" significa "qualquer NCM". `cst_csosn`
// vazio significa "qualquer CST/CSOSN".

export interface RegraCreditoCasavel {
  id: string;
  codigo: string;
  ncm: string | null;
  ncm_prefixo: string | null;
  cst_csosn: string | null;
  ativo: boolean;
}

export interface RegraCreditoCalculavel extends RegraCreditoCasavel {
  nome: string;
  metodologia: string | null;
  aliquota: number | null;
}

export interface ItemCredito {
  ncm: string | null | undefined;
  cst_csosn: string | null | undefined;
}

export type EspecificidadeRegra = 'ncm_exato' | 'prefixo' | 'generica';

export interface RegraSelecionada<R extends RegraCreditoCasavel> {
  regra: R;
  especificidade: EspecificidadeRegra;
  /** Maior = mais específica (NCM exato > prefixo mais longo > genérica; CST casado desempata). */
  peso: number;
}

export const NCM_TAMANHO = 8;
export const PREFIXO_NCM_MIN = 2;

const PESO_NCM_EXATO = 1000;
const PESO_PREFIXO_BASE = 100;
const PESO_CST = 1;

export const soDigitos = (valor: string | null | undefined): string =>
  (valor ?? '').replace(/\D/g, '');

/** NCM exato válido (8 dígitos) ou `null` quando vazio, curinga ("00000000") ou inválido. */
export function normalizarNcmRegra(ncm: string | null | undefined): string | null {
  const d = soDigitos(ncm);
  if (d.length !== NCM_TAMANHO || /^0+$/.test(d)) return null;
  return d;
}

/** Prefixo de NCM válido (2 a 8 dígitos) ou `null`. */
export function normalizarPrefixoNcm(prefixo: string | null | undefined): string | null {
  const d = soDigitos(prefixo);
  return d.length >= PREFIXO_NCM_MIN && d.length <= NCM_TAMANHO ? d : null;
}

/** Mensagem de erro para o NCM exato informado no cadastro; `null` quando válido ou vazio. */
export function validarNcmExatoRegra(ncm: string): string | null {
  if (ncm.trim() === '') return null;
  if (!/^[\d.\s]+$/.test(ncm)) return 'NCM deve conter apenas dígitos (ex.: 3923.50.00)';
  const d = soDigitos(ncm);
  if (d.length !== NCM_TAMANHO) return 'NCM deve ter 8 dígitos';
  return null;
}

/** Mensagem de erro para o prefixo de NCM informado no cadastro; `null` quando válido ou vazio. */
export function validarPrefixoNcmRegra(prefixo: string): string | null {
  if (prefixo.trim() === '') return null;
  if (!/^[\d.\s]+$/.test(prefixo)) return 'Prefixo deve conter apenas dígitos (ex.: 3923)';
  const d = soDigitos(prefixo);
  if (d.length < PREFIXO_NCM_MIN || d.length > NCM_TAMANHO) {
    return `Prefixo deve ter de ${PREFIXO_NCM_MIN} a ${NCM_TAMANHO} dígitos`;
  }
  return null;
}

/** CST (2 dígitos) ou CSOSN (3 dígitos); `null` quando válido ou vazio. */
export function validarCstCsosnRegra(cst: string): string | null {
  const t = cst.trim();
  if (t === '') return null;
  return /^\d{2,3}$/.test(t) ? null : 'CST deve ter 2 dígitos ou CSOSN 3 dígitos';
}

/**
 * Decide se a regra casa com o item e quão específica é. Regra inativa nunca casa.
 * Quando a regra exige CST/CSOSN e o item não o informa, não casa (não se presume).
 */
export function casarRegraComItem<R extends RegraCreditoCasavel>(
  regra: R,
  item: ItemCredito
): RegraSelecionada<R> | null {
  if (!regra.ativo) return null;

  const itemNcm = soDigitos(item.ncm);
  const ncmRegra = normalizarNcmRegra(regra.ncm);
  const prefixoRegra = normalizarPrefixoNcm(regra.ncm_prefixo);

  if (ncmRegra !== null && itemNcm !== ncmRegra) return null;
  if (prefixoRegra !== null && !itemNcm.startsWith(prefixoRegra)) return null;

  const cstRegra = soDigitos(regra.cst_csosn);
  if (cstRegra !== '' && soDigitos(item.cst_csosn) !== cstRegra) return null;

  const especificidade: EspecificidadeRegra =
    ncmRegra !== null ? 'ncm_exato' : prefixoRegra !== null ? 'prefixo' : 'generica';
  const pesoNcm =
    ncmRegra !== null
      ? PESO_NCM_EXATO
      : prefixoRegra !== null
        ? PESO_PREFIXO_BASE + prefixoRegra.length
        : 0;

  return { regra, especificidade, peso: pesoNcm + (cstRegra !== '' ? PESO_CST : 0) };
}

/** Todas as regras que casam com o item, da mais para a menos específica (empate: código). */
export function regrasQueCasam<R extends RegraCreditoCasavel>(
  regras: readonly R[],
  item: ItemCredito
): RegraSelecionada<R>[] {
  return regras
    .map((r) => casarRegraComItem(r, item))
    .filter((m): m is RegraSelecionada<R> => m !== null)
    .sort((a, b) => b.peso - a.peso || a.regra.codigo.localeCompare(b.regra.codigo));
}

/** A regra mais específica que casa com o item, ou `null` quando nenhuma casa. */
export function selecionarRegra<R extends RegraCreditoCasavel>(
  regras: readonly R[],
  item: ItemCredito
): RegraSelecionada<R> | null {
  return regrasQueCasam(regras, item)[0] ?? null;
}

/** Crédito = base x alíquota (%), 2 casas. `null` sem alíquota; base inválida ou negativa gera 0. */
export function calcularCreditoRegra(
  valorBase: number,
  aliquota: number | null | undefined
): number | null {
  if (aliquota === null || aliquota === undefined || !Number.isFinite(aliquota)) return null;
  if (!Number.isFinite(valorBase) || valorBase <= 0) return 0;
  return Math.round(((valorBase * aliquota) / 100 + Number.EPSILON) * 100) / 100;
}

export interface CreditoParaRegra extends ItemCredito {
  valor_base: number;
}

export interface AplicacaoRegraCredito {
  regra_id: string;
  metodologia_aplicada: string;
  /** `null` quando não há como calcular (sem base ou sem alíquota): o valor atual é mantido. */
  valor_credito_calculado: number | null;
  especificidade: EspecificidadeRegra;
}

/**
 * O que gravar na auditoria ao aplicar o catálogo a um crédito: a regra escolhida, a
 * metodologia dela e, havendo base e alíquota, o crédito recalculado.
 */
export function aplicarRegraAoCredito(
  credito: CreditoParaRegra,
  regras: readonly RegraCreditoCalculavel[]
): AplicacaoRegraCredito | null {
  const escolhida = selecionarRegra(regras, credito);
  if (!escolhida) return null;
  const { regra } = escolhida;
  const calculado =
    credito.valor_base > 0 ? calcularCreditoRegra(credito.valor_base, regra.aliquota) : null;
  return {
    regra_id: regra.id,
    metodologia_aplicada: regra.metodologia?.trim() || regra.nome,
    valor_credito_calculado: calculado,
    especificidade: escolhida.especificidade,
  };
}

export interface RegraCreditoFiltravel extends RegraCreditoCasavel {
  nome: string;
  descricao: string | null;
  fundamento_legal: string | null;
  base_legal: string | null;
  tipo_credito: string | null;
}

export interface FiltrosRegrasCredito {
  busca: string;
  /** `todos` | `ativas` | `inativas` */
  status: string;
  /** `todos` | `sem` | tipo de crédito */
  tipo: string;
}

export const FILTROS_REGRAS_INICIAIS: FiltrosRegrasCredito = {
  busca: '',
  status: 'todos',
  tipo: 'todos',
};

const semAcento = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtrarRegrasCredito<R extends RegraCreditoFiltravel>(
  regras: readonly R[],
  filtros: FiltrosRegrasCredito
): R[] {
  const termo = semAcento(filtros.busca.trim());
  const termoDigitos = soDigitos(filtros.busca);
  return regras.filter((r) => {
    if (filtros.status === 'ativas' && !r.ativo) return false;
    if (filtros.status === 'inativas' && r.ativo) return false;
    if (filtros.tipo === 'sem' && r.tipo_credito) return false;
    if (filtros.tipo !== 'todos' && filtros.tipo !== 'sem' && r.tipo_credito !== filtros.tipo) {
      return false;
    }
    if (!termo) return true;
    const texto = semAcento(
      [r.codigo, r.nome, r.descricao, r.fundamento_legal, r.base_legal, r.cst_csosn]
        .filter(Boolean)
        .join(' ')
    );
    if (texto.includes(termo)) return true;
    if (termoDigitos === '') return false;
    return [r.ncm, r.ncm_prefixo].some((v) => soDigitos(v).includes(termoDigitos));
  });
}
