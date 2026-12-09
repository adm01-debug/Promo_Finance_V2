/**
 * Histórico de simulações de regime tributário (tabela `simulacoes`).
 *
 * Regras de negócio PURAS (sem I/O) usadas pela persistência, pela tela
 * "Histórico de simulações" e pela reexecução:
 *  - normalização e hash determinístico dos inputs (deduplica reexecução idêntica);
 *  - execução do motor com medição de tempo e montagem da linha a gravar;
 *  - leitura defensiva da linha (colunas jsonb não têm forma garantida);
 *  - comparação lado a lado de duas simulações;
 *  - paginação.
 */
import type { Tables, TablesInsert, Json } from '@/integrations/supabase/types';
import { decidirRegime } from './decidir-regime';
import { normalizarParametrosSnapshot } from './historico-simulacao';
import { canonicalizar, sha256Hex } from './simulacoes-hash';
import { VERSAO_MOTOR_TRIBUTARIO } from './versao';
import type {
  ParametrosSimulacao,
  RegimeTributario,
  ResultadoCenario,
  ResultadoDecisao,
} from './types';

/** Valor de `simulacoes.tipo` para a comparação Simples × Presumido × Real. */
export const TIPO_SIMULACAO_REGIMES = 'comparativo_regimes' as const;

/** Valores de `simulacoes.status` (coluna text sem enum): exclusão é lógica. */
export const STATUS_SIMULACAO = { concluida: 'concluida', excluida: 'excluida' } as const;

export type RegimeEnumDb = NonNullable<Tables<'simulacoes'>['regime_recomendado']>;

const REGIME_PARA_ENUM: Record<RegimeTributario, RegimeEnumDb> = {
  simples_nacional: 'SIMPLES',
  lucro_presumido: 'PRESUMIDO',
  lucro_real: 'REAL',
};

/** Base legal de cada regime (mesma citada em `decidirRegime`). */
export const BASE_LEGAL_REGIME: Record<RegimeTributario, string> = {
  simples_nacional: 'LC 123/2006 (Simples Nacional)',
  lucro_presumido: 'Lei 9.249/95 (Lucro Presumido)',
  lucro_real: 'Lei 9.430/96 (Lucro Real)',
};

export const ROTULO_REGIME: Record<RegimeTributario, string> = {
  simples_nacional: 'Simples Nacional',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
};

export const REGIMES_ORDEM: readonly RegimeTributario[] = [
  'simples_nacional',
  'lucro_presumido',
  'lucro_real',
];

export function regimeParaEnumDb(regime: RegimeTributario): RegimeEnumDb {
  return REGIME_PARA_ENUM[regime];
}

/** Enum do banco -> regime do motor. MEI/ARBITRADO não são comparados pelo motor. */
export function regimeDeEnumDb(valor: string | null | undefined): RegimeTributario | null {
  const achado = (Object.entries(REGIME_PARA_ENUM) as [RegimeTributario, RegimeEnumDb][]).find(
    ([, enumDb]) => enumDb === valor
  );
  return achado ? achado[0] : null;
}

// ---------------------------------------------------------------------------
// Inputs, canonicalização e hash
// ---------------------------------------------------------------------------

export interface OpcoesSimulacao {
  anoReferencia: number;
  mesReferencia: number;
  regimeAtual: RegimeTributario | null;
}

/** Tudo o que determina o resultado do motor: parâmetros + opções de execução. */
export interface InputsSimulacao {
  parametros: ParametrosSimulacao;
  opcoes: OpcoesSimulacao;
}

function ehRegime(v: unknown): v is RegimeTributario {
  return v === 'simples_nacional' || v === 'lucro_presumido' || v === 'lucro_real';
}

function ordenarSerieDesc<T extends { ano: number; mes: number }>(serie: T[]): T[] {
  return [...serie].sort((a, b) => (a.ano !== b.ano ? b.ano - a.ano : b.mes - a.mes));
}

/**
 * Normaliza os inputs de forma canônica: parâmetros validados/limitados (mesma
 * regra do snapshot de `regimes_simulados`), séries mensais só com os campos do
 * motor e em ordem mais-recente-primeiro. Entradas equivalentes geram inputs
 * idênticos — pré-condição do hash determinístico.
 * @throws Error quando os parâmetros não são utilizáveis.
 */
export function normalizarInputs(
  parametros: ParametrosSimulacao,
  opcoes: OpcoesSimulacao
): InputsSimulacao {
  const normalizado = normalizarParametrosSnapshot(parametros);
  if (!normalizado) throw new Error('Parâmetros inválidos: faturamento anual não informado.');
  const { faturamentoMensal, folhaMensal, ...resto } = normalizado;
  const saida: Record<string, unknown> = { ...resto };
  if (faturamentoMensal) saida.faturamentoMensal = ordenarSerieDesc(faturamentoMensal);
  if (folhaMensal) saida.folhaMensal = ordenarSerieDesc(folhaMensal);
  // Campos obrigatórios do motor: o snapshot os limita, mas não os exige.
  if (typeof saida.margemLucro !== 'number') saida.margemLucro = parametros.margemLucro;
  if (typeof saida.percentualServicos !== 'number') {
    saida.percentualServicos = parametros.percentualServicos;
  }
  return {
    parametros: saida as unknown as ParametrosSimulacao,
    opcoes: {
      anoReferencia: opcoes.anoReferencia,
      mesReferencia: opcoes.mesReferencia,
      regimeAtual: opcoes.regimeAtual ?? null,
    },
  };
}

/**
 * Hash determinístico dos inputs (`simulacoes.hash_inputs`). Não inclui empresa
 * nem versão do motor: a deduplicação combina o hash com os dois no filtro.
 */
export function calcularHashInputs(inputs: InputsSimulacao): string {
  return sha256Hex(canonicalizar(inputs));
}

// ---------------------------------------------------------------------------
// Execução e montagem da linha
// ---------------------------------------------------------------------------

export interface ExecucaoSimulacao {
  resultado: ResultadoDecisao;
  tempoExecucaoMs: number;
}

/** Executa o motor sobre os inputs normalizados, medindo o tempo (ms inteiros). */
export function executarSimulacaoRegimes(
  inputs: InputsSimulacao,
  relogio: () => number = () => performance.now()
): ExecucaoSimulacao {
  const inicio = relogio();
  const resultado = decidirRegime(inputs.parametros, {
    anoReferencia: inputs.opcoes.anoReferencia,
    mesReferencia: inputs.opcoes.mesReferencia,
    regimeAtual: inputs.opcoes.regimeAtual ?? undefined,
  });
  const tempoExecucaoMs = Math.max(0, Math.round(relogio() - inicio));
  return { resultado, tempoExecucaoMs };
}

function arredondar(valor: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

function cenarioDoRegime(
  resultado: ResultadoDecisao,
  regime: RegimeTributario
): ResultadoCenario | null {
  return resultado.cenarios.find((c) => c.regime === regime) ?? null;
}

/**
 * Monta a linha de `simulacoes` a partir da execução. `carga_tributaria_recomendada`
 * é fração (0..2, CHECK do banco); o motor usa percentual, daí a divisão por 100.
 */
export function montarLinhaSimulacao(
  inputs: InputsSimulacao,
  execucao: ExecucaoSimulacao,
  contexto: { empresaId: string; userId: string | null }
): TablesInsert<'simulacoes'> {
  const { resultado } = execucao;
  const { opcoes } = inputs;
  const recomendado = resultado.recomendado;
  const carga = Number.isFinite(recomendado.cargaEfetiva)
    ? Math.min(2, Math.max(0, arredondar(recomendado.cargaEfetiva / 100, 4)))
    : null;
  const economia =
    resultado.economiaAnualVsAtual !== undefined && Number.isFinite(resultado.economiaAnualVsAtual)
      ? arredondar(resultado.economiaAnualVsAtual, 2)
      : null;
  const json = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null)) as Json;

  return {
    empresa_id: contexto.empresaId,
    tipo: TIPO_SIMULACAO_REGIMES,
    status: STATUS_SIMULACAO.concluida,
    periodo_inicio: `${opcoes.anoReferencia}-01-01`,
    periodo_fim: `${opcoes.anoReferencia}-12-31`,
    inputs: json(inputs) as NonNullable<Json>,
    // Coluna legada NOT NULL: guarda as opções de execução (ano/mês/regime atual).
    parametros: json(opcoes) as NonNullable<Json>,
    hash_inputs: calcularHashInputs(inputs),
    resultado_simples: json(cenarioDoRegime(resultado, 'simples_nacional')),
    resultado_presumido: json(cenarioDoRegime(resultado, 'lucro_presumido')),
    resultado_real: json(cenarioDoRegime(resultado, 'lucro_real')),
    // Metadados que não cabem nas colunas por regime.
    resultado: json({
      alertas: resultado.alertas,
      justificativa: resultado.justificativa,
      segundoLugar: resultado.segundoLugar?.regime ?? null,
    }),
    regime_recomendado: regimeParaEnumDb(recomendado.regime),
    economia_anual_estimada: economia,
    carga_tributaria_recomendada: carga,
    motivo_recomendacao: resultado.justificativa,
    base_legal_decisao: BASE_LEGAL_REGIME[recomendado.regime],
    versao_motor: VERSAO_MOTOR_TRIBUTARIO,
    tempo_execucao_ms: execucao.tempoExecucaoMs,
    executada_por: contexto.userId,
    created_by: contexto.userId,
  };
}

// ---------------------------------------------------------------------------
// Leitura defensiva da linha
// ---------------------------------------------------------------------------

export interface SimulacaoHistorico {
  id: string;
  empresaId: string;
  criadaEm: string;
  status: string;
  versaoMotor: string;
  hashInputs: string;
  periodoInicio: string;
  periodoFim: string;
  /** null quando o jsonb salvo não é reexecutável. */
  inputs: InputsSimulacao | null;
  cenarios: Partial<Record<RegimeTributario, ResultadoCenario>>;
  regimeRecomendado: RegimeTributario | null;
  economiaAnual: number | null;
  /** Fração (0..2), como gravada no banco. */
  cargaRecomendada: number | null;
  motivo: string | null;
  baseLegal: string | null;
  tempoExecucaoMs: number | null;
  executadaPor: string | null;
  alertas: string[];
}

function ehRegistro(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function numeroOuNulo(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Extrai um cenário do jsonb, exigindo o mínimo que a tela consome. */
export function extrairCenario(bruto: unknown): ResultadoCenario | null {
  if (!ehRegistro(bruto)) return null;
  const total = numeroOuNulo(bruto.totalTributos);
  const carga = numeroOuNulo(bruto.cargaEfetiva);
  if (!ehRegime(bruto.regime) || total === null || carga === null) return null;
  if (typeof bruto.nome !== 'string' || typeof bruto.elegivel !== 'boolean') return null;
  return { ...bruto, totalTributos: total, cargaEfetiva: carga } as unknown as ResultadoCenario;
}

/** Extrai inputs reexecutáveis do jsonb; null se faltar algo que o motor exige. */
export function extrairInputs(bruto: unknown): InputsSimulacao | null {
  if (!ehRegistro(bruto) || !ehRegistro(bruto.opcoes)) return null;
  const ano = numeroOuNulo(bruto.opcoes.anoReferencia);
  const mes = numeroOuNulo(bruto.opcoes.mesReferencia);
  if (ano === null || mes === null || mes < 1 || mes > 12) return null;
  const regimeAtual = ehRegime(bruto.opcoes.regimeAtual) ? bruto.opcoes.regimeAtual : null;
  const parametros = normalizarParametrosSnapshot(bruto.parametros);
  if (!parametros) return null;
  if (typeof parametros.margemLucro !== 'number') return null;
  if (typeof parametros.percentualServicos !== 'number') return null;
  return {
    parametros: parametros as ParametrosSimulacao,
    opcoes: { anoReferencia: ano, mesReferencia: mes, regimeAtual },
  };
}

export function lerSimulacao(row: Tables<'simulacoes'>): SimulacaoHistorico {
  const cenarios: SimulacaoHistorico['cenarios'] = {};
  const simples = extrairCenario(row.resultado_simples);
  const presumido = extrairCenario(row.resultado_presumido);
  const real = extrairCenario(row.resultado_real);
  if (simples) cenarios.simples_nacional = simples;
  if (presumido) cenarios.lucro_presumido = presumido;
  if (real) cenarios.lucro_real = real;
  const meta = ehRegistro(row.resultado) ? row.resultado : {};
  return {
    id: row.id,
    empresaId: row.empresa_id,
    criadaEm: row.created_at,
    status: row.status,
    versaoMotor: row.versao_motor,
    hashInputs: row.hash_inputs,
    periodoInicio: row.periodo_inicio,
    periodoFim: row.periodo_fim,
    inputs: extrairInputs(row.inputs),
    cenarios,
    regimeRecomendado: regimeDeEnumDb(row.regime_recomendado),
    economiaAnual: numeroOuNulo(row.economia_anual_estimada),
    cargaRecomendada: numeroOuNulo(row.carga_tributaria_recomendada),
    motivo: row.motivo_recomendacao,
    baseLegal: row.base_legal_decisao,
    tempoExecucaoMs: numeroOuNulo(row.tempo_execucao_ms),
    executadaPor: row.executada_por,
    alertas: Array.isArray(meta.alertas)
      ? meta.alertas.filter((a): a is string => typeof a === 'string')
      : [],
  };
}

// ---------------------------------------------------------------------------
// Comparação lado a lado
// ---------------------------------------------------------------------------

export type ValorCampo = string | number | null;

export interface DiferencaInput {
  campo: string;
  rotulo: string;
  a: ValorCampo;
  b: ValorCampo;
}

export interface ComparacaoRegime {
  regime: RegimeTributario;
  nome: string;
  a: ResultadoCenario | null;
  b: ResultadoCenario | null;
  /** b − a (R$/ano); null se algum lado não tem o cenário. */
  deltaTotal: number | null;
  /** (b − a) / a em %; null se a = 0 ou ausente. */
  deltaPct: number | null;
  /** b − a em pontos percentuais da carga efetiva. */
  deltaCarga: number | null;
}

export interface ComparacaoSimulacoes {
  /** Mesmo hash de inputs. */
  mesmosInputs: boolean;
  diferencasInputs: DiferencaInput[];
  regimes: ComparacaoRegime[];
  recomendado: { a: RegimeTributario | null; b: RegimeTributario | null; mudou: boolean };
  economia: { a: number | null; b: number | null; delta: number | null };
  motor: { a: string; b: string; diferente: boolean };
}

const ROTULO_CAMPO: Record<string, string> = {
  faturamentoAnual: 'Faturamento anual',
  folhaAnual: 'Folha anual',
  margemLucro: 'Margem de lucro (%)',
  percentualServicos: '% serviços',
  percentualRevenda: '% revenda',
  percentualIndustria: '% indústria',
  percentualExportacao: '% exportação',
  comprasComCredito: 'Compras com crédito',
  comprasComCreditoICMS: 'Compras com crédito de ICMS',
  despesasOperacionais: 'Despesas operacionais',
  aliquotaICMS: 'Alíquota ICMS',
  aliquotaISS: 'Alíquota ISS',
  aliquotaRAT: 'Alíquota RAT/FAP',
  aliquotaTerceiros: 'Alíquota de terceiros',
  presuncaoIrpjServicos: 'Presunção IRPJ (serviços)',
  presuncaoCsllServicos: 'Presunção CSLL (serviços)',
  sublimiteEstadual: 'Sublimite estadual',
  issRetidoFonte: 'ISS retido na fonte',
  prejuizoFiscalAcumulado: 'Prejuízo fiscal acumulado',
  baseNegativaCsllAcumulada: 'Base negativa de CSLL acumulada',
  periodicidadeApuracao: 'Periodicidade de apuração',
  lucroTrimestral: 'Lucro por trimestre',
  uf: 'UF',
  atividadePrincipal: 'Atividade principal',
  cnaePrincipal: 'CNAE principal',
  faturamentoMensalTotal: 'Histórico de faturamento (soma)',
  folhaMensalTotal: 'Histórico de folha (soma)',
  anoReferencia: 'Ano de referência',
  mesReferencia: 'Mês de referência',
  regimeAtual: 'Regime atual',
};

export function rotuloCampoInput(campo: string): string {
  return ROTULO_CAMPO[campo] ?? campo;
}

/** Achata os inputs em campos comparáveis (séries mensais viram a soma). */
export function achatarInputs(inputs: InputsSimulacao): Record<string, ValorCampo> {
  const { faturamentoMensal, folhaMensal, lucroTrimestral, ...resto } = inputs.parametros;
  const plano: Record<string, ValorCampo> = {};
  for (const [campo, valor] of Object.entries(resto)) {
    if (typeof valor === 'number' || typeof valor === 'string') plano[campo] = valor;
  }
  if (lucroTrimestral) plano.lucroTrimestral = lucroTrimestral.join(' / ');
  if (faturamentoMensal) {
    plano.faturamentoMensalTotal = faturamentoMensal.reduce((s, m) => s + m.receita_bruta, 0);
  }
  if (folhaMensal) plano.folhaMensalTotal = folhaMensal.reduce((s, m) => s + m.total_folha, 0);
  plano.anoReferencia = inputs.opcoes.anoReferencia;
  plano.mesReferencia = inputs.opcoes.mesReferencia;
  plano.regimeAtual = inputs.opcoes.regimeAtual ? ROTULO_REGIME[inputs.opcoes.regimeAtual] : null;
  return plano;
}

function diferencasDeInputs(a: InputsSimulacao | null, b: InputsSimulacao | null) {
  const planoA = a ? achatarInputs(a) : {};
  const planoB = b ? achatarInputs(b) : {};
  const campos = [...new Set([...Object.keys(planoA), ...Object.keys(planoB)])];
  const diferencas: DiferencaInput[] = [];
  for (const campo of campos) {
    const va = planoA[campo] ?? null;
    const vb = planoB[campo] ?? null;
    if (va !== vb) diferencas.push({ campo, rotulo: rotuloCampoInput(campo), a: va, b: vb });
  }
  return diferencas.sort((x, y) => x.rotulo.localeCompare(y.rotulo, 'pt-BR'));
}

/**
 * Compara duas simulações (convenção: delta = b − a; a UI passa a mais antiga
 * como `a`). Função pura, sem mutação.
 */
export function compararSimulacoes(
  a: SimulacaoHistorico,
  b: SimulacaoHistorico
): ComparacaoSimulacoes {
  const regimes: ComparacaoRegime[] = REGIMES_ORDEM.map((regime) => {
    const ca = a.cenarios[regime] ?? null;
    const cb = b.cenarios[regime] ?? null;
    const ambos = ca !== null && cb !== null;
    const deltaTotal = ambos ? cb.totalTributos - ca.totalTributos : null;
    return {
      regime,
      nome: ROTULO_REGIME[regime],
      a: ca,
      b: cb,
      deltaTotal,
      deltaPct:
        ambos && deltaTotal !== null && ca.totalTributos !== 0
          ? (deltaTotal / ca.totalTributos) * 100
          : null,
      deltaCarga: ambos ? cb.cargaEfetiva - ca.cargaEfetiva : null,
    };
  });
  return {
    mesmosInputs: a.hashInputs === b.hashInputs,
    diferencasInputs: diferencasDeInputs(a.inputs, b.inputs),
    regimes,
    recomendado: {
      a: a.regimeRecomendado,
      b: b.regimeRecomendado,
      mudou: a.regimeRecomendado !== b.regimeRecomendado,
    },
    economia: {
      a: a.economiaAnual,
      b: b.economiaAnual,
      delta:
        a.economiaAnual !== null && b.economiaAnual !== null
          ? b.economiaAnual - a.economiaAnual
          : null,
    },
    motor: { a: a.versaoMotor, b: b.versaoMotor, diferente: a.versaoMotor !== b.versaoMotor },
  };
}

// ---------------------------------------------------------------------------
// Paginação (server-side, via range do PostgREST)
// ---------------------------------------------------------------------------

export function totalPaginas(total: number, tamanho: number): number {
  if (!Number.isFinite(total) || total <= 0 || tamanho <= 0) return 1;
  return Math.ceil(total / tamanho);
}

/** Página (base 1) -> intervalo inclusivo `[from, to]` do `.range()`. */
export function intervaloPagina(pagina: number, tamanho: number): { from: number; to: number } {
  const p = Number.isFinite(pagina) ? Math.max(1, Math.floor(pagina)) : 1;
  const from = (p - 1) * tamanho;
  return { from, to: from + tamanho - 1 };
}
