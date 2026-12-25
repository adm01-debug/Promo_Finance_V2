import { todayISOLocal, toISOLocal } from '@/lib/formatters';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Building2, DollarSign, Edit, Scan, Loader2 } from 'lucide-react';
import { LeitorCodigoBarras } from './LeitorCodigoBarras';
import { DadosBoleto } from '@/lib/barcode-parser';
import { useFunilFormulario } from '@/hooks/useFunilFormulario';
import {
  useFornecedores,
  useCentrosCusto,
  useContasBancarias,
  useEmpresas,
  useCreateContaPagar,
  useUpdateContaPagar,
} from '@/hooks/useFinancialData';
import { useCategorias } from '@/hooks/useCategorias';
import { useProcessarNFMutation } from '@/hooks/useProcessarNFOCR';
import { toast } from '@/hooks/use-toast';
import { useCelebrations } from '@/components/wrappers/CelebrationActions';
import { sounds } from '@/lib/sound-feedback';
import { supabase } from '@/integrations/supabase/client';
import { ConflitoVersaoError } from '@/lib/optimistic-lock';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CustomFieldsPanel } from '@/components/custom-fields/CustomFieldsPanel';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ContaPagarFormFields } from './ContaPagarFormFields';
import type { ContaPagarFormProps, ContaPagarFormData } from './ContaPagarForm.types';
import { contaPagarSchema } from './ContaPagarForm.helpers';
import { ContaPagarFormFormulario } from './ContaPagarFormFormulario';
import { useRascunhoFormulario } from '@/hooks/useRascunhoFormulario';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';
import { concluirTarefa, abandonarTarefa } from '@/lib/task-funnel';
import { useFunilFormulario } from '@/hooks/useFunilFormulario';

export function ContaPagarForm({ open, onOpenChange, conta }: ContaPagarFormProps) {
  const { celebrateSuccess } = useCelebrations();
  const [showFornecedorSelect, setShowFornecedorSelect] = useState(false);
  const [showLeitorCodigoBarras, setShowLeitorCodigoBarras] = useState(false);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  // Versao fresca apos conflito: o objeto `conta` fica congelado no form;
  // em ConflitoVersaoError recarregamos o updated_at para a proxima tentativa.
  const [versaoEsperada, setVersaoEsperada] = useState<string | null>(null);
  const isEditing = !!conta;

  const { data: fornecedores = [] } = useFornecedores();
  const { data: centrosCusto = [] } = useCentrosCusto();
  const { data: contasBancarias = [] } = useContasBancarias();
  const { data: empresas = [] } = useEmpresas();
  const { categoriasDespesa } = useCategorias();

  const createMutation = useCreateContaPagar();
  const updateMutation = useUpdateContaPagar();

  const form = useForm<z.input<typeof contaPagarSchema>, unknown, ContaPagarFormData>({
    resolver: zodResolver(contaPagarSchema),
    defaultValues: {
      fornecedor_nome: '',
      descricao: '',
      valor: 0,
      data_vencimento: '',
      data_emissao: todayISOLocal(),
      empresa_id: '',
      tipo_cobranca: 'boleto',
      recorrente: false,
    },
  });

  const processarNF = useProcessarNFMutation(form.watch('empresa_id') || undefined);

  // Navegar fora com o form sujo pede confirmação ("Descartar alterações?")
  useUnsavedChangesGuard(open && form.formState.isDirty);
  // Rascunho automático da criação (N-127).
  const rascunho = useRascunhoFormulario({ tipo: 'conta-pagar', form, ativo: open && !isEditing });

  // Fechar o Dialog (Escape, overlay, X, Cancelar) com o form sujo pede
  // confirmação — sem isto o descarte era silencioso. Usa o AlertDialog
  // global da guarda: um dialog próprio aqui abriria fora da camada do
  // Radix (inacessível) e deixaria marcadores fora de ordem; a guarda
  // já remove sentinela + marcadores em sequência antes de confirmar.
  const requestClose = (next: boolean) => {
    if (!next) {
      // N-157: fechar a criação sem salvar é abandono do funil de tarefas.
      if (!isEditing) abandonarTarefa('conta_pagar_nova');
      navigateWithUnsavedGuard(() => onOpenChange(false));
      return;
    }
    onOpenChange(next);
  };

  const contaIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Callbacks assíncronos (refetch de conflito) conferem o id aqui antes de
    // mexer no form — resposta tardia da conta A não pode pisar na conta B.
    contaIdRef.current = conta?.id ?? null;
    if (conta && open) {
      setVersaoEsperada(null);
      form.reset({
        fornecedor_id: conta.fornecedor_id || undefined,
        fornecedor_nome: conta.fornecedor_nome,
        descricao: conta.descricao,
        valor: conta.valor,
        data_vencimento: conta.data_vencimento,
        data_emissao: conta.data_emissao,
        empresa_id: conta.empresa_id,
        centro_custo_id: conta.centro_custo_id || undefined,
        categoria_id: conta.categoria_id || undefined,
        conta_bancaria_id: conta.conta_bancaria_id || undefined,
        tipo_cobranca: conta.tipo_cobranca,
        numero_documento: conta.numero_documento || undefined,
        codigo_barras: conta.codigo_barras || undefined,
        observacoes: conta.observacoes || undefined,
        recorrente: conta.recorrente,
      });
      if (conta.fornecedor_id) setShowFornecedorSelect(true);
    } else if (!conta && open) {
      form.reset({
        fornecedor_nome: '',
        descricao: '',
        valor: 0,
        data_vencimento: '',
        data_emissao: todayISOLocal(),
        empresa_id: '',
        tipo_cobranca: 'boleto',
        recorrente: false,
      });
      setShowFornecedorSelect(false);
    }
  }, [conta, open, form]);

<<<<<<< HEAD
  // N-157: funil de criacao (abriu -> salvou | abandonou).
  useFunilFormulario('conta_pagar_nova', {
    aberto: open,
    editando: isEditing,
    concluida: createMutation.isSuccess,
  });
=======
  // N-157: abrir a criação é o início da tarefa "lançar conta a pagar"; o
  // fechamento sem gravar (requestClose) é abandono.
  useFunilFormulario('conta_pagar_nova', { aberto: open, editando: isEditing });
>>>>>>> 9a3c51761 (feat(telemetria): KPIs de navegacao por rota e Voltar (N-151/N-152))

  const onSubmit = (data: ContaPagarFormData) => {
    if (isEditing && conta) {
      updateMutation.mutate(
        { ...data, id: conta.id, expected_updated_at: versaoEsperada ?? conta.updated_at },
        {
          onSuccess: (novaVersao) => {
            // A próxima edição já parte da versão que este write gerou —
            // sem isso, reabrir rápido usaria a versão pré-save.
            if (typeof novaVersao === 'string') setVersaoEsperada(novaVersao);
            celebrateSuccess('Conta atualizada com sucesso!');
            onOpenChange(false);
          },
          onError: (error: Error) => {
            if (error instanceof ConflitoVersaoError) {
              const contaId = conta.id;
              supabase
                .from('contas_pagar')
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
                  // Recarrega os campos com a versão vigente — salvar de novo
                  // em cima dos valores antigos sobrescreveria a edição da outra pessoa.
                  form.reset({
                    fornecedor_id: row.fornecedor_id || undefined,
                    fornecedor_nome: row.fornecedor_nome || '',
                    descricao: row.descricao || '',
                    valor: row.valor ?? 0,
                    data_vencimento: row.data_vencimento || '',
                    empresa_id: row.empresa_id ?? '',
                    centro_custo_id: row.centro_custo_id || undefined,
                    categoria_id: row.categoria_id || undefined,
                    conta_bancaria_id: row.conta_bancaria_id || undefined,
                    tipo_cobranca: row.tipo_cobranca as ContaPagarFormData['tipo_cobranca'],
                    numero_documento: row.numero_documento || undefined,
                    observacoes: row.observacoes || undefined,
                    recorrente: row.recorrente || false,
                    // Estas colunas não constam nos tipos gerados de
                    // contas_pagar — leitura defensiva caso existam no banco.
                    data_emissao:
                      typeof (row as Record<string, unknown>).data_emissao === 'string'
                        ? ((row as Record<string, unknown>).data_emissao as string)
                        : '',
                    codigo_barras:
                      typeof (row as Record<string, unknown>).codigo_barras === 'string'
                        ? ((row as Record<string, unknown>).codigo_barras as string)
                        : undefined,
                  });
                  toast({
                    title: 'Conta alterada por outra pessoa',
                    description: 'Os dados foram recarregados — revise e salve novamente.',
                    variant: 'destructive',
                  });
                });
            }
          },
        }
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          celebrateSuccess('Conta criada com sucesso!');
          concluirTarefa('conta_pagar_nova');
          rascunho.limpar();
          form.reset();
          onOpenChange(false);
        },
      });
    }
  };

  const handleFornecedorSelect = (fornecedorId: string) => {
    const fornecedor = fornecedores.find((f) => f.id === fornecedorId);
    if (fornecedor) {
      form.setValue('fornecedor_id', fornecedorId, { shouldDirty: true });
      form.setValue('fornecedor_nome', fornecedor.razao_social, { shouldDirty: true });
    }
  };

  const handleBoletoDetected = (dados: DadosBoleto) => {
    if (dados.valor > 0) form.setValue('valor', dados.valor, { shouldDirty: true });
    if (dados.dataVencimento)
      form.setValue('data_vencimento', toISOLocal(dados.dataVencimento), { shouldDirty: true });
    if (dados.codigoBarras)
      form.setValue('codigo_barras', dados.codigoBarras, { shouldDirty: true });
    form.setValue('tipo_cobranca', 'boleto', { shouldDirty: true });
    if (!form.getValues('descricao') && dados.banco)
      form.setValue('descricao', `Boleto ${dados.banco}`, { shouldDirty: true });
    toast({
      title: 'Dados preenchidos automaticamente',
      description: `Boleto do ${dados.banco} no valor de R$ ${dados.valor.toFixed(2)}`,
    });
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!form.getValues('empresa_id')) {
      toast({
        title: 'Selecione a empresa',
        description: 'Escolha a empresa antes de ler a nota fiscal.',
        variant: 'destructive',
      });
      event.target.value = '';
      return;
    }

    setIsOcrProcessing(true);
    try {
      const result = await processarNF.mutateAsync(file);
      if (result.success && result.dados_extraidos) {
        const dados = result.dados_extraidos;
        if (dados.valor_total) form.setValue('valor', dados.valor_total, { shouldDirty: true });
        if (dados.data_emissao)
          form.setValue('data_emissao', dados.data_emissao, { shouldDirty: true });
        if (dados.numero_nf)
          form.setValue('numero_documento', dados.numero_nf, { shouldDirty: true });
        if (dados.descricao) form.setValue('descricao', dados.descricao, { shouldDirty: true });
        if (dados.razao_social_emissor) {
          form.setValue('fornecedor_nome', dados.razao_social_emissor, { shouldDirty: true });
          // Tenta encontrar fornecedor pelo nome ou CNPJ se disponível futuramente
        }

        toast({
          title: 'IA: Extração concluída',
          description: `Dados da NF #${dados.numero_nf || ''} extraídos com sucesso.`,
        });
        sounds.success();
      }
    } catch (error) {
      console.error('Erro no OCR:', error);
    } finally {
      setIsOcrProcessing(false);
      // Limpa o input para permitir selecionar o mesmo arquivo novamente
      event.target.value = '';
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  // ContaPagarFormFields declara o tipo apagado UseFormReturn<FieldValues>
  // (padrao RHF para props compartilhadas); em runtime recebe o mesmo form.
  // As listas sao normalizadas para o shape minimo nao-nulo que ele consome.
  const formForFields = form as unknown as React.ComponentProps<
    typeof ContaPagarFormFields
  >['form'];
  const centrosCustoOptions = useMemo(
    () => centrosCusto.map((cc) => ({ id: cc.id, codigo: cc.codigo ?? '', nome: cc.nome })),
    [centrosCusto]
  );
  const contasBancariasOptions = useMemo(
    () =>
      contasBancarias.map((cb) => ({
        id: cb.id,
        banco: cb.banco ?? '',
        agencia: cb.agencia ?? '',
        conta: cb.conta ?? '',
      })),
    [contasBancarias]
  );

  return (
    <>
      <LeitorCodigoBarras
        open={showLeitorCodigoBarras}
        onOpenChange={setShowLeitorCodigoBarras}
        onBoletoDetected={handleBoletoDetected}
      />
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
                  isEditing ? 'bg-secondary/10' : 'bg-primary/10'
                )}
              >
                {isEditing ? (
                  <Edit className="h-5 w-5 text-secondary" />
                ) : (
                  <DollarSign className="h-5 w-5 text-primary" />
                )}
              </div>
              {isEditing ? 'Editar Conta a Pagar' : 'Nova Conta a Pagar'}
            </DialogTitle>
            {!isEditing && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowLeitorCodigoBarras(true)}
                  className="gap-2"
                >
                  <Scan className="h-4 w-4" />
                  Ler Código de Barras
                </Button>

                <div className="relative">
                  <Input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    id="ocr-upload"
                    onChange={handleFileUpload}
                    disabled={isOcrProcessing}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2 border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
                    asChild
                  >
                    <label htmlFor="ocr-upload" className="cursor-pointer">
                      {isOcrProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Building2 className="h-4 w-4" />
                      )}
                      {isOcrProcessing ? 'Processando IA...' : 'Scan NF (IA)'}
                    </label>
                  </Button>
                </div>
              </div>
            )}
          </DialogHeader>

          <RascunhoBanner
            em={rascunho.rascunhoEm}
            onRecuperar={rascunho.recuperar}
            onDescartar={rascunho.descartar}
          />

          <ContaPagarFormFormulario
            form={form}
            onSubmit={onSubmit}
            setShowFornecedorSelect={setShowFornecedorSelect}
            showFornecedorSelect={showFornecedorSelect}
            handleFornecedorSelect={handleFornecedorSelect}
            fornecedores={fornecedores}
            formForFields={formForFields}
            empresas={empresas}
            centrosCustoOptions={centrosCustoOptions}
            contasBancariasOptions={contasBancariasOptions}
            categoriasDespesa={categoriasDespesa}
            isEditing={isEditing}
            conta={conta}
            requestClose={requestClose}
            isPending={isPending}
          />

          <CustomFieldsPanel entityType="contas_pagar" entityId={conta?.id} />
        </DialogContent>
      </Dialog>
    </>
  );
}
