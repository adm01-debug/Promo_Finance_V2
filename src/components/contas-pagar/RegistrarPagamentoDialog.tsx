import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Loader2, DollarSign, Calendar, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { useContasBancarias } from '@/hooks/useFinancialData';
import { useConfiguracaoAprovacao, useCriarSolicitacaoAprovacao } from '@/hooks/useAprovacoes';
import { toast } from '@/hooks/use-toast';
import { toastPaymentSuccess } from '@/lib/toast-confetti';
import { sounds } from '@/lib/sound-feedback';
import { haptic } from '@/lib/haptic-feedback';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';
import { logger } from '@/lib/logger';
import { QuemAssina } from '@/components/aprovacoes/QuemAssina';
import { useSituacaoAprovacaoConta } from '@/hooks/useSituacaoAprovacaoConta';
import { exigeAprovacao } from '@/lib/alcadaPagamento';
import { updateComLockOtimista } from '@/lib/optimistic-lock';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { EscolherFornecedorDialog, type FornecedorEscolhido } from './EscolherFornecedorDialog';
import { useParcelaEmEspera } from '@/hooks/useParcelaEmEspera';
import { AvisoFornecedorCadastro } from './registrar-pagamento/AvisoFornecedorCadastro';
import { AvisoParcelaEmEspera } from './registrar-pagamento/AvisoParcelaEmEspera';
import { PagamentoApprovalAlert } from './registrar-pagamento/PagamentoApprovalAlert';
import { PagamentoSummary } from './registrar-pagamento/PagamentoSummary';
import type {
  RegistrarPagamentoDialogProps,
  PagamentoFormData,
} from './RegistrarPagamentoDialog.types';
import {
  MSG_ALCADA_NAO_LIDA,
  MSG_EXIGE_CADASTRO,
  MSG_FALTA_COMPROVANTE,
  MSG_REQUER_APROVACAO,
  pagamentoSchema,
  dataAnterior,
  tiposPagamento,
} from './RegistrarPagamentoDialog.helpers';

export function RegistrarPagamentoDialog({
  conta,
  open,
  onOpenChange,
  empresaId,
}: RegistrarPagamentoDialogProps) {
  const queryClient = useQueryClient();
  const [tipoPagamento, setTipoPagamento] = useState<'total' | 'parcial'>('total');
  const { data: contasBancarias = [] } = useContasBancarias();
  // A empresa da ALCADA e a do titulo, nao a do filtro global. O listener de
  // `storage` em useGlobalFinancialFilter troca a empresa atual quando o usuario
  // muda de empresa em outra aba, enquanto este dialogo segue aberto no titulo
  // da anterior: a alcada consultada passava a ser de outra empresa (achado P2
  // do Codex na PR #400). `empresaId` fica como fallback para registro legado
  // sem empresa_id.
  const empresaDaAlcada = conta?.empresa_id ?? empresaId;
  const alcada = useConfiguracaoAprovacao(empresaDaAlcada);
  const configAprovacao = alcada.data;
  const criarSolicitacaoMutation = useCriarSolicitacaoAprovacao();

  const saldoRestante = conta ? conta.valor - (conta.valor_pago || 0) : 0;
  const percentualPago = conta ? ((conta.valor_pago || 0) / conta.valor) * 100 : 0;

  const form = useForm<PagamentoFormData>({
    resolver: zodResolver(pagamentoSchema),
    defaultValues: {
      valor_pago: saldoRestante,
      data_pagamento: todayISOLocal(),
      observacoes: '',
    },
  });

  // O banco diz se a conta precisa de aprovação (a soma do dia conta mesmo sem cadastro) e
  // se quem recebe tem fornecedor cadastrado.
  const situacao = useSituacaoAprovacaoConta(conta?.id, form.watch('data_pagamento'), open);
  const situacaoNaoResolvida = situacao.isPending || situacao.isError;
  const requerAprovacao =
    !!conta && (exigeAprovacao(conta, configAprovacao) || situacao.data?.exige === true);
  const espera = useParcelaEmEspera(conta?.id, open);
  const [escolhendoFornecedor, setEscolhendoFornecedor] = useState(false);

  // Check if there's a pending approval request
  const {
    data: solicitacaoPendente,
    isPending: carregandoSolicitacao,
    isError: erroSolicitacao,
    refetch: recarregarSolicitacao,
  } = useQuery({
    queryKey: ['solicitacao-pendente', conta?.id],
    queryFn: async () => {
      if (!conta) return null;
      const { data, error } = await supabase
        .from('solicitacoes_aprovacao')
        .select('*')
        .eq('conta_pagar_id', conta.id)
        .order('solicitado_em', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!conta && requerAprovacao,
  });

  // A solicitação MAIS RECENTE decide: se houver uma, ela prevalece sobre
  // os campos da conta (uma rejeição nova revoga uma aprovação antiga);
  // sem solicitação, vale o estado legado gravado na própria conta.
  // Enquanto a consulta não resolve (carregando ou erro), trata como
  // bloqueado — liberar antes traria de volta o legado e permitiria pagar
  // sob uma rejeição/pendência que ainda não apareceu.
  const consultaSolicitacaoNaoResolvida =
    requerAprovacao && (carregandoSolicitacao || erroSolicitacao);
  const pedidoAprovado = useMemo(() => {
    if (consultaSolicitacaoNaoResolvida) return false;
    if (solicitacaoPendente != null) return solicitacaoPendente.status === 'aprovado';
    return conta?.aprovado_por != null && conta?.aprovado_em != null;
  }, [conta, solicitacaoPendente, consultaSolicitacaoNaoResolvida]);

  // Alçada ainda não lida (carregando ou erro): `configAprovacao` é undefined,
  // `requerAprovacao` sai false e o botão liberava título ACIMA da faixa sem
  // aprovação nessa janela. Bloqueia até a alçada responder — é o mesmo
  // tratamento que `useContasPagarLogic.handleBulkMarkAsPaid` (:372) já dá à
  // baixa em massa, e que o comentário de lá diz existir aqui.
  const alcadaNaoResolvida = alcada.isPending || alcada.isError;
  const temSolicitacaoPendente = solicitacaoPendente?.status === 'pendente';
  const solicitacaoRejeitada = solicitacaoPendente?.status === 'rejeitado';

  // Aprovada, mas ainda vale? Outra conta para a mesma pessoa pode ter levado a soma do dia
  // para a faixa de cima. Quem responde é o banco; enquanto não responde, não paga.
  const esperandoPrazo =
    pedidoAprovado && !!situacao.data?.libera_em && new Date(situacao.data.libera_em) > new Date();
  const aprovacaoVencida =
    requerAprovacao && pedidoAprovado && situacao.data?.liberada === false && !esperandoPrazo;
  const estaAprovado =
    pedidoAprovado && !aprovacaoVencida && !esperandoPrazo && !situacaoNaoResolvida;
  const semCadastroBloqueia = situacao.data?.cadastro === 'bloquear';
  const aprovacaoBloqueada =
    alcadaNaoResolvida || situacaoNaoResolvida || (requerAprovacao && !estaAprovado);

  // RB-011: pagamento manual só fecha com comprovante. O banco recusa sem ele;
  // aqui o arquivo sobe antes (edge upload-anexo, que confere os magic bytes).
  const [comprovante, setComprovante] = useState<File | null>(null);

  useEffect(() => {
    if (conta && open) {
      setComprovante(null);
      const saldo = conta.valor - (conta.valor_pago || 0);
      form.reset({
        valor_pago: tipoPagamento === 'total' ? saldo : 0,
        data_pagamento: todayISOLocal(),
        observacoes: '',
      });
    }
  }, [conta, open, tipoPagamento, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: PagamentoFormData) => {
      if (!conta) throw new Error('Conta não encontrada');

      // Validate approval requirement
      if (aprovacaoBloqueada) {
        throw new Error(alcadaNaoResolvida ? MSG_ALCADA_NAO_LIDA : MSG_REQUER_APROVACAO);
      }

      if (!comprovante) throw new Error(MSG_FALTA_COMPROVANTE);
      const envio = new FormData();
      envio.append('arquivo', comprovante);
      envio.append('entidade_tipo', 'contas_pagar');
      envio.append('entidade_id', conta.id);
      envio.append('finalidade', 'comprovante_pagamento');
      const { error: erroComprovante } = await supabase.functions.invoke('upload-anexo', {
        body: envio,
      });
      if (erroComprovante) throw erroComprovante;

      // O pagamento entra pelo caixa como movimentação vinculada: o banco deriva
      // valor_pago, data e status (mesma fonte da conciliação manual). Gravar
      // valor_pago direto no título era apagado pelo gatilho na primeira
      // movimentação. Etapa 121.
      const { error } = await supabaseDyn.rpc('registrar_pagamento_titulo', {
        p_conta_pagar_id: conta.id,
        p_valor: data.valor_pago,
        p_data: data.data_pagamento,
        p_conta_bancaria_id: data.conta_bancaria_id || undefined,
        p_observacoes: data.observacoes || undefined,
        // Sem a versao vista, o Postgres escolhia a sobrecarga sem lock: duas
        // pessoas baixando o mesmo titulo ao mesmo tempo gravavam as duas baixas.
        p_expected_updated_at: conta.updated_at ?? undefined,
      });

      if (error) {
        throw new Error(
          error.message === 'conflito_versao'
            ? 'O título mudou enquanto este diálogo estava aberto. Feche, recarregue a lista e registre o pagamento de novo.'
            : error.message
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] });
      sounds.success();
      haptic('success');
      // Use confetti toast for successful payment
      // "Ver conta" leva direto à linha recém-paga na lista (N-077).
      toastPaymentSuccess(
        formatCurrency(form.getValues('valor_pago')),
        conta ? { label: 'Ver conta', to: `/contas-pagar?highlight=${conta.id}` } : undefined
      );
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      sounds.error();
      haptic('error');
      logger.error('Error registering payment:', error);
      // A recusa pode ser a soma do dia que mudou agora: relê para oferecer o novo pedido.
      queryClient.invalidateQueries({ queryKey: ['situacao-aprovacao-conta', conta?.id] });
      toast({
        title: 'Erro ao registrar pagamento',
        description:
          error instanceof Error
            ? error.message
            : 'Não foi possível registrar o pagamento. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const handleSolicitarAprovacao = () => {
    if (!conta) return;
    criarSolicitacaoMutation.mutate(
      { contaPagarId: conta.id, observacoes: form.getValues('observacoes') },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['solicitacao-pendente', conta.id] });
        },
      }
    );
  };

  // Trocar quem recebe derruba a aprovação: o diálogo fecha e a conta volta para a lista,
  // já com o fornecedor certo, para pedir a aprovação.
  const usarFornecedor = useMutation({
    mutationFn: async (fornecedor: FornecedorEscolhido) => {
      if (!conta) throw new Error('Conta não encontrada');
      await updateComLockOtimista('contas_pagar', conta.id, conta.updated_at ?? null, {
        fornecedor_id: fornecedor.id,
        fornecedor_nome: fornecedor.nome,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      queryClient.invalidateQueries({ queryKey: ['situacao-aprovacao-conta', conta?.id] });
      toast({
        title: 'Fornecedor escolhido',
        description: 'Agora peça a aprovação do pagamento.',
      });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: 'Não foi possível trocar o fornecedor',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: PagamentoFormData) => {
    if (aprovacaoBloqueada) {
      toast({
        title: alcadaNaoResolvida ? 'Alçada não verificada' : 'Aprovação necessária',
        description: alcadaNaoResolvida ? MSG_ALCADA_NAO_LIDA : MSG_REQUER_APROVACAO,
        variant: 'destructive',
      });
      return;
    }

    if (semCadastroBloqueia) {
      toast({
        title: 'Fornecedor sem cadastro',
        description: MSG_EXIGE_CADASTRO,
        variant: 'destructive',
      });
      return;
    }

    if (!comprovante) {
      toast({
        title: 'Comprovante obrigatório',
        description: MSG_FALTA_COMPROVANTE,
        variant: 'destructive',
      });
      return;
    }

    if (data.valor_pago > saldoRestante) {
      toast({
        title: 'Valor inválido',
        description: `O valor não pode ser maior que o saldo restante (${formatCurrency(saldoRestante)})`,
        variant: 'destructive',
      });
      return;
    }
    updateMutation.mutate(data);
  };

  if (!conta) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-display">
            <div className="h-10 w-10 rounded-xl bg-success/10 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-success" />
            </div>
            Registrar Pagamento
          </DialogTitle>
          <DialogDescription className="text-left" asChild>
            <div>
              <PagamentoSummary
                fornecedorNome={conta.fornecedor_nome}
                descricao={conta.descricao}
                valor={conta.valor}
                valorPago={conta.valor_pago || 0}
                saldoRestante={saldoRestante}
                percentualPago={percentualPago}
              />
            </div>
          </DialogDescription>
        </DialogHeader>

        {requerAprovacao && !situacaoNaoResolvida && (
          <div className="space-y-3">
            <PagamentoApprovalAlert
              estaAprovado={estaAprovado}
              esperandoPrazo={esperandoPrazo}
              aprovacaoVencida={aprovacaoVencida}
              temSolicitacaoPendente={temSolicitacaoPendente}
              solicitacaoRejeitada={solicitacaoRejeitada}
              motivoRejeicao={solicitacaoPendente?.motivo_rejeicao}
              valorMinimoAprovacao={configAprovacao?.valor_minimo_aprovacao}
              aFornecedor={!!conta.fornecedor_id}
              cadastro={situacao.data?.cadastro}
              somaDoDia={situacao.data?.valor_na_alcada}
              limiteAnalista={situacao.data?.limite_analista}
            />
            <QuemAssina
              contaId={conta.id}
              pendente={temSolicitacaoPendente}
              dia={form.watch('data_pagamento')}
            />
          </div>
        )}
        <AvisoParcelaEmEspera motivo={espera.data} />
        <AvisoFornecedorCadastro
          cadastro={situacao.data?.cadastro}
          onEscolher={() => setEscolhendoFornecedor(true)}
        />
        <EscolherFornecedorDialog
          open={escolhendoFornecedor}
          onOpenChange={setEscolhendoFornecedor}
          empresaId={conta.empresa_id ?? empresaId}
          nomeSugerido={conta.fornecedor_nome}
          documentoSugerido={conta.fornecedor_documento}
          onEscolher={(fornecedor) => usarFornecedor.mutate(fornecedor)}
        />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {/* Tipo de Pagamento */}
            <div className="flex gap-3">
              {tiposPagamento.map((tipo) => {
                const Icon = tipo.icon;
                const isSelected = tipoPagamento === tipo.value;
                return (
                  <Button
                    key={tipo.value}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    className={cn(
                      'flex-1 gap-2 transition-all',
                      isSelected && 'shadow-lg shadow-primary/25'
                    )}
                    onClick={() => {
                      setTipoPagamento(tipo.value as 'total' | 'parcial');
                      if (tipo.value === 'total') {
                        form.setValue('valor_pago', saldoRestante);
                      } else {
                        form.setValue('valor_pago', 0);
                      }
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    {tipo.label}
                  </Button>
                );
              })}
            </div>

            {/* Valor */}
            <FormField
              control={form.control}
              name="valor_pago"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Valor do Pagamento *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                        R$
                      </span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={saldoRestante}
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        disabled={tipoPagamento === 'total'}
                        className="pl-10"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Data do Pagamento */}
            <FormField
              control={form.control}
              name="data_pagamento"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data do Pagamento *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input type="date" {...field} className="pl-10" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Conta Bancária */}
            <FormField
              control={form.control}
              name="conta_bancaria_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Conta Bancária</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione (opcional)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {contasBancarias.map((cb) => (
                        <SelectItem key={cb.id} value={cb.id}>
                          {cb.banco} - Ag: {cb.agencia} / CC: {cb.conta}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Observações */}
            <FormField
              control={form.control}
              name="observacoes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {dataAnterior(form.watch('data_pagamento'))
                      ? 'Motivo da data anterior *'
                      : 'Observações'}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder={
                        dataAnterior(form.watch('data_pagamento'))
                          ? 'Por que este pagamento não foi registrado no dia?'
                          : 'Observações do pagamento (opcional)'
                      }
                      className="min-h-[60px]"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Comprovante (RB-011): sem ele o pagamento manual não fecha */}
            <div className="space-y-2">
              <Label htmlFor="comprovante-pagamento">Comprovante do pagamento *</Label>
              <Input
                id="comprovante-pagamento"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) => setComprovante(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                PDF ou imagem do comprovante. Cada pagamento, inclusive parcial, tem o seu.
              </p>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>

              {/* Show "Request Approval" button if approval is required but not granted */}
              {/* Consulta sem resposta: nem paga nem solicita — um pedido novo
                  prevaleceria sobre uma aprovação vigente ainda não carregada.
                  Em erro, oferece nova tentativa explícita. */}
              {alcada.isError || (requerAprovacao && erroSolicitacao) || situacao.isError ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (alcada.isError) void alcada.refetch();
                    else if (erroSolicitacao) void recarregarSolicitacao();
                    else void situacao.refetch();
                  }}
                  className="gap-2"
                >
                  Tentar novamente
                </Button>
              ) : aprovacaoBloqueada &&
                !alcadaNaoResolvida &&
                !temSolicitacaoPendente &&
                !esperandoPrazo &&
                !consultaSolicitacaoNaoResolvida &&
                !situacaoNaoResolvida ? (
                <Button
                  type="button"
                  onClick={handleSolicitarAprovacao}
                  disabled={criarSolicitacaoMutation.isPending}
                  className="gap-2 bg-gradient-to-r from-warning to-warning/80 shadow-lg shadow-warning/25 text-warning-foreground"
                >
                  {criarSolicitacaoMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <ShieldCheck className="h-4 w-4" />
                  Solicitar Aprovação
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={
                    updateMutation.isPending ||
                    aprovacaoBloqueada ||
                    semCadastroBloqueia ||
                    situacao.data?.eu_pedi === true ||
                    !!espera.data
                  }
                  className="gap-2 bg-gradient-to-r from-success to-success/80 shadow-lg shadow-success/25 text-success-foreground"
                >
                  {(updateMutation.isPending || alcada.isPending || situacao.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {alcada.isPending || situacao.isPending
                    ? 'Verificando alçada…'
                    : 'Confirmar Pagamento'}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
