import { CONFIGURACOES_IS, REGIMES_ESPECIAIS } from '@/types/reforma-tributaria';
import { arredondar, calcularComArredondamento } from './arredondamento';
import { obterLinhaCronograma } from './cronograma-oficial';
import {
  aplicarRegimeEspecial,
  determinarFaseTransicao,
  obterAliquotaIS,
  obterAliquotasTransicao,
  verificarIsencao,
} from './regras';
import type { AliquotaAntiga, DadosOperacao, ResultadoCalculo } from './types';

/** Calcula todos os tributos da Reforma Tributária */
export function calcularTributosReforma(
  dados: DadosOperacao,
  anoReferencia: number = new Date().getFullYear()
): ResultadoCalculo {
  const detalhamento: string[] = [];
  const aliquotasTransicao = obterAliquotasTransicao(anoReferencia);
  const faseTransicao = determinarFaseTransicao(anoReferencia);

  const isencao = verificarIsencao(dados);
  if (isencao.isento) {
    detalhamento.push(`Operação isenta: ${isencao.motivo}`);
    return {
      valorBase: dados.valorOperacao,
      aliquotaCBS: 0,
      valorCBS: 0,
      aliquotaIBS: 0,
      valorIBS: 0,
      aliquotaIBSEstadual: 0,
      aliquotaIBSMunicipal: 0,
      aliquotaIS: 0,
      valorIS: 0,
      totalTributosNovos: 0,
      cargaTributariaPercentual: 0,
      icmsResidual: 0,
      issResidual: 0,
      pisResidual: 0,
      cofinsResidual: 0,
      totalTributosAntigos: 0,
      valorLiquido: dados.valorOperacao,
      valorSplitPaymentCBS: 0,
      valorSplitPaymentIBS: 0,
      valorTotalSplitPayment: 0,
      faseTransicao,
      anoCalculo: anoReferencia,
      detalhamento,
      // Operação isenta não apura residual: alíquota presumida é irrelevante.
      aliquotasPadrao: [],
    };
  }

  const valorBase = dados.valorOperacao;
  detalhamento.push(`Base de cálculo: R$ ${valorBase.toFixed(2)}`);

  let aliquotaCBS = aliquotasTransicao.cbs;
  let aliquotaIBS = aliquotasTransicao.ibs;

  detalhamento.push(`Fase de transição: ${faseTransicao}`);
  detalhamento.push(`Alíquota CBS base: ${aliquotaCBS}%`);
  detalhamento.push(`Alíquota IBS base: ${aliquotaIBS}%`);

  if (dados.regimeEspecial && dados.regimeEspecial !== 'nenhum') {
    const reducoes = aplicarRegimeEspecial(aliquotaCBS, aliquotaIBS, dados.regimeEspecial);
    aliquotaCBS = reducoes.cbs;
    aliquotaIBS = reducoes.ibs;
    const regimeConfig = REGIMES_ESPECIAIS.find((r) => r.regime === dados.regimeEspecial);
    detalhamento.push(`Regime especial aplicado: ${regimeConfig?.descricao}`);
    detalhamento.push(
      `Redução efetiva acumulada (art. 7º-A): CBS ${reducoes.reducaoEfetivaCBS.toFixed(2)}% • IBS ${reducoes.reducaoEfetivaIBS.toFixed(2)}%`
    );
    detalhamento.push(`Alíquota CBS após redução: ${aliquotaCBS.toFixed(2)}%`);
    detalhamento.push(`Alíquota IBS após redução: ${aliquotaIBS.toFixed(2)}%`);
  }

  const valorCBS = calcularComArredondamento(valorBase, aliquotaCBS);
  const valorIBS = calcularComArredondamento(valorBase, aliquotaIBS);
  const { ibsUf, ibsMun } = aliquotasTransicao;
  const fracaoUf = ibsUf + ibsMun > 0 ? ibsUf / (ibsUf + ibsMun) : 0.5;
  const aliquotaIBSEstadual = aliquotaIBS * fracaoUf;
  const aliquotaIBSMunicipal = aliquotaIBS * (1 - fracaoUf);

  const aliquotaIS = obterAliquotaIS(dados.categoriaIS, dados.aliquotaISCustomizada);
  const valorIS = calcularComArredondamento(valorBase, aliquotaIS);

  // Tributos antigos (regime transitório). Os campos `*Residual` do cronograma são
  // a fração (%) do tributo ORIGINAL ainda devida — não um percentual da base
  // (ver cronograma-oficial.ts). Antes de 2029 valem 100%, ou seja, o tributo
  // antigo continua 100% cobrado e a carga cresce; tratar como base zerava
  // ICMS/ISS/PIS/COFINS até 2028.
  const aliquotaICMS = dados.aliquotaICMS ?? 18;
  const aliquotaISS = dados.aliquotaISS ?? 5;
  const aliquotaPIS = dados.aliquotaPIS ?? 1.65;
  const aliquotaCOFINS = dados.aliquotaCOFINS ?? 7.6;

  // Fallback silencioso era o achado 9 do ADR-003: sem alíquota informada o
  // motor assumia 18/5/1,65/7,6 e o resultado não dizia que era suposição.
  const aliquotasPadrao: AliquotaAntiga[] = [];
  if (dados.aliquotaICMS == null) aliquotasPadrao.push('ICMS');
  if (dados.aliquotaISS == null) aliquotasPadrao.push('ISS');
  if (dados.aliquotaPIS == null) aliquotasPadrao.push('PIS');
  if (dados.aliquotaCOFINS == null) aliquotasPadrao.push('COFINS');

  const linhaCronograma = obterLinhaCronograma(anoReferencia);

  const icmsAntigo = calcularComArredondamento(valorBase, aliquotaICMS);
  const issAntigo = calcularComArredondamento(valorBase, aliquotaISS);
  const pisAntigo = calcularComArredondamento(valorBase, aliquotaPIS);
  const cofinsAntigo = calcularComArredondamento(valorBase, aliquotaCOFINS);

  const icmsResidual = arredondar(icmsAntigo * (linhaCronograma.icmsResidual / 100));
  const issResidual = arredondar(issAntigo * (linhaCronograma.issResidual / 100));
  const pisResidual = arredondar(pisAntigo * (linhaCronograma.pisResidual / 100));
  const cofinsResidual = arredondar(cofinsAntigo * (linhaCronograma.cofinsResidual / 100));
  const totalTributosAntigos = arredondar(
    icmsResidual + issResidual + pisResidual + cofinsResidual
  );

  const totalTributosNovos = valorCBS + valorIBS + valorIS;
  const totalTributos = totalTributosNovos + totalTributosAntigos;
  const cargaTributariaPercentual = valorBase > 0 ? (totalTributos / valorBase) * 100 : 0;

  // Split payment desligado até ato conjunto CMN/BACEN (arts. 31-35 LC 214/2025)
  const valorSplitPaymentCBS = 0;
  const valorSplitPaymentIBS = 0;
  const valorTotalSplitPayment = 0;

  const valorLiquido = valorBase - totalTributos;

  detalhamento.push(`CBS calculado: R$ ${valorCBS.toFixed(2)} (${aliquotaCBS.toFixed(4)}%)`);
  detalhamento.push(`IBS calculado: R$ ${valorIBS.toFixed(2)} (${aliquotaIBS.toFixed(4)}%)`);
  if (valorIS > 0) detalhamento.push(`IS calculado: R$ ${valorIS.toFixed(2)} (${aliquotaIS}%)`);
  if (totalTributosAntigos > 0) {
    detalhamento.push(
      `Tributos antigos residuais (${linhaCronograma.icmsResidual}% de ICMS ${aliquotaICMS}%, ` +
        `${linhaCronograma.issResidual}% de ISS ${aliquotaISS}%, ` +
        `${linhaCronograma.pisResidual}% de PIS ${aliquotaPIS}%, ` +
        `${linhaCronograma.cofinsResidual}% de COFINS ${aliquotaCOFINS}%): ` +
        `R$ ${totalTributosAntigos.toFixed(2)}`
    );
  }
  detalhamento.push(`Split payment: desligado (arts. 31-35 LC 214/2025)`);
  if (aliquotasPadrao.length > 0) {
    detalhamento.push(
      `Alíquota de ${aliquotasPadrao.join(', ')} não informada na operação — ` +
        `aplicado o padrão do motor (ICMS 18%, ISS 5%, PIS 1,65%, COFINS 7,6%). ` +
        `O valor apurado não reflete a alíquota real do produto/serviço.`
    );
  }

  return {
    valorBase,
    aliquotaCBS,
    valorCBS,
    aliquotaIBS,
    valorIBS,
    aliquotaIBSEstadual,
    aliquotaIBSMunicipal,
    aliquotaIS,
    valorIS,
    totalTributosNovos,
    cargaTributariaPercentual,
    // Ano-teste (art. 348): CBS/IBS são compensáveis/dispensáveis com PIS/COFINS
    // e não integram a carga efetiva — a UI usa este flag para excluí-los.
    cbsIbsCompensavel: !!linhaCronograma.anoTeste,
    icmsResidual,
    issResidual,
    pisResidual,
    cofinsResidual,
    totalTributosAntigos,
    valorLiquido,
    valorSplitPaymentCBS,
    valorSplitPaymentIBS,
    valorTotalSplitPayment,
    faseTransicao,
    anoCalculo: anoReferencia,
    detalhamento,
    aliquotasPadrao,
  };
}
