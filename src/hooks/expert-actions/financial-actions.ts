import { supabase } from '@/integrations/supabase/client';
import { mustSucceed, bestEffort } from '@/lib/supabase-write';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import type { ExpertAction, ActionResult, TipoCobranca, EtapaCobranca } from './types';

export async function criarAlerta(
  action: ExpertAction,
  queryClient: ReturnType<typeof useQueryClient>
): Promise<ActionResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from('alertas').insert({
    tipo: 'expert',
    titulo: action.titulo || 'Alerta do EXPERT',
    mensagem: action.mensagem || '',
    prioridade: action.prioridade || 'media',
    user_id: user?.id,
  });

  if (error) throw error;
  queryClient.invalidateQueries({ queryKey: ['alertas'] });
  queryClient.invalidateQueries({ queryKey: ['alertas-nao-lidos-count'] });
  toast.success('Alerta criado com sucesso!');
  return {
    success: true,
    message: `Alerta "${action.titulo}" criado com prioridade ${action.prioridade}`,
  };
}

export async function listarAprovacoes(): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('solicitacoes_aprovacao')
    .select(`*, contas_pagar (id, descricao, valor, fornecedor_nome, data_vencimento)`)
    .eq('status', 'pendente')
    .order('solicitado_em', { ascending: false });

  if (error) throw error;
  if (!data || data.length === 0) {
    return { success: true, message: 'Não há aprovações pendentes no momento.' };
  }

  const lista = data
    .map((s, i) => {
      const cp = s.contas_pagar;
      return `${i + 1}. **${cp?.fornecedor_nome}** - ${formatCurrency(cp?.valor || 0)} (ID: ${s.id.slice(0, 8)})`;
    })
    .join('\n');

  return { success: true, message: `**${data.length} aprovações pendentes:**\n\n${lista}`, data };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Aprova a solicitação e sua conta a pagar na mesma transação.
 *
 * O id precisa ser o UUID completo: com prefixo parcial (`ilike`) um id vazio
 * ou ambíguo casava com qualquer solicitação pendente e a IA aprovava a
 * errada. A conta a pagar da solicitação precisa ser de uma das empresas em
 * escopo (`ids` do `useEmpresaScope`) — o mesmo recorte que o usuário vê.
 */
export async function aprovarPagamento(
  id: string,
  queryClient: ReturnType<typeof useQueryClient>,
  empresaIds: readonly string[]
): Promise<ActionResult> {
  if (!UUID_RE.test(id)) {
    return { success: false, message: 'Solicitação inválida: informe o ID completo.' };
  }
  if (empresaIds.length === 0) {
    return { success: false, message: 'Selecione uma empresa para aprovar pagamentos.' };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // `solicitacoes_aprovacao` não tem `empresa_id`; o tenant da solicitação é o
  // da conta a pagar vinculada. Sem `!inner` o PostgREST só filtra o embutido:
  // a solicitação de outra empresa voltaria com `contas_pagar: null`.
  const { data: solicitacao, error: findError } = await supabase
    .from('solicitacoes_aprovacao')
    .select('*, contas_pagar!inner(*)')
    .eq('id', id)
    .eq('status', 'pendente')
    .in('contas_pagar.empresa_id', [...empresaIds])
    .maybeSingle();

  // `contas_pagar` nulo = fora do escopo (ou sem conta): nunca segue para a RPC.
  if (findError || !solicitacao || !solicitacao.contas_pagar) {
    return { success: false, message: `Solicitação ${id} não encontrada ou já processada` };
  }

  // Sem usuário não há quem aprovar: gravar `aprovado_por: undefined` deixaria a
  // aprovação sem responsável, que é o dado auditável desta operação.
  if (!user?.id) {
    return { success: false, message: 'Sessão expirada. Faça login novamente para aprovar.' };
  }

  // A função também barra este caso (`solicitacao_sem_conta_pagar`), mas aqui
  // ainda dá para explicar o problema em português em vez de devolver o código.
  if (!solicitacao.conta_pagar_id) {
    return {
      success: false,
      message: `Solicitação ${id} não está vinculada a uma conta a pagar.`,
    };
  }

  // Passo único. Antes eram dois UPDATEs em requisições separadas: o PostgREST
  // abre uma transação por requisição, então uma falha entre elas deixava a
  // conta com aprovador e a solicitação ainda pendente, ou o inverso. A função
  // faz as duas gravações na mesma transação e trava a solicitação com
  // `FOR UPDATE`, o que também serializa dois aprovadores clicando junto.
  // É SECURITY INVOKER: o RLS continua sendo quem decide o que é visível.
  const aprovacao = await mustSucceed(
    supabase.rpc('aprovar_solicitacao_pagamento', { p_solicitacao_id: solicitacao.id }),
    'aprovar a solicitação de pagamento'
  );

  queryClient.invalidateQueries({ queryKey: ['solicitacoes-aprovacao'] });
  queryClient.invalidateQueries({ queryKey: ['solicitacoes-pendentes'] });
  queryClient.invalidateQueries({ queryKey: ['aprovacoes-pendentes-count'] });
  toast.success('Pagamento aprovado com sucesso!');

  // O nome vem do retorno da função, lido dentro da transação. O `solicitacao`
  // carregado antes é um retrato anterior à aprovação.
  const fornecedor =
    (aprovacao as { fornecedor_nome?: string } | null)?.fornecedor_nome ??
    solicitacao.contas_pagar?.fornecedor_nome;

  return {
    success: true,
    message: `Pagamento para "${fornecedor}" aprovado com sucesso!`,
  };
}

export async function criarContaPagar(
  action: ExpertAction,
  queryClient: ReturnType<typeof useQueryClient>
): Promise<ActionResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: empresa, error: erroEmpresa148 } = await supabase
    .from('empresas')
    .select('id')
    .eq('ativo', true)
    .limit(1)
    .maybeSingle();
  if (erroEmpresa148) throw erroEmpresa148;

  if (!empresa) return { success: false, message: 'Nenhuma empresa ativa encontrada.' };

  const { error } = await supabase.from('contas_pagar').insert({
    fornecedor_nome: action.fornecedor_nome || 'Fornecedor EXPERT',
    descricao: action.descricao || 'Lançamento via EXPERT',
    valor: action.valor || 0,
    data_vencimento: action.data_vencimento || todayISOLocal(),
    data_emissao: todayISOLocal(),
    tipo_cobranca: (action.tipo_cobranca as TipoCobranca) || 'boleto',
    status: 'pendente',
    empresa_id: empresa.id,
    user_id: user?.id ?? null,
  });

  if (error) throw error;
  queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
  toast.success('Conta a pagar criada!');
  return {
    success: true,
    message: `✅ Conta a pagar criada: ${action.descricao} - ${formatCurrency(action.valor || 0)} para ${action.fornecedor_nome}`,
  };
}

export async function criarContaReceber(
  action: ExpertAction,
  queryClient: ReturnType<typeof useQueryClient>
): Promise<ActionResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: empresa, error: erroEmpresa } = await supabase
    .from('empresas')
    .select('id')
    .eq('ativo', true)
    .limit(1)
    .maybeSingle();
  if (erroEmpresa) throw erroEmpresa;

  if (!empresa) return { success: false, message: 'Nenhuma empresa ativa encontrada.' };

  const { error } = await supabase.from('contas_receber').insert({
    cliente_nome: action.cliente_nome || 'Cliente EXPERT',
    descricao: action.descricao || 'Lançamento via EXPERT',
    valor: action.valor || 0,
    data_vencimento: action.data_vencimento || todayISOLocal(),
    data_emissao: todayISOLocal(),
    tipo_cobranca: (action.tipo_cobranca as TipoCobranca) || 'boleto',
    status: 'pendente',
    empresa_id: empresa.id,
    user_id: user?.id ?? null,
  });

  if (error) throw error;
  queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
  toast.success('Conta a receber criada!');
  return {
    success: true,
    message: `✅ Conta a receber criada: ${action.descricao} - ${formatCurrency(action.valor || 0)} de ${action.cliente_nome}`,
  };
}

export async function agendarCobranca(contaId: string): Promise<ActionResult> {
  const { data: conta, error: findError } = await supabase
    .from('contas_receber')
    .select('*, clientes(razao_social, email, telefone)')
    .eq('id', contaId)
    .maybeSingle();

  if (findError || !conta) return { success: false, message: `Conta ${contaId} não encontrada.` };

  const etapas = ['preventiva', 'lembrete', 'cobranca', 'negociacao', 'juridico'] as const;
  const etapaAtual: EtapaCobranca = etapas.includes(conta.etapa_cobranca as EtapaCobranca)
    ? (conta.etapa_cobranca as EtapaCobranca)
    : 'preventiva';
  const indiceAtual = etapas.indexOf(etapaAtual);
  const proximaEtapa = etapas[Math.min(indiceAtual + 1, etapas.length - 1)];

  const { error } = await supabase
    .from('contas_receber')
    .update({ etapa_cobranca: proximaEtapa })
    .eq('id', contaId);
  if (error) throw error;

  // Acessório: a etapa da cobrança já avançou acima. Perder a linha de histórico
  // abre um buraco na timeline, mas abortar aqui reportaria falha de uma operação
  // que de fato aconteceu. Registra e segue.
  await bestEffort(
    supabase.from('historico_cobranca').insert({
      conta_receber_id: contaId,
      etapa: proximaEtapa,
      etapa_anterior: etapaAtual,
      etapa_nova: proximaEtapa,
    }),
    'registrar o histórico de cobrança'
  );

  toast.success(`Cobrança avançada para ${proximaEtapa}!`);
  return {
    success: true,
    message: `📞 Cobrança agendada! Cliente: ${conta.clientes?.razao_social || conta.cliente_nome}\nEtapa: ${etapaAtual} → ${proximaEtapa}\nValor: ${formatCurrency(Number(conta.valor))}`,
  };
}

export async function atualizarScoreCliente(
  clienteId: string,
  novoScore: number,
  queryClient: ReturnType<typeof useQueryClient>
): Promise<ActionResult> {
  const { data: cliente, error: findError } = await supabase
    .from('clientes')
    .select('razao_social, score')
    .eq('id', clienteId)
    .maybeSingle();

  if (findError || !cliente) {
    return { success: false, message: `Cliente ${clienteId} não encontrado no banco local.` };
  }

  const scoreAnterior = cliente.score || 0;
  const { error } = await supabase
    .from('clientes')
    .update({ score: novoScore })
    .eq('id', clienteId);
  if (error) throw error;

  queryClient.invalidateQueries({ queryKey: ['clientes'] });
  toast.success('Score do cliente atualizado!');
  return {
    success: true,
    message: `📊 Score do cliente "${cliente.razao_social}" atualizado: ${scoreAnterior} → ${novoScore}`,
  };
}

export const BOLETO_EXPERT_INDISPONIVEL =
  'A geração de boleto pelo EXPERT está indisponível até a integração com um provedor homologado ser configurada.';

/**
 * Não fabrica linha digitável nem confirma emissão financeira sem um provedor.
 * A ação é mantida para que o orquestrador responda de forma honesta enquanto a
 * integração de cobrança é implementada no backend.
 */
export async function gerarBoleto(_contaId: string): Promise<ActionResult> {
  return { success: false, message: BOLETO_EXPERT_INDISPONIVEL };
}
