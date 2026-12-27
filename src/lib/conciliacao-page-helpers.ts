import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { toast } from 'sonner';
import type { ExtratoOFX, TransacaoOFX } from '@/lib/ofx-parser';
import type { LancamentoSistema, MatchSugestao } from '@/lib/transaction-matcher';
import {
  TOLERANCIA_CENTAVOS,
  converterContasPagarParaLancamentos,
  converterContasReceberParaLancamentos,
} from '@/lib/transaction-matcher';
import type { ImportReport } from '@/components/conciliacao/RelatorioImportacaoDialog';
import { toLocalDate } from '@/lib/formatters';
import { paginarTudo } from '@/lib/paginar-postgrest';

export interface TransacaoImportada extends TransacaoOFX {
  conciliada: boolean;
  compensacao_valor?: number;
  compensacao_motivo?: string;
  compensacao_classificacao?: string;
  compensacao_regra?: string;
  compensacao_evidencia_url?: string;
}

interface ContaPagarRow {
  id: string;
  descricao: string;
  valor: number;
  valor_pago?: number | null;
  data_vencimento: string;
  fornecedor_nome: string;
  status: string;
  numero_documento?: string | null;
  fornecedor_razao_social?: string | null;
  fornecedor_nome_fantasia?: string | null;
  centro_custo_nome?: string | null;
}

interface ContaReceberRow {
  id: string;
  descricao: string;
  valor: number;
  valor_recebido?: number | null;
  data_vencimento: string;
  cliente_nome: string;
  status: string;
  numero_documento?: string | null;
  cliente_razao_social?: string | null;
  cliente_nome_fantasia?: string | null;
  centro_custo_nome?: string | null;
}

export interface ConfigConciliacaoConta {
  tolerancia_centavos: number;
  aceite_automatico: boolean;
}

interface ConfirmarConciliacaoVars {
  transacaoId: string;
  contaPagarId?: string;
  contaReceberId?: string;
  ajusteCentavos?: number;
  motivo?: string;
  classificacao?: string;
  regra?: string;
}

export function montarLancamentosSistema(
  contasPagar: ContaPagarRow[] | null | undefined,
  contasReceber: ContaReceberRow[] | null | undefined
): LancamentoSistema[] {
  const lancamentosPagar = converterContasPagarParaLancamentos(
    (contasPagar || []).map((cp) => ({
      id: cp.id,
      descricao: cp.descricao,
      valor: cp.valor,
      valor_pago: cp.valor_pago,
      data_vencimento: cp.data_vencimento,
      fornecedor_nome: cp.fornecedor_nome,
      status: cp.status,
      numero_documento: cp.numero_documento,
      fornecedores: cp.fornecedor_razao_social
        ? {
            razao_social: cp.fornecedor_razao_social,
            nome_fantasia: cp.fornecedor_nome_fantasia || null,
          }
        : null,
      centro_custo_nome: cp.centro_custo_nome,
    }))
  );
  const lancamentosReceber = converterContasReceberParaLancamentos(
    (contasReceber || []).map((cr) => ({
      id: cr.id,
      descricao: cr.descricao,
      valor: cr.valor,
      valor_recebido: cr.valor_recebido,
      data_vencimento: cr.data_vencimento,
      cliente_nome: cr.cliente_nome,
      status: cr.status,
      numero_documento: cr.numero_documento,
      clientes: cr.cliente_razao_social
        ? {
            razao_social: cr.cliente_razao_social,
            nome_fantasia: cr.cliente_nome_fantasia || null,
          }
        : null,
      centro_custo_nome: cr.centro_custo_nome,
    }))
  );
  return [...lancamentosPagar, ...lancamentosReceber];
}

export async function carregarTransacoesBanco(
  contaId: string,
  empresaId: string | null | undefined
): Promise<TransacaoImportada[] | null> {
  try {
    // `transacoes_bancarias` não tem empresa_id nem FK para contas_bancarias
    // (um embed `!inner` falharia no PostgREST): o recorte confere antes que a
    // conta é da empresa ativa, então conta de outra empresa não lista nada
    // (E-052). Sem empresa, `exigirEmpresa` lança e cai no catch.
    const empresa = exigirEmpresa(empresaId);
    const { data: conta, error: contaError } = await supabase
      .from('contas_bancarias')
      .select('id')
      .eq('id', contaId)
      .eq('empresa_id', empresa)
      .maybeSingle();
    if (contaError) {
      toast.error('Erro ao carregar transações');
      return null;
    }
    if (!conta) return [];
    const transacoes = await paginarTudo(
      supabase
        .from('transacoes_bancarias')
        .select('*', { count: 'exact' })
        .eq('conta_bancaria_id', contaId)
        .order('data', { ascending: false })
        .order('id')
    );

    return transacoes.map((t) => ({
      id: t.id,
      // `transacoes_bancarias.data` é DATE: o PostgREST devolve "2026-09-13",
      // e `new Date` interpreta isso como meia-noite UTC. Em Brasília (UTC-3)
      // o extrato inteiro aparecia um dia antes da data real — numa tela de
      // conciliação, onde a data é o critério de casamento, isso não é
      // cosmético. `toLocalDate` ancora a data-pura na meia-noite local.
      data: toLocalDate(t.data),
      descricao: t.descricao || '',
      valor: Number(t.valor),
      tipo: t.tipo === 'receita' ? ('credito' as const) : ('debito' as const),
      conciliada: !!t.conciliada,
      compensacao_valor: t.compensacao_valor ? Number(t.compensacao_valor) : undefined,
      compensacao_motivo: t.compensacao_motivo || undefined,
      compensacao_classificacao: t.compensacao_classificacao || undefined,
      compensacao_regra: t.compensacao_regra || undefined,
      compensacao_evidencia_url: t.compensacao_evidencia_url || undefined,
    }));
  } catch {
    toast.error('Erro ao carregar transações');
    return null;
  }
}

/**
 * Persiste o extrato importado e devolve o que o banco confirmou.
 *
 * Sem conta bancária selecionada nada é gravado (`saved: 0`), e falha na
 * gravação também devolve zero: o relatório de importação não pode afirmar
 * como salvo o que não entrou. A falha em si já é avisada ao usuário pelo
 * `onError` da mutation `salvarExtratoBanco` (`useConciliacao.ts`), e o fluxo
 * segue mostrando o relatório de matches — comportamento coberto por
 * `useConciliacaoPage.importacao.test.tsx`.
 */
export async function persistirExtratoImportado(params: {
  salvar: (vars: {
    extrato: ExtratoOFX;
    contaBancariaId: string;
  }) => Promise<{ saved: number; duplicates: number }>;
  extrato: ExtratoOFX;
  contaBancariaId: string | null;
}): Promise<{ saved: number; duplicates: number }> {
  if (!params.contaBancariaId) return { saved: 0, duplicates: 0 };
  try {
    return await params.salvar({
      extrato: params.extrato,
      contaBancariaId: params.contaBancariaId,
    });
  } catch {
    return { saved: 0, duplicates: 0 };
  }
}

/**
 * Sem empresa ou com falha na leitura, NÃO usa o default permissivo
 * (`aceite_automatico: true`): antes o `.error` era descartado e uma RLS
 * negada caía no default, conciliando automaticamente sem a configuração da
 * conta (E-055). Aqui a importação segue, mas tudo vai para revisão manual.
 */
const CONFIG_CONSERVADORA: ConfigConciliacaoConta = {
  tolerancia_centavos: TOLERANCIA_CENTAVOS,
  aceite_automatico: false,
};

export async function buscarConfigConciliacao(
  contaId: string,
  empresaId: string | null | undefined
): Promise<ConfigConciliacaoConta> {
  if (!empresaId) return CONFIG_CONSERVADORA;
  const { data: contaInfo, error } = await supabase
    .from('contas_bancarias')
    .select('configuracoes_conciliacao')
    .eq('id', contaId)
    .eq('empresa_id', empresaId)
    .single();
  if (error) {
    toast.warning('Configuração de conciliação da conta indisponível', {
      description: 'Aceite automático desligado nesta importação: revise os matches.',
    });
    return CONFIG_CONSERVADORA;
  }

  const config = (contaInfo?.configuracoes_conciliacao as {
    tolerancia_centavos?: number;
    aceite_automatico?: boolean;
  } | null) || {
    tolerancia_centavos: TOLERANCIA_CENTAVOS,
    aceite_automatico: true,
  };

  return {
    tolerancia_centavos: config.tolerancia_centavos ?? TOLERANCIA_CENTAVOS,
    aceite_automatico: config.aceite_automatico ?? true,
  };
}

export async function aplicarConciliacoesAutomaticas(params: {
  transacoes: TransacaoOFX[];
  matches: Map<string, MatchSugestao[]>;
  config: ConfigConciliacaoConta;
  novasTransacoes: TransacaoImportada[];
  confirmarConciliacao: { mutateAsync: (vars: ConfirmarConciliacaoVars) => Promise<unknown> };
  selectedBanco: string | null;
  onResolverManual: (transacaoId: string) => void;
}): Promise<{
  autoConciliadas: number;
  valorAutoConciliado: number;
  matchesAlta: ImportReport['matchesAlta'];
  idsPersistidos: string[];
}> {
  const {
    transacoes,
    matches,
    config,
    novasTransacoes,
    confirmarConciliacao,
    selectedBanco,
    onResolverManual,
  } = params;
  const matchesAlta: ImportReport['matchesAlta'] = [];
  const idsPersistidos: string[] = [];
  let autoConciliadas = 0;
  let valorAutoConciliado = 0;

  for (const transacao of transacoes) {
    const sugestoes = matches.get(transacao.id);
    if (
      sugestoes &&
      sugestoes.length > 0 &&
      sugestoes[0].confianca === 'alta' &&
      config.aceite_automatico
    ) {
      const melhorMatch = sugestoes[0];
      const valorDiff = Math.abs(transacao.valor) - melhorMatch.lancamento.valor;
      const isWithinPennyTolerance =
        Math.abs(valorDiff) <= (config.tolerancia_centavos || TOLERANCIA_CENTAVOS);

      if (isWithinPennyTolerance) {
        // Efetivar conciliação automática no banco ANTES de marcar estado
        // local: só contabiliza/marca o que realmente persistiu, para a
        // falha continuar na fila de revisão em vez de sumir silenciosa.
        try {
          await confirmarConciliacao.mutateAsync({
            transacaoId: transacao.id,
            contaPagarId:
              melhorMatch.lancamentoTipo === 'pagar' ? melhorMatch.lancamentoId : undefined,
            contaReceberId:
              melhorMatch.lancamentoTipo === 'receber' ? melhorMatch.lancamentoId : undefined,
            ajusteCentavos: valorDiff,
            motivo: 'Tolerância configurada',
            classificacao: valorDiff > 0 ? 'Juros' : 'Desconto',
            regra: `Aceite automático dentro da tolerância de R$ ${config.tolerancia_centavos}`,
          });

          matchesAlta.push({ transacao, match: melhorMatch });
          autoConciliadas++;
          valorAutoConciliado += Math.abs(transacao.valor);
          idsPersistidos.push(transacao.id);
          const idx = novasTransacoes.findIndex((t) => t.id === transacao.id);
          if (idx >= 0) {
            novasTransacoes[idx].conciliada = true;
            novasTransacoes[idx].compensacao_valor = valorDiff;
            novasTransacoes[idx].compensacao_motivo = 'Tolerância configurada';
            novasTransacoes[idx].compensacao_classificacao = valorDiff > 0 ? 'Juros' : 'Desconto';
            novasTransacoes[idx].compensacao_regra =
              `Match automático IA (Tolerância R$ ${config.tolerancia_centavos})`;
          }
        } catch (err: unknown) {
          // O proxy confirma a conciliação no banco e só depois o cliente
          // registra o evento de auditoria. Se a auditoria falhar, a mutação
          // rejeita MAS a conciliação já está gravada — marcar como não
          // persistida reverteria a tela contra o banco e a transação voltava
          // como pendente no relatório. Re-checa o estado persistido para
          // distinguir falha de persistência (proxy) de falha de auditoria.
          let persistida = false;
          try {
            const re = await supabase
              .from('transacoes_bancarias')
              .select('conciliada')
              .eq('id', transacao.id)
              .single();
            if (re.error) throw re.error;
            persistida = Boolean(re.data?.conciliada);
          } catch {
            // Consulta de re-checagem falhou: não há informação melhor.
            persistida = false;
          }

          if (!persistida) {
            console.error('Erro na conciliação automática:', err);

            // Alertar falha de conciliação automática
            toast.error(`Falha na Conciliação Automática`, {
              description: `A transação "${transacao.descricao}" não pôde ser conciliada automaticamente. Erro: ${(err instanceof Error ? err.message : '') || 'Erro no servidor'}`,
              action: {
                label: 'Resolver Manualmente',
                onClick: () => onResolverManual(transacao.id),
              },
            });

            // Registrar log de erro de conciliação no banco
            if (selectedBanco) {
              // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
              await supabase.from('webhooks_log').insert({
                event_type: 'reconciliation.failed',
                status: 'error',
                payload: {
                  transacao: {
                    id: transacao.id,
                    descricao: transacao.descricao,
                    valor: transacao.valor,
                  },
                  match: {
                    confianca: melhorMatch.confianca,
                    lancamento_id: melhorMatch.lancamentoId,
                    lancamento_tipo: melhorMatch.lancamentoTipo,
                  },
                  error: String(err instanceof Error ? err.message : err),
                },
                error_message: `Falha na conciliação automática: ${err instanceof Error ? err.message : String(err)}`,
              });
            }
            continue;
          }

          // Conciliação confirmada no banco; falhou só a auditoria posterior.
          // Conta como persistida (não volta à revisão) e registra o alerta
          // do elo de auditoria, sem fingir que a conciliação não existe.
          idsPersistidos.push(transacao.id);
          matchesAlta.push({ transacao, match: melhorMatch });
          autoConciliadas++;
          valorAutoConciliado += Math.abs(transacao.valor);
          const idx = novasTransacoes.findIndex((t) => t.id === transacao.id);
          if (idx >= 0) {
            novasTransacoes[idx].conciliada = true;
            novasTransacoes[idx].compensacao_valor = valorDiff;
            novasTransacoes[idx].compensacao_motivo = 'Tolerância configurada';
            novasTransacoes[idx].compensacao_classificacao = valorDiff > 0 ? 'Juros' : 'Desconto';
            novasTransacoes[idx].compensacao_regra =
              `Match automático IA (Tolerância R$ ${config.tolerancia_centavos})`;
          }
          console.error('Auditoria da conciliação falhou (conciliação persistida):', err);
          toast.error(`Conciliação gravada, auditoria falhou`, {
            description: `A transação "${transacao.descricao}" foi conciliada no banco, mas o evento de auditoria não pôde ser registrado.`,
          });
        }
      }
    }
  }

  return { autoConciliadas, valorAutoConciliado, matchesAlta, idsPersistidos };
}

export function filtrarTransacoes(params: {
  transacoes: TransacaoImportada[];
  search: string;
  statusTab: string;
  filters: {
    tipo: string;
    periodoInicio: string;
    periodoFim: string;
    valorMin: string;
    valorMax: string;
  };
}): TransacaoImportada[] {
  const { transacoes, search, statusTab, filters } = params;
  return transacoes.filter((t) => {
    const matchesSearch = t.descricao.toLowerCase().includes(search.toLowerCase());
    const matchesTab =
      statusTab === 'todas' ||
      (statusTab === 'pendentes' && !t.conciliada) ||
      (statusTab === 'conciliadas' && t.conciliada);
    if (filters.tipo !== 'todos' && t.tipo !== filters.tipo) return false;

    if (filters.periodoInicio) {
      if (t.data < toLocalDate(filters.periodoInicio)) return false;
    }
    if (filters.periodoFim) {
      // Mesmo fuso dos dois lados da comparação: `t.data` agora é meia-noite
      // local, e um `new Date` cru aqui deslocaria o limite superior em 3h,
      // excluindo do filtro as transações do próprio dia final.
      const end = toLocalDate(filters.periodoFim);
      end.setHours(23, 59, 59);
      if (t.data > end) return false;
    }
    if (filters.valorMin && t.valor < parseFloat(filters.valorMin)) return false;
    if (filters.valorMax && t.valor > parseFloat(filters.valorMax)) return false;
    return matchesSearch && matchesTab;
  });
}

export function montarExportData(params: {
  transacoes: TransacaoImportada[];
  totalTransacoes: number;
  conciliadas: number;
  pendentes: number;
  percentualConciliado: number;
}) {
  const { transacoes, totalTransacoes, conciliadas, pendentes, percentualConciliado } = params;
  return {
    transacoes: transacoes.map((t) => ({
      id: t.id,
      descricao: t.descricao,
      data: t.data,
      valor: t.valor,
      tipo: t.tipo,
      status: t.conciliada ? 'conciliada' : 'pendente',
      compensacao_valor: t.compensacao_valor,
      compensacao_motivo: t.compensacao_motivo,
      compensacao_classificacao: t.compensacao_classificacao,
      compensacao_regra: t.compensacao_regra,
      compensacao_evidencia_url: t.compensacao_evidencia_url,
    })),
    stats: {
      total: totalTransacoes,
      conciliadas,
      pendentes,
      percentual: percentualConciliado,
      valorConciliado: transacoes.filter((t) => t.conciliada).reduce((s, t) => s + t.valor, 0),
      valorPendente: transacoes.filter((t) => !t.conciliada).reduce((s, t) => s + t.valor, 0),
    },
  };
}
