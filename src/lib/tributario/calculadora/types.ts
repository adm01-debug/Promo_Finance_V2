// MOTOR CALCULADORA TRIBUTÁRIA — Tipos
// Todos os valores monetários em BRL, alíquotas em decimal (0.15 = 15%)

import type { AnexoSimples, RegimeTributario } from '../types';
import type { ItemMonofasico, PosicaoCadeia } from '../monofasico/types';
import type { GrauRisco } from '../folha/types';

/** Mix de NCMs sujeitos ao regime monofásico de PIS/COFINS (Etapa 36). */
export interface InputMonofasico {
  posicaoPadrao?: PosicaoCadeia;
  itens: ItemMonofasico[];
}

export type Periodicidade = 'mensal' | 'trimestral' | 'anual';
export type ModoLucroReal = 'anual_estimativa' | 'trimestral';

export interface InputReceitas {
  receitaBrutaAnual: number;
  percentualServicos: number; // 0..100
  percentualRevenda?: number;
  percentualIndustria?: number;
  percentualExportacao?: number;
  devolucoes?: number;
  descontosIncondicionais?: number;
  /** Receitas com tributação concentrada (monofásico) — saem da base normal de PIS/COFINS. */
  monofasico?: InputMonofasico;
}

export interface InputFolha {
  folhaAnual: number;
  proLabore?: number;
  aliquotaRat?: number; // decimal, ex 0.02 (override do RAT nominal)
  aliquotaTerceiros?: number; // decimal, ex 0.058 (override do FPAS)
  /** CNAE preponderante — deriva o grau de risco quando aliquotaRat não é informada. */
  cnae?: string;
  /** Grau de risco explícito (leve/medio/grave). */
  grauRisco?: GrauRisco;
  /** Fator Acidentário de Prevenção (0,5000 a 2,0000). */
  fap?: number;
  /** Código FPAS que determina o pacote de Terceiros. */
  fpas?: string;
}

export interface CreditosPisCofins {
  insumos?: number;
  energiaEletrica?: number;
  alugueisPj?: number;
  depreciacao?: number;
  fretesVenda?: number;
  devolucoesVenda?: number;
  arrendamentoMercantil?: number;
  outros?: number;
}

export interface InputLalur {
  adicoesMultas?: number;
  adicoesBrindes?: number;
  adicoesProvisoes?: number;
  adicoesDoacoes?: number;
  adicoesOutras?: number;
  exclusoesDividendos?: number;
  exclusoesReversaoProvisoes?: number;
  exclusoesIncentivos?: number;
  exclusoesOutras?: number;
}

export interface InputEstadualMunicipal {
  aliquotaIcms?: number; // decimal (ex 0.18)
  aliquotaIcmsInterestadual?: number;
  creditoIcmsCompras?: number; // R$
  icmsSt?: number;
  difal?: number;
  aliquotaIss?: number; // decimal (ex 0.05)
}

export interface InputRetencoes {
  irrfSofrido?: number;
  csrfSofrido?: number; // PIS+COFINS+CSLL 4,65% na fonte
  inssSofrido?: number;
  issRetido?: number;
}

export interface InputLucroReal {
  receitas: InputReceitas;
  lucroContabil: number;
  lalur: InputLalur;
  prejuizoAcumulado?: number; // saldo de prejuízo fiscal p/ compensar
  csllAliquotaFinanceira?: boolean;
  creditosPisCofins: CreditosPisCofins;
  folha: InputFolha;
  estadualMunicipal: InputEstadualMunicipal;
  retencoes?: InputRetencoes;
  modo: ModoLucroReal;
}

export type AtividadePresumido =
  | 'comercio'
  | 'industria'
  | 'servicos_geral'
  | 'servicos_profissionais'
  | 'transporte_cargas'
  | 'transporte_passageiros'
  | 'servicos_hospitalares';

export interface InputLucroPresumido {
  receitas: InputReceitas;
  atividade: AtividadePresumido;
  aliquotaIrpjPresuncao?: number; // override, decimal
  aliquotaCsllPresuncao?: number; // override, decimal
  folha: InputFolha;
  estadualMunicipal: InputEstadualMunicipal;
  retencoes?: InputRetencoes;
  ganhoCapital?: number;
  rendimentosAplicacoes?: number;
}

export interface InputSimples {
  receitas: InputReceitas;
  anexo: AnexoSimples;
  rbt12: number;
  folha12m: number;
  ufSublimite?: number; // default 3_600_000
  /** Anexo IV: base da CPP recolhida fora do DAS (ausente = folha12m). */
  folha?: InputFolha;
  /** Acima do sublimite: ICMS/ISS apurados fora do DAS. */
  estadualMunicipal?: InputEstadualMunicipal;
  mesReferencia?: number;
  anoReferencia?: number;
}

export interface InputReforma {
  receitas: InputReceitas;
  anoReferencia: number; // 2026..2033+
  aliquotaIcms?: number; // decimal, default 0.18 (ICMS residual da transição)
  aliquotaIss?: number; // decimal, default 0.05 (ISS residual da transição)
  regimeEspecialReducao?: number; // 0..1 (ex 0.6 para 60% redução — saúde/educ)
  aliquotaCbsAlvo?: number; // decimal, default 0.088
  aliquotaIbsAlvo?: number; // decimal, default 0.177
  creditos?: number; // R$ base de créditos IVA
  categoriaImpostoSeletivo?:
    | 'nenhum'
    | 'bebidas_alcoolicas'
    | 'bebidas_acucaradas'
    | 'produtos_fumigenos'
    | 'veiculos'
    | 'embarcacoes_aeronaves'
    | 'minerios'
    | 'combustiveis_fosseis'
    | 'concursos_prognosticos';
  /** % do IS informada pelo usuário — a lei não fixa alíquota por categoria (LC 214/2025 arts. 393-400). */
  aliquotaISCustomizada?: number;
}

export interface InputCalculadora {
  lucroReal?: InputLucroReal;
  lucroPresumido?: InputLucroPresumido;
  simples?: InputSimples;
  reforma?: InputReforma;
}

export interface LinhaMemoria {
  ordem: number;
  grupo: string; // "IRPJ", "PIS/COFINS", etc
  descricao: string;
  base?: number;
  aliquota?: number;
  valor: number;
  observacao?: string;
}

export interface TributoDetalhe {
  nome: string;
  valor: number;
  base: number;
  aliquotaEfetiva: number; // decimal
  formula: string;
}

export interface ResultadoRegime {
  regime: RegimeTributario | 'reforma';
  nome: string;
  elegivel: boolean;
  motivoInelegibilidade?: string;
  tributos: TributoDetalhe[];
  retencoesCompensadas: number;
  totalTributos: number; // bruto
  totalAPagar: number; // total - retencoes
  receitaBase: number;
  cargaEfetiva: number; // %
  memoria: LinhaMemoria[];
  alertas: string[];
}

export interface ResultadoCalculadora {
  input: InputCalculadora;
  cenarios: ResultadoRegime[];
  melhorCenario: ResultadoRegime | null;
  economiaAnualVsPior: number;
  geradoEm: string;
}

export type { RegimeTributario, AnexoSimples };
