import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { EdgeFunctionError, invokeEdge } from '@/lib/edge-function-error';

const FUNCAO = 'credito-analise';

/** Códigos da edge function traduzidos para o que o analista precisa fazer. */
const MENSAGENS: Record<string, string> = {
  empresa_sem_acesso: 'Esta análise é de outra empresa — você não tem acesso a ela.',
  'Análise já decidida': 'Esta análise já foi decidida por outro usuário. Recarregue a fila.',
  'Análise foi decidida por outro analista':
    'Esta análise já foi decidida por outro usuário. Recarregue a fila.',
  callback_falhou: 'A decisão foi salva, mas o Champions não recebeu. Tente reenviar.',
  mfa_requerido:
    'Falta concluir a verificação em duas etapas (MFA) na sua conta para analisar crédito.',
  cnpj_necessario_limite:
    'Para aprovar com limite, informe o CNPJ da análise: sem ele o sistema não sabe em qual cadastro gravar — o cadastro vinculado pode ser de outro cliente, ou não existir.',
  limite_sem_destino:
    'Este CNPJ está vinculado a um cadastro com outro documento, então o limite não tem onde ser gravado. Corrija o CNPJ, desvincule o cadastro ou aprove sem limite.',
  sinal_obrigatorio: 'Cliente novo: informe o percentual de sinal antes de aprovar.',
  modo_fiscal_obrigatorio: 'Escolha o modo fiscal do pedido antes de aprovar.',
  modo_fiscal_sem_alinhamento: 'Confirme que o modo fiscal foi combinado com o vendedor.',
  motivo_recusa_obrigatorio: 'Escolha o motivo da recusa.',
  parecer_obrigatorio: 'Explique a recusa: o texto vai para o vendedor.',
  modo_fiscal_sem_mudanca: 'O pedido já está com esse modo fiscal.',
  vendedor_nao_decide: 'Você vendeu este pedido: outra pessoa do Financeiro precisa decidir.',
  vendedor_nao_identificado:
    'O pedido chegou sem o vendedor. Confirme que não foi você que vendeu antes de decidir.',
  analise_nao_aprovada: 'O modo fiscal só muda depois de o pedido estar aprovado.',
};

function mensagemCredito(err: unknown): string {
  if (err instanceof EdgeFunctionError) {
    const codigo = err.body?.error;
    if (codigo && MENSAGENS[codigo]) return MENSAGENS[codigo];
    if (err.isAuthError || err.isForbidden) {
      return 'Você não tem permissão para analisar crédito (perfil admin ou financeiro da empresa).';
    }
    return err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

export type StatusAnaliseCredito = 'pendente' | 'em_analise' | 'aprovado' | 'reprovado';
export type FiltroAnaliseCredito = StatusAnaliseCredito | 'todos';

export type ModoFiscal = 'remessa_e_venda_apos_entrega' | 'venda_na_saida';
export type MotivoRecusa = 'credito' | 'margem' | 'outro';

export const MODO_FISCAL_LABEL: Record<ModoFiscal, string> = {
  remessa_e_venda_apos_entrega: 'Remessa + venda após a entrega',
  venda_na_saida: 'Venda na saída',
};

export const MOTIVO_RECUSA_LABEL: Record<MotivoRecusa, string> = {
  credito: 'Crédito do cliente',
  margem: 'Margem abaixo do mínimo',
  outro: 'Outro motivo',
};

export interface HistoricoAnalise {
  id: string;
  acao: 'aprovado' | 'reprovado' | 'reaberto' | 'modo_fiscal_alterado';
  modo_fiscal_anterior: ModoFiscal | null;
  modo_fiscal: ModoFiscal | null;
  motivo: string | null;
  criado_em: string;
}

export interface AlertaCredito {
  codigo: string;
  nivel: 'critico' | 'atencao' | 'info';
  mensagem: string;
}

export interface DadosCnpjaAnalise {
  razaoSocial?: string;
  situacaoCadastral?: string | null;
  dataAbertura?: string | null;
  capitalSocial?: number | null;
  porte?: string | null;
  regimeAtual?: string;
  endereco?: { cidade?: string; uf?: string } | null;
}

export interface AnaliseCredito {
  id: string;
  origem: string;
  referencia_externa: string;
  pedido_numero: string | null;
  valor_pedido: number | null;
  cliente_id: string | null;
  empresa_id: string | null;
  cliente_nome: string | null;
  cliente_empresa: string | null;
  cliente_email: string | null;
  cliente_telefone: string | null;
  cnpj: string | null;
  vendedor_email: string | null;
  status: StatusAnaliseCredito;
  dados_cnpja: DadosCnpjaAnalise | null;
  dados_escavador: { resumo?: string; registrado_em?: string } | null;
  dados_consulta_financeira: { resumo?: string; registrado_em?: string } | null;
  alertas: AlertaCredito[];
  limite_aprovado: number | null;
  parcelas_max: number | null;
  parecer: string | null;
  decidido_em: string | null;
  callback_status: 'pendente' | 'enviado' | 'falhou' | 'nao_aplicavel';
  callback_erro: string | null;
  solicitado_em: string | null;
  created_at: string;
  cliente_novo: boolean;
  sinal_percentual: number | null;
  modo_fiscal: ModoFiscal | null;
  modo_fiscal_sugerido: ModoFiscal | null;
  modo_fiscal_callback_status: 'pendente' | 'enviado' | 'falhou' | 'nao_aplicavel';
  margem_multiplo_custo: number | null;
  margem_abaixo_de_2x: boolean | null;
  aprovacao_comercial: {
    motivo: string;
    aprovado_por?: string | null;
    aprovado_em?: string | null;
  } | null;
  motivo_recusa: MotivoRecusa | null;
  historico?: HistoricoAnalise[];
}

interface RespostaListar {
  analises?: AnaliseCredito[];
  total?: number;
  /** Relógio do servidor no momento da listagem. */
  agora?: string;
  error?: string;
}

interface RespostaMutacao {
  analise?: AnaliseCredito;
  callback?: { ok: boolean; erro?: string };
  /** Só vem em `decidir`: `false` = aprovado sem conseguir gravar o limite. */
  limite_aplicado?: boolean;
  error?: string;
}

function chamar<T>(body: Record<string, unknown>): Promise<T> {
  return invokeEdge<T>(FUNCAO, body);
}

export interface DecisaoCreditoInput {
  analiseId: string;
  decisao: 'aprovado' | 'reprovado';
  limiteAprovado?: number | null;
  parcelasMax?: number | null;
  parecer?: string | null;
  sinalPercentual?: number | null;
  modoFiscal?: ModoFiscal | null;
  modoFiscalAlinhado?: boolean;
  motivoRecusa?: MotivoRecusa | null;
  /** Pedido sem vendedor informado: a pessoa declara que não vendeu. */
  declaroNaoSerVendedor?: boolean;
}

export interface AlterarModoFiscalInput {
  analiseId: string;
  modoFiscal: ModoFiscal;
  motivo: string;
  /** Pedido sem vendedor informado: a pessoa declara que não vendeu. */
  declaroNaoSerVendedor?: boolean;
}

/** Campo `undefined` = não tocado (omitido da requisição); `null` = apagado de propósito. */
export interface DadosCreditoInput {
  analiseId: string;
  cnpj?: string | null;
  escavador?: string | null;
  consultaFinanceira?: string | null;
  /** Solta o cadastro vinculado (ação explícita do analista, sem tocar no CNPJ). */
  desvincularCliente?: boolean;
}

export function useAnalisesCredito(filtro: FiltroAnaliseCredito = 'pendente') {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const chave = ['analises-credito', filtro];

  const query = useQuery({
    queryKey: chave,
    queryFn: async () => {
      const resposta = await chamar<RespostaListar>({
        action: 'listar',
        status: filtro,
        limite: 200,
      });
      const analises = resposta.analises ?? [];
      return { analises, total: resposta.total ?? analises.length, agora: resposta.agora };
    },
    enabled: !!user,
    staleTime: 60 * 1000,
    // A fila recebe pedidos do Champions sem ação do analista: repuxa sozinha.
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['analises-credito'] });

  const decidir = useMutation({
    mutationFn: (input: DecisaoCreditoInput) =>
      chamar<RespostaMutacao>({
        action: 'decidir',
        analise_id: input.analiseId,
        decisao: input.decisao,
        limite_aprovado: input.limiteAprovado ?? null,
        parcelas_max: input.parcelasMax ?? null,
        parecer: input.parecer ?? null,
        ...(input.decisao === 'aprovado'
          ? {
              sinal_percentual: input.sinalPercentual ?? null,
              modo_fiscal: input.modoFiscal ?? null,
              modo_fiscal_alinhado: input.modoFiscalAlinhado === true,
            }
          : { motivo_recusa: input.motivoRecusa ?? null }),
        ...(input.declaroNaoSerVendedor ? { declaro_nao_ser_vendedor: true } : {}),
      }),
    onSuccess: (resposta, input) => {
      invalidar();
      const rotulo = input.decisao === 'aprovado' ? 'aprovado' : 'reprovado';
      // Aprovado com limite que nenhum cadastro pôde receber: a decisão vale,
      // mas o cliente não tem crédito — o analista precisa saber na hora.
      const limiteNaoGravado =
        input.decisao === 'aprovado' &&
        input.limiteAprovado != null &&
        resposta.limite_aplicado === false;
      if (limiteNaoGravado) {
        toast.warning(
          `Crédito ${rotulo}${resposta.callback?.ok ? ' e Champions avisado' : ', mas o Champions não recebeu'}: o limite não foi gravado porque não há cadastro de cliente para este CNPJ. Cadastre o cliente e reenvie o aviso.`
        );
      } else if (resposta.callback?.ok) {
        toast.success(`Crédito ${rotulo} e Champions avisado`);
      } else {
        toast.warning(
          `Crédito ${rotulo}, mas o Champions não recebeu: ${resposta.callback?.erro ?? 'erro'}`
        );
      }
    },
    onError: (err: Error) => toast.error(`Erro ao registrar decisão: ${mensagemCredito(err)}`),
  });

  const atualizarDados = useMutation({
    mutationFn: (input: DadosCreditoInput) =>
      chamar<RespostaMutacao>({
        action: 'atualizar_dados',
        analise_id: input.analiseId,
        cnpj: input.cnpj,
        escavador: input.escavador,
        consulta_financeira: input.consultaFinanceira,
        ...(input.desvincularCliente ? { desvincular_cliente: true } : {}),
      }),
    onSuccess: () => {
      invalidar();
      toast.success('Dados da análise atualizados');
    },
    onError: (err: Error) => toast.error(`Erro ao atualizar dados: ${mensagemCredito(err)}`),
  });

  const alterarModoFiscal = useMutation({
    mutationFn: (input: AlterarModoFiscalInput) =>
      chamar<RespostaMutacao>({
        action: 'alterar_modo_fiscal',
        analise_id: input.analiseId,
        modo_fiscal: input.modoFiscal,
        motivo: input.motivo,
        ...(input.declaroNaoSerVendedor ? { declaro_nao_ser_vendedor: true } : {}),
      }),
    onSuccess: (resposta) => {
      invalidar();
      if (resposta.callback?.ok) toast.success('Modo fiscal alterado e Champions avisado');
      else toast.warning('Modo fiscal alterado, mas o Champions não recebeu. Use “Reenviar”.');
    },
    onError: (err: Error) => toast.error(`Erro ao mudar o modo fiscal: ${mensagemCredito(err)}`),
  });

  const reenviarCallback = useMutation({
    mutationFn: (analiseId: string) =>
      chamar<RespostaMutacao>({ action: 'reenviar_callback', analise_id: analiseId }),
    onSuccess: (resposta) => {
      invalidar();
      if (resposta.callback?.ok) toast.success('Champions avisado da decisão');
      else toast.warning(`Champions ainda não recebeu: ${resposta.callback?.erro ?? 'erro'}`);
    },
    onError: (err: Error) => toast.error(`Erro ao reenviar: ${mensagemCredito(err)}`),
  });

  return {
    analises: query.data?.analises ?? [],
    total: query.data?.total ?? 0,
    // A espera do reenvio é contada no relógio do servidor: um navegador atrasado
    // não pode esconder o botão depois que o servidor já aceita o reenvio.
    desvioRelogioMs: query.data?.agora ? Date.parse(query.data.agora) - query.dataUpdatedAt : 0,
    isLoading: query.isLoading,
    isError: query.isError,
    erroCarga: query.error ? mensagemCredito(query.error) : null,
    refetch: query.refetch,
    decidir: decidir.mutate,
    isDecidindo: decidir.isPending,
    atualizarDados: atualizarDados.mutate,
    isAtualizando: atualizarDados.isPending,
    alterarModoFiscal: alterarModoFiscal.mutate,
    isAlterandoModoFiscal: alterarModoFiscal.isPending,
    reenviarCallback: reenviarCallback.mutate,
    isReenviando: reenviarCallback.isPending,
  };
}
