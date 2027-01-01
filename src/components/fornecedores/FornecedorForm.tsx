import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit, Truck } from 'lucide-react';
import { ActionButton } from '@/components/ui/action-button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useConfetti } from '@/hooks/useConfetti';
import { sounds } from '@/lib/sound-feedback';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { validateCnpjCpf } from '@/lib/masks';
import { logger } from '@/lib/logger';
import { useAuth } from '@/hooks/useAuth';
import { useRascunhoFormulario } from '@/hooks/useRascunhoFormulario';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';
import { FornecedorDadosBasicos } from './form/FornecedorDadosBasicos';
import { FornecedorContatoEndereco } from './form/FornecedorContatoEndereco';
import { FornecedorObservacoes } from './form/FornecedorObservacoes';
import { CamposPersonalizados } from '@/components/custom-fields/CamposPersonalizados';

const fornecedorSchema = z.object({
  razao_social: z.string().min(2, 'Razão social é obrigatória').max(200, 'Nome muito longo'),
  nome_fantasia: z.string().max(200, 'Nome muito longo').optional(),
  cnpj_cpf: z
    .string()
    .max(18, 'CNPJ/CPF inválido')
    .optional()
    .superRefine((val, ctx) => {
      if (val) {
        const result = validateCnpjCpf(val);
        if (!result.valid) {
          ctx.addIssue({ code: 'custom', message: result.message ?? 'CNPJ/CPF inválido' });
        }
      }
    }),
  email: z
    .string()
    .email('E-mail inválido')
    .max(255, 'E-mail muito longo')
    .optional()
    .or(z.literal('')),
  telefone: z.string().max(20, 'Telefone muito longo').optional(),
  endereco: z.string().max(300, 'Endereço muito longo').optional(),
  cidade: z.string().max(100, 'Cidade muito longa').optional(),
  estado: z.string().max(2, 'Use a sigla do estado').optional(),
  contato: z.string().max(100, 'Nome muito longo').optional(),
  observacoes: z.string().max(1000, 'Observações muito longas').optional(),
  ativo: z.boolean().default(true),
});

type FornecedorFormData = z.infer<typeof fornecedorSchema>;

interface Fornecedor {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj_cpf: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  contato: string | null;
  observacoes: string | null;
  ativo: boolean;
}

interface FornecedorFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fornecedor?: Fornecedor | null;
}

const DEFAULT_VALUES: FornecedorFormData = {
  razao_social: '',
  nome_fantasia: '',
  cnpj_cpf: '',
  email: '',
  telefone: '',
  endereco: '',
  cidade: '',
  estado: '',
  contato: '',
  observacoes: '',
  ativo: true,
};

export function FornecedorForm({ open, onOpenChange, fornecedor }: FornecedorFormProps) {
  const queryClient = useQueryClient();
  const { user, currentEmpresaId } = useAuth();
  const { customCelebration } = useConfetti();
  const isEditing = !!fornecedor;

  const form = useForm<z.input<typeof fornecedorSchema>, unknown, FornecedorFormData>({
    resolver: zodResolver(fornecedorSchema),
    defaultValues: DEFAULT_VALUES,
  });

  // Rascunho automático do cadastro novo (N-127); a edição não usa.
  const rascunho = useRascunhoFormulario({ tipo: 'fornecedor', form, ativo: open && !isEditing });

  useEffect(() => {
    if (fornecedor && open) {
      form.reset({
        razao_social: fornecedor.razao_social,
        nome_fantasia: fornecedor.nome_fantasia || '',
        cnpj_cpf: fornecedor.cnpj_cpf || '',
        email: fornecedor.email || '',
        telefone: fornecedor.telefone || '',
        endereco: fornecedor.endereco || '',
        cidade: fornecedor.cidade || '',
        estado: fornecedor.estado || '',
        contato: fornecedor.contato || '',
        observacoes: fornecedor.observacoes || '',
        ativo: fornecedor.ativo,
      });
    } else if (!fornecedor && open) {
      form.reset(DEFAULT_VALUES);
    }
  }, [fornecedor, open, form]);

  const buildPayload = (data: FornecedorFormData) => ({
    razao_social: data.razao_social,
    nome_fantasia: data.nome_fantasia || null,
    cnpj_cpf: data.cnpj_cpf || null,
    email: data.email || null,
    telefone: data.telefone || null,
    endereco: data.endereco || null,
    cidade: data.cidade || null,
    estado: data.estado || null,
    contato: data.contato || null,
    observacoes: data.observacoes || null,
    ativo: data.ativo,
  });

  const createMutation = useMutation({
    mutationFn: async (data: FornecedorFormData) => {
      if (!user?.id) throw new Error('Usuário não autenticado');
      // empresa_id junto do user_id: sem ele o fornecedor nasce sem empresa e
      // nenhuma consulta por empresa o alcança (useClientesFornecedores.ts:27 e
      // PedidoCompraForm.tsx:68 não filtram por empresa, mas a policy por
      // tenant depende da coluna). Mesmo padrão de ClienteForm.tsx:141,156.
      // user_id continua obrigatório: é o que a policy
      // fornecedores_owner_insert exige, e o que a regressão de 2026-07-28
      // custou.
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      const { error } = await supabase
        .from('fornecedores')
        .insert({ ...buildPayload(data), user_id: user.id, empresa_id: currentEmpresaId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] });
      sounds.success();
      customCelebration({
        title: 'Fornecedor cadastrado!',
        description: 'Fornecedor adicionado com sucesso.',
      });
      rascunho.limpar();
      form.reset();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      sounds.error();
      logger.error('Error creating fornecedor:', error);
      toast({
        title: 'Erro ao cadastrar fornecedor',
        description: 'Não foi possível cadastrar o fornecedor. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FornecedorFormData) => {
      if (!fornecedor) throw new Error('Fornecedor não encontrado');
      const { error } = await supabase
        .from('fornecedores')
        .update(buildPayload(data))
        .eq('id', fornecedor.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] });
      toast({
        title: 'Fornecedor atualizado',
        description: 'As alterações foram salvas com sucesso.',
      });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      logger.error('Error updating fornecedor:', error);
      toast({
        title: 'Erro ao atualizar fornecedor',
        description: 'Não foi possível salvar as alterações. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: FornecedorFormData) => {
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  // Os subcomponentes em ./form declaram o tipo apagado UseFormReturn<FieldValues>
  // (padrão do RHF para props compartilhadas); em runtime recebem o mesmo form.
  const formForFields = form as unknown as React.ComponentProps<
    typeof FornecedorDadosBasicos
  >['form'];

  const [confirmarSaida, setConfirmarSaida] = useState(false);
  /**
   * N-028: sair de um cadastro preenchido não pode ser silencioso. `isDirty`
   * do react-hook-form é a fonte — só conta campo que a pessoa realmente
   * mexeu, então formulário intocado não dispara alarme falso.
   */
  const sujo = form.formState.isDirty;
  // Voltar, link e fechar a aba (N-124); o fechamento do próprio diálogo
  // (Escape, overlay, X, Cancelar) passa por `pedirConfirmacao`.
  useUnsavedChangesGuard(open && sujo);
  const fechar = () => {
    setConfirmarSaida(false);
    onOpenChange(false);
  };
  const pedirConfirmacao = (aberto: boolean) => {
    if (aberto) return;
    if (sujo) {
      setConfirmarSaida(true);
      return;
    }
    fechar();
  };

  return (
    <Dialog open={open} onOpenChange={pedirConfirmacao}>
      <DialogContent
        aria-describedby={undefined}
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-display">
            <div
              className={cn(
                'h-10 w-10 rounded-xl flex items-center justify-center',
                isEditing ? 'bg-secondary/10' : 'bg-warning/10'
              )}
            >
              {isEditing ? (
                <Edit className="h-5 w-5 text-secondary" />
              ) : (
                <Truck className="h-5 w-5 text-warning" />
              )}
            </div>
            {isEditing ? 'Editar Fornecedor' : 'Novo Fornecedor'}
          </DialogTitle>
        </DialogHeader>

        <RascunhoBanner
          em={rascunho.rascunhoEm}
          onRecuperar={rascunho.recuperar}
          onDescartar={rascunho.descartar}
        />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FornecedorDadosBasicos form={formForFields} />
            <FornecedorContatoEndereco form={formForFields} />
            <FornecedorObservacoes form={formForFields} />

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => pedirConfirmacao(false)}>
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
                    : 'bg-gradient-to-r from-warning to-warning/80 shadow-warning/25 text-warning-foreground'
                )}
              >
                {isEditing ? 'Salvar Alterações' : 'Cadastrar Fornecedor'}
              </ActionButton>
            </div>
          </form>
        </Form>

        <CamposPersonalizados
          entityType="fornecedores"
          registro={fornecedor}
          empresaId={currentEmpresaId}
        />

        <ConfirmDialog
          open={confirmarSaida}
          onOpenChange={setConfirmarSaida}
          variant="warning"
          title="Descartar o cadastro em andamento?"
          description="Os dados preenchidos neste formulário serão perdidos."
          confirmText="Descartar"
          cancelText="Continuar editando"
          onConfirm={() => {
            if (!isEditing) rascunho.descartar();
            fechar();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
