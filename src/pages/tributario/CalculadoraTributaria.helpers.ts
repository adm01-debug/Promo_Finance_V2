// Tipos, constantes e builder de input da página CalculadoraTributaria — extraídos para zerar max-lines.
import { z } from 'zod';
import type { InputCalculadora, AtividadePresumido } from '@/lib/tributario/calculadora';
import {
  creditosPisCofinsSchema,
  estadualMunicipalSchema,
  folhaSchema,
  lalurSchema,
  receitasSchema,
  retencoesSchema,
} from '@/components/tributario/calculadora/schemas';

export type CampoInput = {
  receitaBrutaAnual: number;
  percentualServicos: number;
  lucroContabil: number;
  folhaAnual: number;
  aliquotaRat: number;
  aliquotaTerceiros: number;
  aliquotaIcms: number;
  aliquotaIss: number;
  creditoIcmsCompras: number;
  csllFinanceira: boolean;
  prejuizoAcumulado: number;
  adicoesLalur: number;
  exclusoesLalur: number;
  creditoPisCofinsInsumos: number;
  creditoPisCofinsEnergia: number;
  creditoPisCofinsAlugueis: number;
  creditoPisCofinsFretes: number;
  irrfSofrido: number;
  csrfSofrido: number;
  atividadePresumido: AtividadePresumido;
  /** CNAE preponderante — quando informado, deriva a atividade automaticamente. */
  cnaePreponderante: string;

  anexoSimples: 'I' | 'II' | 'III' | 'IV' | 'V';
  rbt12: number;
  folha12m: number;
  anoReforma: number;
  categoriaSeletivo:
    | 'nenhum'
    | 'bebidas_alcoolicas'
    | 'bebidas_acucaradas'
    | 'produtos_fumigenos'
    | 'veiculos'
    | 'embarcacoes_aeronaves'
    | 'minerios'
    | 'combustiveis_fosseis'
    | 'concursos_prognosticos';
  reducaoReforma: number;
  /** LC 214/2025 ainda não fixou alíquota por categoria — usuário informa a sua. */
  aliquotaISCustomizada: number;
};

export const ROTULO_ATIVIDADE: Record<AtividadePresumido, string> = {
  comercio: 'Comércio (8% IRPJ / 12% CSLL)',
  industria: 'Indústria (8% / 12%)',
  servicos_geral: 'Serviços em geral (32%)',
  servicos_profissionais: 'Serviços profissionais (32%)',
  transporte_cargas: 'Transporte de cargas (8% / 12%)',
  transporte_passageiros: 'Transporte de passageiros (16% / 12%)',
  servicos_hospitalares: 'Serviços hospitalares (8% / 12%)',
};

export const DEFAULT_INPUT: CampoInput = {
  receitaBrutaAnual: 3_000_000,
  percentualServicos: 30,
  lucroContabil: 500_000,
  folhaAnual: 400_000,
  aliquotaRat: 0.02,
  aliquotaTerceiros: 0.058,
  aliquotaIcms: 0.18,
  aliquotaIss: 0.05,
  creditoIcmsCompras: 0,
  csllFinanceira: false,
  prejuizoAcumulado: 0,
  adicoesLalur: 0,
  exclusoesLalur: 0,
  creditoPisCofinsInsumos: 800_000,
  creditoPisCofinsEnergia: 0,
  creditoPisCofinsAlugueis: 0,
  creditoPisCofinsFretes: 0,
  irrfSofrido: 0,
  csrfSofrido: 0,
  atividadePresumido: 'comercio',
  cnaePreponderante: '',

  anexoSimples: 'I',
  rbt12: 3_000_000,
  folha12m: 400_000,
  anoReforma: 2026,
  categoriaSeletivo: 'nenhum',
  reducaoReforma: 0,
  aliquotaISCustomizada: 0,
};

export function buildInput(
  f: CampoInput,
  atividadeDerivada?: AtividadePresumido
): InputCalculadora {
  const receitas = {
    receitaBrutaAnual: f.receitaBrutaAnual,
    percentualServicos: f.percentualServicos,
  };
  const folha = {
    folhaAnual: f.folhaAnual,
    aliquotaRat: f.aliquotaRat,
    aliquotaTerceiros: f.aliquotaTerceiros,
  };
  const estadualMunicipal = {
    aliquotaIcms: f.aliquotaIcms,
    aliquotaIss: f.aliquotaIss,
    creditoIcmsCompras: f.creditoIcmsCompras,
  };
  const retencoes = { irrfSofrido: f.irrfSofrido, csrfSofrido: f.csrfSofrido };
  return {
    lucroReal: {
      receitas,
      folha,
      estadualMunicipal,
      retencoes,
      lucroContabil: f.lucroContabil,
      lalur: { adicoesOutras: f.adicoesLalur, exclusoesOutras: f.exclusoesLalur },
      prejuizoAcumulado: f.prejuizoAcumulado,
      csllAliquotaFinanceira: f.csllFinanceira,
      creditosPisCofins: {
        insumos: f.creditoPisCofinsInsumos,
        energiaEletrica: f.creditoPisCofinsEnergia,
        alugueisPj: f.creditoPisCofinsAlugueis,
        fretesVenda: f.creditoPisCofinsFretes,
      },
      modo: 'anual_estimativa',
    },
    lucroPresumido: {
      receitas,
      folha,
      estadualMunicipal,
      retencoes,
      atividade: atividadeDerivada ?? f.atividadePresumido,
    },
    simples: {
      receitas,
      anexo: f.anexoSimples,
      rbt12: f.rbt12,
      folha12m: f.folha12m,
      folha,
      estadualMunicipal,
    },
    reforma: {
      receitas,
      anoReferencia: f.anoReforma,
      aliquotaIcms: f.aliquotaIcms,
      aliquotaIss: f.aliquotaIss,
      regimeEspecialReducao: f.reducaoReforma,
      categoriaImpostoSeletivo: f.categoriaSeletivo,
      aliquotaISCustomizada: f.categoriaSeletivo !== 'nenhum' ? f.aliquotaISCustomizada : undefined,
    },
  };
}

const naoNegativo = z.number().min(0);

const camposSchema = z.object({
  receitaBrutaAnual: receitasSchema.shape.receitaBrutaAnual,
  percentualServicos: receitasSchema.shape.percentualServicos,
  folhaAnual: folhaSchema.shape.folhaAnual,
  aliquotaRat: folhaSchema.shape.aliquotaRat,
  aliquotaTerceiros: folhaSchema.shape.aliquotaTerceiros,
  aliquotaIcms: estadualMunicipalSchema.shape.aliquotaIcms,
  aliquotaIss: estadualMunicipalSchema.shape.aliquotaIss,
  creditoIcmsCompras: estadualMunicipalSchema.shape.creditoIcmsCompras,
  prejuizoAcumulado: naoNegativo,
  adicoesLalur: lalurSchema.shape.adicoesOutras,
  exclusoesLalur: lalurSchema.shape.exclusoesOutras,
  creditoPisCofinsInsumos: creditosPisCofinsSchema.shape.insumos,
  creditoPisCofinsEnergia: creditosPisCofinsSchema.shape.energiaEletrica,
  creditoPisCofinsAlugueis: creditosPisCofinsSchema.shape.alugueisPj,
  creditoPisCofinsFretes: creditosPisCofinsSchema.shape.fretesVenda,
  irrfSofrido: retencoesSchema.shape.irrfSofrido,
  csrfSofrido: retencoesSchema.shape.csrfSofrido,
  rbt12: naoNegativo,
  folha12m: naoNegativo,
  reducaoReforma: z.number().min(0).max(1),
  aliquotaISCustomizada: z.number().min(0).max(100),
});

const FAIXA_ACEITA: Partial<Record<keyof CampoInput, string>> = {
  percentualServicos: '% Serviços: de 0 a 100',
  aliquotaRat: 'RAT: decimal de 0 a 0,03 (0,02 = 2%)',
  aliquotaTerceiros: 'Terceiros: decimal de 0 a 0,1 (0,058 = 5,8%)',
  aliquotaIcms: 'Alíq. ICMS: decimal de 0 a 0,4 (0,18 = 18%)',
  aliquotaIss: 'Alíq. ISS: decimal de 0 a 0,05 (0,05 = 5%)',
  reducaoReforma: 'Redução regime especial: decimal de 0 a 1 (0,6 = 60%)',
  aliquotaISCustomizada: 'Alíquota IS: de 0 a 100%',
};

/** Mensagens dos campos fora da faixa aceita (lista vazia = pode salvar). */
export function validarCampos(f: CampoInput): string[] {
  const r = camposSchema.safeParse(f);
  if (r.success) return [];
  const campos = r.error.issues.map((i) => i.path[0] as keyof CampoInput);
  return [
    ...new Set(campos.map((c) => FAIXA_ACEITA[c] ?? 'Valores em R$ não podem ser negativos')),
  ];
}
