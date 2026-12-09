/**
 * Regras de duplicidade configuráveis por empresa (`public.regras_duplicidade`).
 *
 * Funções puras: catálogo de campos, normalização, validação e resolução de qual
 * configuração o banco usa. O vocabulário de campos é o mesmo que a função
 * `avaliar_regras_duplicidade_pagar` do banco entende; mudar um exige mudar o outro.
 */

export const CAMPOS_DUPLICIDADE = [
  {
    id: 'fornecedor_id',
    rotulo: 'Fornecedor',
    descricao: 'Mesmo fornecedor cadastrado no lançamento.',
  },
  {
    id: 'cnpj_cpf',
    rotulo: 'CNPJ/CPF do fornecedor',
    descricao: 'Mesmo CNPJ/CPF no cadastro do fornecedor, mesmo com cadastros repetidos.',
  },
  { id: 'valor', rotulo: 'Valor', descricao: 'Mesmo valor bruto do lançamento.' },
  {
    id: 'numero_documento',
    rotulo: 'Número do documento',
    descricao: 'Mesma nota fiscal, fatura ou boleto.',
  },
  {
    id: 'mes_vencimento',
    rotulo: 'Mês de vencimento',
    descricao: 'Vencimento no mesmo mês e ano.',
  },
  {
    id: 'data_vencimento',
    rotulo: 'Data de vencimento',
    descricao: 'Vencimento exatamente no mesmo dia.',
  },
] as const;

export type CampoDuplicidade = (typeof CAMPOS_DUPLICIDADE)[number]['id'];

export const TEMPO_BLOQUEIO_MIN_MINUTOS = 1;
/** 30 dias. Acima disso a regra deixa de ser "tentativa repetida" e vira cadastro duplicado. */
export const TEMPO_BLOQUEIO_MAX_MINUTOS = 43200;
export const TEMPO_BLOQUEIO_PADRAO_MINUTOS = 60;

const IDS_CAMPOS: readonly string[] = CAMPOS_DUPLICIDADE.map((c) => c.id);

export function ehCampoDuplicidade(valor: string): valor is CampoDuplicidade {
  return IDS_CAMPOS.includes(valor);
}

export function rotuloCampo(id: string): string {
  return CAMPOS_DUPLICIDADE.find((c) => c.id === id)?.rotulo ?? id;
}

/** Campos que o catálogo não conhece (dado antigo): não são apagados em silêncio, só sinalizados. */
export function camposDesconhecidos(campos: readonly string[] | null | undefined): string[] {
  const limpos = (campos ?? []).map((c) => c.trim()).filter((c) => c && !ehCampoDuplicidade(c));
  return Array.from(new Set(limpos));
}

/** Remove repetidos e desconhecidos e devolve na ordem do catálogo (determinística). */
export function normalizarCampos(campos: readonly string[] | null | undefined): CampoDuplicidade[] {
  const presentes = new Set((campos ?? []).map((c) => c.trim()));
  return CAMPOS_DUPLICIDADE.filter((c) => presentes.has(c.id)).map((c) => c.id);
}

export function descreverCampos(campos: readonly string[] | null | undefined): string {
  const normalizados = normalizarCampos(campos);
  return normalizados.length ? normalizados.map(rotuloCampo).join(' + ') : 'Nenhum campo';
}

export function descreverTempo(minutos: number | null | undefined): string {
  if (minutos == null || !Number.isFinite(minutos) || minutos <= 0) return 'Sem janela';
  if (minutos % 1440 === 0) {
    const dias = minutos / 1440;
    return dias === 1 ? '1 dia' : `${dias} dias`;
  }
  if (minutos % 60 === 0) return `${minutos / 60} h`;
  if (minutos > 60) return `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
  return `${minutos} min`;
}

export interface RegraDuplicidadeInput {
  campos_validacao: CampoDuplicidade[];
  tempo_bloqueio_minutos: number;
  ativa: boolean;
}

export type ResultadoValidacaoRegra =
  { ok: true; valor: RegraDuplicidadeInput } | { ok: false; erros: string[] };

export interface EntradaRegraDuplicidade {
  campos: readonly string[];
  tempoMinutos: number | string;
  ativa?: boolean;
}

/** Valida o que o formulário digitou e monta o payload gravado em `regras_duplicidade`. */
export function validarRegraDuplicidade(entrada: EntradaRegraDuplicidade): ResultadoValidacaoRegra {
  const erros: string[] = [];
  const campos = normalizarCampos(entrada.campos);
  if (campos.length === 0) erros.push('Marque ao menos um campo para comparar.');

  const bruto =
    typeof entrada.tempoMinutos === 'string' ? entrada.tempoMinutos.trim() : entrada.tempoMinutos;
  const minutos = bruto === '' ? Number.NaN : Number(bruto);
  if (!Number.isFinite(minutos) || !Number.isInteger(minutos)) {
    erros.push('Informe o tempo de bloqueio em minutos, como número inteiro.');
  } else if (minutos < TEMPO_BLOQUEIO_MIN_MINUTOS || minutos > TEMPO_BLOQUEIO_MAX_MINUTOS) {
    erros.push(
      `O tempo de bloqueio deve ficar entre ${TEMPO_BLOQUEIO_MIN_MINUTOS} e ${TEMPO_BLOQUEIO_MAX_MINUTOS} minutos (30 dias).`
    );
  }

  if (erros.length) return { ok: false, erros };
  return {
    ok: true,
    valor: {
      campos_validacao: campos,
      tempo_bloqueio_minutos: minutos,
      ativa: entrada.ativa ?? true,
    },
  };
}

export interface RegraDuplicidadeLinha {
  id: string;
  campos_validacao: readonly string[];
  tempo_bloqueio_minutos: number | null;
  ativa: boolean | null;
  created_at?: string | null;
}

/** Chave de comparação: mesmos campos (qualquer ordem) e mesmo tempo = mesma regra. */
export function chaveRegra(
  campos: readonly string[],
  tempoMinutos: number | null | undefined
): string {
  return `${normalizarCampos(campos).join('|')}@${tempoMinutos ?? ''}`;
}

/**
 * Ids de regras repetidas: dentro de cada grupo de regras idênticas, a mais antiga fica e
 * as demais entram aqui. Hoje a empresa tem 4 linhas para 2 regras distintas.
 */
export function idsRegrasRepetidas(regras: readonly RegraDuplicidadeLinha[]): Set<string> {
  const ordenadas = [...regras].sort(
    (a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id)
  );
  const vistas = new Set<string>();
  const repetidas = new Set<string>();
  for (const regra of ordenadas) {
    const chave = chaveRegra(regra.campos_validacao, regra.tempo_bloqueio_minutos);
    if (vistas.has(chave)) repetidas.add(regra.id);
    else vistas.add(chave);
  }
  return repetidas;
}

/**
 * O banco só aplica regra com ao menos um campo e TODOS conhecidos: descartar só o campo
 * desconhecido deixaria a regra mais larga do que o dono quis.
 */
export function regraAplicavel(campos: readonly string[] | null | undefined): boolean {
  return normalizarCampos(campos).length > 0 && camposDesconhecidos(campos).length === 0;
}

export interface ConfiguracaoLegadaDuplicidade {
  versao: number;
  campos_validacao: readonly string[];
  tolerancia_dias: number;
}

export type OrigemRegrasDuplicidade =
  | { origem: 'regras'; ativas: number }
  | { origem: 'configuracao'; versao: number; campos: CampoDuplicidade[] }
  | { origem: 'padrao' };

/**
 * Qual conjunto o banco aplica para a empresa (espelha `avaliar_regras_duplicidade_pagar`):
 * regras ativas em `regras_duplicidade`; sem nenhuma, a configuração ativa de
 * `configuracoes_duplicidade` (só com tolerancia_dias > 0: tolerância 0 seria bloqueio sem janela, então o
 * banco a ignora); sem nenhuma das duas, só o bloqueio padrão do banco
 * (fornecedor + valor + documento + mês, e chave de idempotência).
 */
export function resolverOrigemRegras(
  regras: readonly RegraDuplicidadeLinha[],
  configuracao: ConfiguracaoLegadaDuplicidade | null | undefined
): OrigemRegrasDuplicidade {
  const ativas = regras.filter((r) => r.ativa !== false && regraAplicavel(r.campos_validacao));
  if (ativas.length > 0) return { origem: 'regras', ativas: ativas.length };
  const campos = normalizarCampos(configuracao?.campos_validacao);
  if (
    configuracao &&
    configuracao.tolerancia_dias > 0 &&
    regraAplicavel(configuracao.campos_validacao)
  ) {
    return { origem: 'configuracao', versao: configuracao.versao, campos };
  }
  return { origem: 'padrao' };
}
