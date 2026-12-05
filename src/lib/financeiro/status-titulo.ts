// contas_receber.status aceita hoje sinônimos: 'pago' e 'recebido' significam
// a mesma coisa (quitação), e 'vencido' e 'atrasado' também. Nenhum caminho de
// escrita atual grava 'recebido' nem 'atrasado' — quem quita grava 'pago'
// (confirmar_conciliacao_manual e fn_sync_valor_pago_movimentacao); as
// grafias antigas só sobrevivem em dado legado. contas_pagar já é estrito
// (pendente, pago, vencido, cancelado, parcial), mas o leitor não pode
// depender disso: cada tela escolhia o seu subconjunto de status e um título
// quitado com a outra grafia desaparecia do KPI.
//
// Este módulo é o inventário único, lido pelo front. Os conjuntos refletem o
// CHECK real de cada tabela (contas_receber_status_check e
// chk_contas_pagar_status); o teste ao lado compara com o CHECK e fica
// vermelho se os dois divergirem. Não mexa em CHECK aqui — a normalização do
// dado é migration.

export const STATUS_CONTAS_RECEBER = [
  'pendente',
  'recebido',
  'pago',
  'vencido',
  'cancelado',
  'parcial',
  'atrasado',
  'em_acordo',
] as const;

export const STATUS_CONTAS_PAGAR = ['pendente', 'pago', 'vencido', 'cancelado', 'parcial'] as const;

export type StatusContaReceber = (typeof STATUS_CONTAS_RECEBER)[number];
export type StatusContaPagar = (typeof STATUS_CONTAS_PAGAR)[number];
export type TabelaTitulo = 'contas_receber' | 'contas_pagar';

export interface StatusTitulo {
  status: string | null | undefined;
}

const QUITADO_RECEBER: readonly StatusContaReceber[] = ['pago', 'recebido'];
// Vencido ainda é cobrável: entra no saldo em aberto e na projeção de caixa.
const ABERTO_RECEBER: readonly StatusContaReceber[] = [
  'pendente',
  'vencido',
  'atrasado',
  'parcial',
  'em_acordo',
];
const ATRASO_RECEBER: readonly StatusContaReceber[] = ['vencido', 'atrasado'];
const ENCERRADO_RECEBER: readonly StatusContaReceber[] = ['cancelado', ...QUITADO_RECEBER];

const QUITADO_PAGAR: readonly StatusContaPagar[] = ['pago'];
const ABERTO_PAGAR: readonly StatusContaPagar[] = ['pendente', 'vencido', 'parcial'];
const ATRASO_PAGAR: readonly StatusContaPagar[] = ['vencido'];
const ENCERRADO_PAGAR: readonly StatusContaPagar[] = ['cancelado', ...QUITADO_PAGAR];

type Grupo = 'quitado' | 'aberto' | 'atraso' | 'encerrado';

const GRUPOS: Record<TabelaTitulo, Record<Grupo, readonly string[]>> = {
  contas_receber: {
    quitado: QUITADO_RECEBER,
    aberto: ABERTO_RECEBER,
    atraso: ATRASO_RECEBER,
    encerrado: ENCERRADO_RECEBER,
  },
  contas_pagar: {
    quitado: QUITADO_PAGAR,
    aberto: ABERTO_PAGAR,
    atraso: ATRASO_PAGAR,
    encerrado: ENCERRADO_PAGAR,
  },
};

/** Status que representam quitação (título pago na tabela indicada). */
export function statusQuitados(tabela: TabelaTitulo): readonly string[] {
  return GRUPOS[tabela].quitado;
}

/** Status com saldo a receber/pagar: entram em "a receber", projeção e régua. */
export function statusEmAberto(tabela: TabelaTitulo): readonly string[] {
  return GRUPOS[tabela].aberto;
}

/** Status de título em atraso (vencido, com ou sem a grafia legada). */
export function statusEmAtraso(tabela: TabelaTitulo): readonly string[] {
  return GRUPOS[tabela].atraso;
}

/** Status de título encerrado: quitado ou cancelado. */
export function statusEncerrados(tabela: TabelaTitulo): readonly string[] {
  return GRUPOS[tabela].encerrado;
}

const pertence = (c: StatusTitulo | null | undefined, grupo: readonly string[]) =>
  c?.status != null && grupo.includes(c.status);

export const estaQuitado = (
  c: StatusTitulo | null | undefined,
  tabela: TabelaTitulo = 'contas_receber'
) => pertence(c, GRUPOS[tabela].quitado);

export const estaEmAberto = (
  c: StatusTitulo | null | undefined,
  tabela: TabelaTitulo = 'contas_receber'
) => pertence(c, GRUPOS[tabela].aberto);

export const estaEmAtraso = (
  c: StatusTitulo | null | undefined,
  tabela: TabelaTitulo = 'contas_receber'
) => pertence(c, GRUPOS[tabela].atraso);

export const estaEncerrado = (
  c: StatusTitulo | null | undefined,
  tabela: TabelaTitulo = 'contas_receber'
) => pertence(c, GRUPOS[tabela].encerrado);

export const estaCancelado = (c: StatusTitulo | null | undefined) => c?.status === 'cancelado';

/** Grafia canônica que a escrita emite hoje em contas_receber. */
export const STATUS_RECEBER_QUITADO: StatusContaReceber = 'pago';
