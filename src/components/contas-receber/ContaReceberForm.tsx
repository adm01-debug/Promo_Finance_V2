import { parseDateOnly, toISOLocal, todayISOLocal } from '@/lib/formatters';
import { useState, useEffect, useRef, type ComponentProps } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit, DollarSign } from 'lucide-react';
import { ActionButton } from '@/components/ui/action-button';
import { supabase } from '@/integrations/supabase/client';
import { useFunilFormulario } from '@/hooks/useFunilFormulario';
import { useAuth } from '@/hooks/useAuth';
import {
  useClientes,
  useCentrosCusto,
  useContasBancarias,
  useEmpresas,
} from '@/hooks/useFinancialData';
import { useVendedoresAtivos } from '@/hooks/useVendedores';
import { useCategorias } from '@/hooks/useCategorias';
import { toast } from '@/hooks/use-toast';
import { useConfetti } from '@/hooks/useConfetti';
import { sounds } from '@/lib/sound-feedback';
import { logger } from '@/lib/logger';
import { ConflitoVersaoError, updateComLockOtimista } from '@/lib/optimistic-lock';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import { useRascunhoFormulario } from '@/hooks/useRascunhoFormulario';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ContaReceberFormFields } from './ContaReceberFormFields';
import { AnexoList } from '@/components/financeiro/AnexoList';
import { CamposPersonalizados } from '@/components/custom-fields/CamposPersonalizados';
import { invalidarContaReceber } from '@/components/contas-receber/invalidarContaReceber';
import { concluirTarefa, abandonarTarefa } from '@/lib/task-funnel';
import { useFunilFormulario } from '@/hooks/useFunilFormulario';

const contaReceberSchema = z.object({
  cliente_id: z.string().optional(),
  cliente_nome: z.string().min(2, 'Nome do cliente é obrigatório').max(200, 'Nome muito longo'),
  descricao: z.string().min(3, 'Descrição é obrigatória').max(500, 'Descrição muito longa'),
  valor: z.number().positive('Valor deve ser maior que zero').max(999999999, 'Valor muito alto'),
  data_vencimento: z.string().min(1, 'Data de vencimento é obrigatória'),
  data_emissao: z.string().optional(),
  empresa_id: z.string().min(1, 'Empresa é obrigatória'),
  centro_custo_id: z.string().optional(),
  categoria_id: z.string().optional(),
  conta_bancaria_id: z.string().optional(),
  vendedor_id: z.string().optional(),
  tipo_cobranca: z.enum([
    'boleto',
    'pix',
    'cartao_credito',
    'cartao_debito',
    'transferencia',
    'dinheiro',
  ]),
  numero_documento: z.string().max(50).optional(),
  codigo_barras: z.string().max(100).optional(),
  chave_pix: z.string().max(100).optional(),
  link_boleto: z.string().url('URL inválida').max(500).optional().or(z.literal('')),
  observacoes: z.string().max(1000).optional(),
  recorrente: z.boolean().optional(),
  frequencia_recorrencia: z.string().optional(),
  parcelado: z.boolean().optional(),
  numero_parcelas: z.number().min(2).max(120).optional(),
});

type ContaReceberFormData = z.infer<typeof contaReceberSchema>;

interface ContaReceber {
  id: string;
  cliente_id: string | null;
  cliente_nome: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  data_emissao: string;
  empresa_id: string;
  centro_custo_id: string | null;
  categoria_id: string | null;
  conta_bancaria_id: string | null;
  tipo_cobranca: string;
  codigo_barras: string | null;
  link_boleto: string | null;
  updated_at: string;
}

interface ContaReceberFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conta?: ContaReceber | null;
}

export function ContaReceberForm({ open, onOpenChange, conta }: ContaReceberFormProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const confetti = useConfetti();
  const [showClienteSelect, setShowClienteSelect] = useState(false);
  // Versao fresca apos conflito: `conta` fica congelado no form; em
  // ConflitoVersaoError recarregamos o updated_at para a proxima tentativa.
  const [versaoEsperada, setVersaoEsperada] = useState<string | null>(null);
  const isEditing = !!conta;

  const { data: clientes = [] } = useClientes();
  const { data: centrosCusto = [] } = useCentrosCusto();
  const { data: contasBancarias = [] } = useContasBancarias();
  const { data: empresas = [] } = useEmpresas();
  const { data: vendedores = [] } = useVendedoresAtivos();
  const { categoriasReceita } = useCategorias();

  const form = useForm<ContaReceberFormData>({
    resolver: zodResolver(contaReceberSchema),
    defaultValues: {
      cliente_nome: '',
      descricao: '',
      valor: 0,
      data_vencimento: '',
      data_emissao: todayISOLocal(),
      empresa_id: '',
      tipo_cobranca: 'boleto',
      recorrente: false,
    },
  });

  // Navegar fora com o form sujo pede confirmação ("Descartar alterações?")
  useUnsavedChangesGuard(open && form.formState.isDirty);
  // Rascunho automático da criação (N-127).
  const rascunho = useRascunhoFormulario({
    tipo: 'conta-receber',
    form,
    ativo: open && !isEditing,
  });

  // Fechar o Dialog (Escape, overlay, X, Cancelar) com o form sujo pede
  // confirmação — sem isto o descarte era silencioso. Usa o AlertDialog
  // global da guarda: um dialog próprio aqui abriria fora da camada do
  // Radix (inacessível) e deixaria marcadores fora de ordem; a guarda
  // já remove sentinela + marcadores em sequência antes de confirmar.
  const requestClose = (next: boolean) => {
    if (!next) {
      // N-157: fechar a criação sem salvar é abandono do funil de tarefas.
      if (!isEditing) abandonarTarefa('conta_receber_nova');
      navigateWithUnsavedGuard(() => onOpenChange(false));
      return;
    }
    onOpenChange(next);
  };

  const isParcelado = form.watch('parcelado');
  const numParcelas = form.watch('numero_parcelas') || 1;

  const contaIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Callbacks assíncronos (refetch de conflito) conferem o id aqui antes de
    // mexer no form — resposta tardia da conta A não pode pisar na conta B.
    contaIdRef.current = conta?.id ?? null;
    if (conta && open) {
      setVersaoEsperada(null);
      form.reset({
        cliente_id: conta.cliente_id || undefined,
        cliente_nome: conta.cliente_nome,
        descricao: conta.descricao,
        valor: conta.valor,
        data_vencimento: conta.data_vencimento,
        data_emissao: conta.data_emissao,
        empresa_id: conta.empresa_id,
        centro_custo_id: conta.centro_custo_id || undefined,
        categoria_id: conta.categoria_id || undefined,
        conta_bancaria_id: conta.conta_bancaria_id || undefined,
        tipo_cobranca: conta.tipo_cobranca as ContaReceberFormData['tipo_cobranca'],
        codigo_barras: conta.codigo_barras || undefined,
        link_boleto: conta.link_boleto || undefined,
      });
      if (conta.cliente_id) setShowClienteSelect(true);
    } else if (!conta && open) {
      form.reset({
        cliente_nome: '',
        descricao: '',
        valor: 0,
        data_vencimento: '',
        data_emissao: todayISOLocal(),
        empresa_id: '',
        tipo_cobranca: 'boleto',
        recorrente: false,
      });
      setShowClienteSelect(false);
    }
  }, [conta, open, form]);

  // N-157: abrir a criação é o início da tarefa "lançar conta a receber"; o
  // fechamento sem gravar (requestClose) é abandono.
  useFunilFormulario('conta_receber_nova', { aberto: open, editando: isEditing });

  const createMutation = useMutation({
    mutationFn: async (data: ContaReceberFormData) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      const finalContaId =
        data.conta_bancaria_id === 'none' ? null : data.conta_bancaria_id || null;

      const base = {
        cliente_id: data.cliente_id || null,
        cliente_nome: data.cliente_nome,
        descricao: data.descricao,
        data_emissao: data.data_emissao || todayISOLocal(),
        empresa_id: data.empresa_id,
        centro_custo_id: data.centro_custo_id || null,
        categoria_id: data.categoria_id || null,
        conta_bancaria_id: finalContaId,
        vendedor_id: data.vendedor_id || null,
        tipo_cobranca: data.tipo_cobranca,
        numero_documento: data.numero_documento || null,
        codigo_barras: data.codigo_barras || null,
        link_boleto: data.link_boleto || null,
        chave_pix: data.chave_pix || null,
        observacoes: data.observacoes || null,
        frequencia_recorrencia: data.recorrente ? data.frequencia_recorrencia || 'mensal' : null,
        user_id: user.id,
        status: 'pendente',
        etapa_cobranca: 'preventiva',
        recorrente: data.recorrente || false,
      };

      // CR-02: o formulário dizia "Criar N Parcelas" e gravava UM título pelo
      // valor total. Cada parcela vira um título próprio em
      // numero_parcela_atual/total_parcelas (é o que a listagem e o detalhe
      // exibem como "3/6"); a última absorve o resto da divisão em centavos.
      const numeroParcelas =
        data.parcelado && (data.numero_parcelas ?? 0) >= 2 ? (data.numero_parcelas as number) : 1;
      const valorCentavos = Math.round((data.valor || 0) * 100);
      const centavosPorParcela = Math.floor(valorCentavos / numeroParcelas);
      const vencimentoBase = parseDateOnly(data.data_vencimento);

      const linhas = Array.from({ length: numeroParcelas }, (_, indice) => {
        const ultima = indice === numeroParcelas - 1;
        const centavos = ultima
          ? valorCentavos - centavosPorParcela * (numeroParcelas - 1)
          : centavosPorParcela;
        const vencimento = new Date(vencimentoBase);
        vencimento.setMonth(vencimento.getMonth() + indice);
        return {
          ...base,
          valor: centavos / 100,
          data_vencimento: toISOLocal(vencimento),
          numero_parcela_atual: numeroParcelas > 1 ? indice + 1 : null,
          total_parcelas: numeroParcelas > 1 ? numeroParcelas : null,
          parcela_atual: numeroParcelas > 1 ? indice + 1 : null,
        };
      });

      const { error } = await supabase.from('contas_receber').insert(linhas);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidarContaReceber(queryClient);
      sounds.success();
      confetti.celebrateReceipt();
      concluirTarefa('conta_receber_nova');
      rascunho.limpar();
      form.reset();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      sounds.error();
      logger.error('Error creating conta receber:', error);
      toast({
        title: 'Erro ao criar conta',
        description: 'Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: ContaReceberFormData) => {
      if (!conta) throw new Error('Conta não encontrada');
      const novaVersao = await updateComLockOtimista(
        'contas_receber',
        conta.id,
        versaoEsperada ?? conta.updated_at,
        {
          cliente_id: data.cliente_id || null,
          cliente_nome: data.cliente_nome,
          descricao: data.descricao,
          valor: data.valor,
          data_vencimento: data.data_vencimento,
          data_emissao: data.data_emissao || todayISOLocal(),
          empresa_id: data.empresa_id,
          centro_custo_id: data.centro_custo_id || null,
          categoria_id: data.categoria_id || null,
          conta_bancaria_id: data.conta_bancaria_id || null,
          tipo_cobranca: data.tipo_cobranca,
          numero_documento: data.numero_documento || null,
          codigo_barras: data.codigo_barras || null,
          link_boleto: data.link_boleto || null,
          chave_pix: data.chave_pix || null,
          observacoes: data.observacoes || null,
        }
      );
      // A próxima edição já parte da versão que este write gerou — sem isso,
      // reabrir rápido usaria a versão pré-save e cairia em falso conflito.
      setVersaoEsperada(novaVersao);
    },
    onSuccess: async () => {
      // Aguarda a recarga antes de fechar: reabrir o mesmo recebível com a
      // lista velha forneceria o updated_at pré-save e o próximo envio
      // cairia em falso conflito.
      await invalidarContaReceber(queryClient);
      toast({ title: 'Conta atualizada', description: 'Alterações salvas.' });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      logger.error('Error updating conta receber:', error);
      if (error instanceof ConflitoVersaoError) {
        if (!conta) return;
        invalidarContaReceber(queryClient);
        const contaId = conta.id;
        supabase
          .from('contas_receber')
          .select('*')
          .eq('id', contaId)
          .single()
          .then(({ data: row, error: reloadErr }) => {
            if (reloadErr || !row) {
              toast({
                title: 'Conta alterada por outra pessoa',
                description:
                  'Não consegui recarregar a versão atual — feche e reabra a conta antes de salvar de novo.',
                variant: 'destructive',
              });
              return;
            }
            if (contaIdRef.current !== contaId) return;
            setVersaoEsperada(row.updated_at);
            // Recarrega os campos com a versão vigente — salvar de novo em
            // cima dos valores antigos sobrescreveria a edição da outra pessoa.
            form.reset({
              cliente_id: row.cliente_id || undefined,
              cliente_nome: row.cliente_nome || '',
              descricao: row.descricao || '',
              valor: row.valor ?? 0,
              data_vencimento: row.data_vencimento || '',
              data_emissao: row.data_emissao || '',
              empresa_id: row.empresa_id ?? '',
              centro_custo_id: row.centro_custo_id || undefined,
              categoria_id: row.categoria_id || undefined,
              conta_bancaria_id: row.conta_bancaria_id || undefined,
              tipo_cobranca: row.tipo_cobranca as ContaReceberFormData['tipo_cobranca'],
              numero_documento: row.numero_documento || undefined,
              codigo_barras: row.codigo_barras || undefined,
              link_boleto: row.link_boleto || undefined,
              chave_pix: row.chave_pix || undefined,
              observacoes: row.observacoes || undefined,
            });
            toast({
              title: 'Conta alterada por outra pessoa',
              description: 'Os dados foram recarregados — revise e salve novamente.',
              variant: 'destructive',
            });
          });
      } else {
        toast({
          title: 'Erro ao atualizar',
          description: error instanceof Error ? error.message : 'Tente novamente.',
          variant: 'destructive',
        });
      }
    },
  });

  // N-157: funil de criacao (abriu -> salvou | abandonou).
  useFunilFormulario('conta_receber_nova', {
    aberto: open,
    editando: isEditing,
    concluida: createMutation.isSuccess,
  });

  const onSubmit = (data: ContaReceberFormData) => {
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleClienteSelect = (clienteId: string) => {
    const cliente = clientes.find((c) => c.id === clienteId);
    if (cliente) {
      form.setValue('cliente_id', clienteId, { shouldDirty: true });
      form.setValue('cliente_nome', cliente.razao_social, { shouldDirty: true });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={requestClose}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-display">
              <div
                className={cn(
                  'h-10 w-10 rounded-xl flex items-center justify-center',
                  isEditing ? 'bg-secondary/10' : 'bg-success/10'
                )}
              >
                {isEditing ? (
                  <Edit className="h-5 w-5 text-secondary" />
                ) : (
                  <DollarSign className="h-5 w-5 text-success" />
                )}
              </div>
              {isEditing ? 'Editar Conta a Receber' : 'Nova Conta a Receber'}
            </DialogTitle>
          </DialogHeader>
          <RascunhoBanner
            em={rascunho.rascunhoEm}
            onRecuperar={rascunho.recuperar}
            onDescartar={rascunho.descartar}
          />
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-6 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
                <ContaReceberFormFields
                  form={form as unknown as ComponentProps<typeof ContaReceberFormFields>['form']}
                  isEditing={isEditing}
                  clientes={clientes}
                  empresas={empresas}
                  centrosCusto={centrosCusto}
                  contasBancarias={contasBancarias}
                  vendedores={vendedores}
                  showClienteSelect={showClienteSelect}
                  setShowClienteSelect={setShowClienteSelect}
                  onClienteSelect={handleClienteSelect}
                  categorias={categoriasReceita}
                />

                {isEditing && conta?.id && (
                  <div className="pt-6 border-t border-line">
                    <AnexoList entidadeId={conta.id} entidadeTipo="contas_receber" />
                  </div>
                )}

                <CamposPersonalizados entityType="contas_receber" registro={conta} />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => requestClose(false)}>
                  Cancelar
                </Button>
                <ActionButton
                  type="submit"
                  state={isPending ? 'loading' : 'idle'}
                  loadingText="Salvando..."
                  successText="Salvo!"
                  className={cn(
                    'gap-2 shadow-lg',
                    isEditing
                      ? 'bg-gradient-to-r from-secondary to-secondary/80 shadow-secondary/25'
                      : 'bg-gradient-to-r from-success to-success/80 shadow-success/25 text-success-foreground'
                  )}
                >
                  {isEditing
                    ? 'Salvar Alterações'
                    : isParcelado
                      ? `Criar ${numParcelas} Parcelas`
                      : 'Criar Conta'}
                </ActionButton>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
