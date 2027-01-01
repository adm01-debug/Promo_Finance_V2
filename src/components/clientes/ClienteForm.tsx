import { useEffect, useState } from 'react';
import { useForm, type FieldValues, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Edit } from 'lucide-react';
import { ActionButton } from '@/components/ui/action-button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import { ClienteFormFields } from './ClienteFormFields';
import { CamposPersonalizados } from '@/components/custom-fields/CamposPersonalizados';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useRascunhoFormulario } from '@/hooks/useRascunhoFormulario';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';
import { toast } from '@/hooks/use-toast';
import { useConfetti } from '@/hooks/useConfetti';
import { logger } from '@/lib/logger';
import { sounds } from '@/lib/sound-feedback';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { validateCnpjCpf } from '@/lib/masks';

const clienteSchema = z.object({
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
  limite_credito: z.number().min(0, 'Limite não pode ser negativo').optional(),
  ramo_atividade: z.string().optional(),
  observacoes: z.string().max(1000, 'Observações muito longas').optional(),
  ativo: z.boolean().default(true),
});

type ClienteFormData = z.infer<typeof clienteSchema>;

interface Cliente {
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
  limite_credito: number | null;
  ramo_atividade: string | null;
  observacoes: string | null;
  ativo: boolean;
}

interface ClienteFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cliente?: Cliente | null;
}

export function ClienteForm({ open, onOpenChange, cliente }: ClienteFormProps) {
  const queryClient = useQueryClient();
  const { customCelebration } = useConfetti();
  const { currentEmpresaId } = useAuth();
  const isEditing = !!cliente;

  const form = useForm<z.input<typeof clienteSchema>, unknown, ClienteFormData>({
    resolver: zodResolver(clienteSchema),
    defaultValues: {
      razao_social: '',
      nome_fantasia: '',
      cnpj_cpf: '',
      email: '',
      telefone: '',
      endereco: '',
      cidade: '',
      estado: '',
      contato: '',
      limite_credito: 0,
      ramo_atividade: '',
      observacoes: '',
      ativo: true,
    },
  });

  // Rascunho automático do cadastro novo (N-127); a edição não usa.
  const rascunho = useRascunhoFormulario({ tipo: 'cliente', form, ativo: open && !isEditing });

  useEffect(() => {
    if (cliente && open) {
      form.reset({
        razao_social: cliente.razao_social,
        nome_fantasia: cliente.nome_fantasia || '',
        cnpj_cpf: cliente.cnpj_cpf || '',
        email: cliente.email || '',
        telefone: cliente.telefone || '',
        endereco: cliente.endereco || '',
        cidade: cliente.cidade || '',
        estado: cliente.estado || '',
        contato: cliente.contato || '',
        limite_credito: cliente.limite_credito || 0,
        ramo_atividade: cliente.ramo_atividade || '',
        observacoes: cliente.observacoes || '',
        ativo: cliente.ativo,
      });
    } else if (!cliente && open) {
      form.reset({
        razao_social: '',
        nome_fantasia: '',
        cnpj_cpf: '',
        email: '',
        telefone: '',
        endereco: '',
        cidade: '',
        estado: '',
        contato: '',
        limite_credito: 0,
        ramo_atividade: '',
        observacoes: '',
        ativo: true,
      });
    }
  }, [cliente, open, form]);

  const createMutation = useMutation({
    mutationFn: async (data: ClienteFormData) => {
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      const { error } = await supabase.from('clientes').insert({
        razao_social: data.razao_social,
        nome_fantasia: data.nome_fantasia || null,
        cnpj_cpf: data.cnpj_cpf || null,
        email: data.email || null,
        telefone: data.telefone || null,
        endereco: data.endereco || null,
        cidade: data.cidade || null,
        estado: data.estado || null,
        contato: data.contato || null,
        limite_credito: data.limite_credito || 0,
        ramo_atividade: data.ramo_atividade || null,
        observacoes: data.observacoes || null,
        ativo: data.ativo,
        empresa_id: currentEmpresaId,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clientes'] });
      sounds.success();
      customCelebration({
        title: 'Cliente cadastrado!',
        description: 'Cliente adicionado com sucesso.',
      });
      rascunho.limpar();
      form.reset();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      sounds.error();
      logger.error('Error creating cliente:', error);
      toast({
        title: 'Erro ao cadastrar cliente',
        description: 'Não foi possível cadastrar o cliente. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: ClienteFormData) => {
      if (!cliente) throw new Error('Cliente não encontrado');
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');

      const { error } = await supabase
        .from('clientes')
        .update({
          razao_social: data.razao_social,
          nome_fantasia: data.nome_fantasia || null,
          cnpj_cpf: data.cnpj_cpf || null,
          email: data.email || null,
          telefone: data.telefone || null,
          endereco: data.endereco || null,
          cidade: data.cidade || null,
          estado: data.estado || null,
          contato: data.contato || null,
          limite_credito: data.limite_credito || 0,
          ramo_atividade: data.ramo_atividade || null,
          observacoes: data.observacoes || null,
          ativo: data.ativo,
        })
        .eq('id', cliente.id)
        .eq('empresa_id', currentEmpresaId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clientes'] });
      toast({
        title: 'Cliente atualizado',
        description: 'As alterações foram salvas com sucesso.',
      });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      logger.error('Error updating cliente:', error);
      toast({
        title: 'Erro ao atualizar cliente',
        description: 'Não foi possível salvar as alterações. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: ClienteFormData) => {
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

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
                isEditing ? 'bg-secondary/10' : 'bg-primary/10'
              )}
            >
              {isEditing ? (
                <Edit className="h-5 w-5 text-secondary" />
              ) : (
                <User className="h-5 w-5 text-primary" />
              )}
            </div>
            {isEditing ? 'Editar Cliente' : 'Novo Cliente'}
          </DialogTitle>
        </DialogHeader>

        <RascunhoBanner
          em={rascunho.rascunhoEm}
          onRecuperar={rascunho.recuperar}
          onDescartar={rascunho.descartar}
        />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <ClienteFormFields form={form as unknown as UseFormReturn<FieldValues>} />

            {/* Actions */}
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
                    : 'bg-gradient-to-r from-primary to-primary/80 shadow-primary/25'
                )}
              >
                {isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente'}
              </ActionButton>
            </div>
          </form>
        </Form>

        <CamposPersonalizados
          entityType="clientes"
          registro={cliente}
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
