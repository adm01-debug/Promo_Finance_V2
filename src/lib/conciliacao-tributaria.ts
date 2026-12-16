/**
 * Cálculo puro da conciliação tributária: operações × apuração × créditos.
 *
 * FIS-25 — a conciliação comparava `notas_fiscais.valor_icms` (ICMS, regime
 * antigo) com o CBS+IBS calculado a partir de `valor_total`. `notas_fiscais`
 * não guarda CBS/IBS em coluna nenhuma, então a conta nunca podia bater: toda
 * NF-e virava divergência. A fonte real do tributo destacado é
 * `operacoes_tributaveis` (`cbs_valor`/`ibs_valor`), que é o que este módulo
 * cruza com `apuracoes_tributarias` (`cbs_debitos`/`ibs_debitos`).
 */

export interface DiferencaConciliacao {
  id: string;
  tipo: 'nfe' | 'apuracao' | 'credito';
  documento: string;
  competencia: string;
  descricao: string;
  valorEsperado: number;
  valorEncontrado: number;
  diferenca: number;
  percentualDiferenca: number;
  status: 'divergente' | 'conciliado' | 'justificado';
  justificativa?: string;
  gravidade: 'baixa' | 'media' | 'alta' | 'critica';
  dataIdentificacao: Date;
}

export interface OperacaoParaConciliacao {
  id: string;
  competencia: string;
  documento_numero?: string | null;
  base_calculo?: number | null;
  cbs_valor?: number | null;
  ibs_valor?: number | null;
}

export interface ApuracaoParaConciliacao {
  id: string;
  competencia: string;
  cbs_debitos?: number | null;
  ibs_debitos?: number | null;
}

export interface CreditoParaConciliacao {
  competencia_origem: string;
  tipo_tributo: string;
  valor_credito?: number | null;
}

export interface EntradaConciliacao {
  competencia: string;
  aliquotas: { cbs: number; ibs: number };
  operacoes: OperacaoParaConciliacao[];
  apuracao?: ApuracaoParaConciliacao | null;
  creditos: CreditoParaConciliacao[];
  /** Injetável para o teste não depender do relógio. */
  agora?: () => Date;
}

const TOLERANCIA = 1;

export function calcularDivergenciasConciliacao({
  competencia,
  aliquotas,
  operacoes,
  apuracao,
  creditos,
  agora = () => new Date(),
}: EntradaConciliacao): DiferencaConciliacao[] {
  const divergencias: DiferencaConciliacao[] = [];
  const operacoesPeriodo = operacoes.filter((op) => op.competencia === competencia);

  const totalCbs = operacoesPeriodo.reduce((acc, op) => acc + (op.cbs_valor || 0), 0);
  const totalIbs = operacoesPeriodo.reduce((acc, op) => acc + (op.ibs_valor || 0), 0);
  const aliquotaTotal = (aliquotas.cbs + aliquotas.ibs) / 100;

  // Operação com tributo destacado mas base zerada (ou o inverso) é erro de
  // lançamento que a apuração agregada nunca capturaria.
  operacoesPeriodo.forEach((op) => {
    const destacado = (op.cbs_valor || 0) + (op.ibs_valor || 0);
    const esperado = (op.base_calculo || 0) * aliquotaTotal;
    if (destacado <= 0 || Math.abs(destacado - esperado) <= TOLERANCIA) return;
    divergencias.push({
      id: `operacao-tributos-${op.id}`,
      tipo: 'nfe',
      documento: op.documento_numero ?? '',
      competencia,
      descricao: `CBS/IBS destacado diverge da base na operação ${op.documento_numero ?? op.id}`,
      valorEsperado: esperado,
      valorEncontrado: destacado,
      diferenca: destacado - esperado,
      percentualDiferenca: esperado > 0 ? ((destacado - esperado) / esperado) * 100 : 0,
      status: 'divergente',
      gravidade: Math.abs(destacado - esperado) > 100 ? 'alta' : 'media',
      dataIdentificacao: agora(),
    });
  });

  if (apuracao && apuracao.competencia === competencia) {
    const pares: Array<{ tributo: 'CBS' | 'IBS'; apurado: number; esperado: number }> = [
      { tributo: 'CBS', apurado: apuracao.cbs_debitos || 0, esperado: totalCbs },
      { tributo: 'IBS', apurado: apuracao.ibs_debitos || 0, esperado: totalIbs },
    ];

    pares.forEach(({ tributo, apurado, esperado }) => {
      if (Math.abs(apurado - esperado) <= TOLERANCIA) return;
      divergencias.push({
        id: `apuracao-${tributo.toLowerCase()}-${apuracao.id}`,
        tipo: 'apuracao',
        documento: `Apuração ${competencia}`,
        competencia,
        descricao: `Total ${tributo} na apuração diverge das operações`,
        valorEsperado: esperado,
        valorEncontrado: apurado,
        diferenca: apurado - esperado,
        percentualDiferenca: esperado > 0 ? ((apurado - esperado) / esperado) * 100 : 0,
        status: 'divergente',
        gravidade: Math.abs(apurado - esperado) > 1000 ? 'critica' : 'alta',
        dataIdentificacao: agora(),
      });
    });
  }

  const totalCreditosCbs = creditos
    .filter((c) => c.competencia_origem === competencia && c.tipo_tributo === 'CBS')
    .reduce((acc, c) => acc + (c.valor_credito || 0), 0);

  if (totalCreditosCbs > 0 && Math.abs(totalCreditosCbs - totalCbs * 0.5) > 100) {
    divergencias.push({
      id: `creditos-cbs-${competencia}`,
      tipo: 'credito',
      documento: `Créditos CBS ${competencia}`,
      competencia,
      descricao: `Créditos CBS podem estar inconsistentes com operações`,
      valorEsperado: totalCbs * 0.5,
      valorEncontrado: totalCreditosCbs,
      diferenca: totalCreditosCbs - totalCbs * 0.5,
      percentualDiferenca: 10,
      status: 'divergente',
      gravidade: 'media',
      dataIdentificacao: agora(),
    });
  }

  return divergencias;
}
