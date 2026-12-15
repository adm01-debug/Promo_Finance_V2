// Mapeamento etapa do Bitrix24 -> status interno do título.
//
// Tabela `bitrix24_stage_mappings` (herdada de integração anterior): a coluna
// do status interno ainda se chama `lalamove_status` em produção. Enquanto a
// migration aditiva de renome não for aprovada, o front lê/grava esse nome —
// ele fica só em COLUNA_STATUS_INTERNO para a troca ser de uma linha.
import { STATUS_CONTAS_RECEBER, type StatusContaReceber } from '@/lib/financeiro/status-titulo';

export const COLUNA_STATUS_INTERNO = 'lalamove_status' as const;

// Sinônimos legados ('recebido' = 'pago', 'atrasado' = 'vencido') ficam fora:
// quem grava hoje usa as grafias canônicas (ver status-titulo.ts).
const LEGADOS: readonly StatusContaReceber[] = ['recebido', 'atrasado'];

export const STATUS_INTERNOS_MAPEAVEIS: readonly StatusContaReceber[] =
  STATUS_CONTAS_RECEBER.filter((s) => !LEGADOS.includes(s));

const ROTULOS: Record<string, string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  parcial: 'Pago parcialmente',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
  em_acordo: 'Em acordo',
  recebido: 'Recebido (grafia antiga)',
  atrasado: 'Atrasado (grafia antiga)',
};

export function rotuloStatusInterno(valor: string | null | undefined): string {
  if (!valor) return '—';
  return ROTULOS[valor] ?? `${valor} (fora do padrão)`;
}

export interface MapeamentoEtapa {
  id: string;
  bitrix_stage_id: string;
  bitrix_stage_name: string | null;
  lalamove_status: string;
  created_at: string;
}

export interface EntradaMapeamento {
  bitrix_stage_id: string;
  bitrix_stage_name: string;
  status: string;
}

export interface ResultadoValidacao {
  valido: boolean;
  erros: string[];
  /** Entrada já normalizada (trim; nome vazio vira null). */
  normalizado: { bitrix_stage_id: string; bitrix_stage_name: string | null; status: string };
}

export const chaveEtapa = (id: string): string => id.trim().toUpperCase();

export function validarMapeamento(
  entrada: EntradaMapeamento,
  existentes: readonly Pick<MapeamentoEtapa, 'id' | 'bitrix_stage_id'>[],
  idEditando?: string
): ResultadoValidacao {
  const stageId = entrada.bitrix_stage_id.trim();
  const nome = entrada.bitrix_stage_name.trim();
  const erros: string[] = [];

  if (!stageId) erros.push('Informe o ID da etapa no Bitrix24 (ex.: C1:WON).');
  if (!(STATUS_INTERNOS_MAPEAVEIS as readonly string[]).includes(entrada.status)) {
    erros.push('Escolha o status interno.');
  }
  if (
    stageId &&
    existentes.some(
      (e) => e.id !== idEditando && chaveEtapa(e.bitrix_stage_id) === chaveEtapa(stageId)
    )
  ) {
    erros.push('Esta etapa já está mapeada. Edite o mapeamento existente.');
  }

  return {
    valido: erros.length === 0,
    erros,
    normalizado: {
      bitrix_stage_id: stageId,
      bitrix_stage_name: nome || null,
      status: entrada.status,
    },
  };
}

/** Etapas Bitrix que levam ao status informado, na ordem de criação. */
export function etapasDoStatus(
  mapeamentos: readonly MapeamentoEtapa[],
  status: string
): MapeamentoEtapa[] {
  return mapeamentos
    .filter((m) => m.lalamove_status === status)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}
