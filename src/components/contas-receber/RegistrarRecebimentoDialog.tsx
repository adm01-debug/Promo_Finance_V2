import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, DollarSign, Calendar, Wallet } from 'lucide-react';
import { CalculadoraJurosMulta } from '@/components/contas-receber/CalculadoraJurosMulta';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { useContasBancarias } from '@/hooks/useFinancialData';
import { toast } from '@/hooks/use-toast';
import { toastReceiptSuccess } from '@/lib/toast-confetti';
import { sounds } from '@/lib/sound-feedback';
import { haptic } from '@/lib/haptic-feedback';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';
import { logger } from '@/lib/logger';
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
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { invalidarContaReceber } from '@/components/contas-receber/invalidarContaReceber';

interface ContaReceber {
  id: string;
  cliente_nome: string;
  descricao: string;
  valor: number;
  valor_recebido: number | null;
  data_vencimento: string;
  status: string;
  /** Versao do titulo lida na lista: vai como p_expected_updated_at (lock otimista). */
  updated_at?: string | null;
}

interface RegistrarRecebimentoDialogProps {
  conta: ContaReceber | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const recebimentoSchema = z.object({
  valor_recebido: z.number().positive('Valor deve ser maior que zero'),
  data_recebimento: z.string().min(1, 'Data é obrigatória'),
  conta_bancaria_id: z.string().optional(),
  observacoes: z.string().max(500, 'Observações muito longas').optional(),
});

type RecebimentoFormData = z.infer<typeof recebimentoSchema>;

const tiposRecebimento = [
  { value: 'total', label: 'Recebimento Total', icon: DollarSign },
  { value: 'parcial', label: 'Recebimento Parcial', icon: Wallet },
];

export function RegistrarRecebimentoDialog({
  conta,
  open,
  onOpenChange,
}: RegistrarRecebimentoDialogProps) {
  const queryClient = useQueryClient();
  const [tipoRecebimento, setTipoRecebimento] = useState<'total' | 'parcial'>('total');
  const { data: contasBancarias = [] } = useContasBancarias();

  const saldoRestante = conta ? conta.valor - (conta.valor_recebido || 0) : 0;
  const percentualRecebido = conta ? ((conta.valor_recebido || 0) / conta.valor) * 100 : 0;

  const form = useForm<RecebimentoFormData>({
    resolver: zodResolver(recebimentoSchema),
    defaultValues: {
      valor_recebido: saldoRestante,
      data_recebimento: todayISOLocal(),
      observacoes: '',
    },
  });

  useEffect(() => {
    if (conta && open) {
      const saldo = conta.valor - (conta.valor_recebido || 0);
      form.reset({
        valor_recebido: tipoRecebimento === 'total' ? saldo : 0,
        data_recebimento: todayISOLocal(),
        observacoes: '',
      });
    }
  }, [conta, open, tipoRecebimento, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: RecebimentoFormData) => {
      if (!conta) throw new Error('Conta não encontrada');

      // Recebimento entra pelo caixa como movimentação vinculada; o banco deriva
      // valor_recebido, data e status (etapa 121). O INSERT anterior em
      // transacoes_bancarias não movimentava saldo e não era conciliável.
      const { error } = await supabaseDyn.rpc('registrar_recebimento_titulo', {
        p_conta_receber_id: conta.id,
        p_valor: data.valor_recebido,
        p_data: data.data_recebimento,
        p_conta_bancaria_id: data.conta_bancaria_id || undefined,
        p_observacoes: data.observacoes || undefined,
        // Sem a versao vista, o Postgres escolhia a sobrecarga sem lock: duas
        // pessoas baixando o mesmo titulo ao mesmo tempo gravavam as duas baixas.
        p_expected_updated_at: conta.updated_at ?? undefined,
      });

      if (error) {
        throw new Error(
          error.message === 'conflito_versao'
            ? 'O título mudou enquanto este diálogo estava aberto. Feche, recarregue a lista e registre o recebimento de novo.'
            : error.message
        );
      }
    },

    onSuccess: () => {
      invalidarContaReceber(queryClient);
      // O recebimento passa pelo caixa (etapa 121), então as leituras de
      // movimentação e de conta bancária também precisam ser refeitas.
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] });
      sounds.success();
      haptic('success');
      // Use confetti toast for successful receipt
      toastReceiptSuccess(formatCurrency(form.getValues('valor_recebido')));
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      sounds.error();
      haptic('error');
      logger.error('Error registering receipt:', error);
      toast({
        title: 'Erro ao registrar recebimento',
        // O motivo precisa chegar ao usuario: em conflito de versao, "tente
        // novamente" sozinho manda repetir uma acao que so falha de novo.
        description:
          error instanceof Error
            ? error.message
            : 'Não foi possível registrar o recebimento. Tente novamente.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: RecebimentoFormData) => {
    if (data.valor_recebido > saldoRestante) {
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
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-primary" />
            </div>
            Registrar Recebimento
          </DialogTitle>
          <DialogDescription className="text-left">
            <div className="mt-3 p-3 rounded-lg bg-muted/50">
              <p className="font-medium text-foreground">{conta.cliente_nome}</p>
              <p className="text-sm text-muted-foreground truncate">{conta.descricao}</p>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span>Valor Total:</span>
                <span className="font-semibold text-foreground">{formatCurrency(conta.valor)}</span>
              </div>
              {(conta.valor_recebido || 0) > 0 && (
                <>
                  <div className="flex items-center justify-between text-sm mt-1">
                    <span>Já Recebido:</span>
                    <span className="text-success font-medium">
                      {formatCurrency(conta.valor_recebido || 0)}
                    </span>
                  </div>
                  <Progress value={percentualRecebido} className="h-2 mt-2" />
                </>
              )}
              <div className="flex items-center justify-between text-sm mt-1 pt-2 border-t border-border">
                <span className="font-medium">Saldo Restante:</span>
                <span className="font-bold text-foreground">{formatCurrency(saldoRestante)}</span>
              </div>
            </div>
          </DialogDescription>
        </DialogHeader>

        {/* Calculadora de Juros/Multa para títulos vencidos */}
        {conta.status === 'vencido' && (
          <CalculadoraJurosMulta
            valorOriginal={conta.valor}
            dataVencimento={conta.data_vencimento}
            valorRecebido={conta.valor_recebido || 0}
          />
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {/* Tipo de Recebimento */}
            <div className="flex gap-3">
              {tiposRecebimento.map((tipo) => {
                const Icon = tipo.icon;
                const isSelected = tipoRecebimento === tipo.value;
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
                      setTipoRecebimento(tipo.value as 'total' | 'parcial');
                      if (tipo.value === 'total') {
                        form.setValue('valor_recebido', saldoRestante);
                      } else {
                        form.setValue('valor_recebido', 0);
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
              name="valor_recebido"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Valor do Recebimento *</FormLabel>
                  <FormControl>
                    <div className="relative group">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors text-sm font-bold">
                        R$
                      </span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={saldoRestante}
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        disabled={tipoRecebimento === 'total'}
                        className="pl-12 h-12 rounded-xl bg-card/5 border-line-2 font-bold"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Data do Recebimento */}
            <FormField
              control={form.control}
              name="data_recebimento"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data do Recebimento *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                      <Input
                        type="date"
                        {...field}
                        className="pl-12 h-12 rounded-xl bg-card/5 border-line-2"
                      />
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
                  <FormLabel>Observações</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Observações do recebimento (opcional)"
                      className="min-h-[60px]"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                className="gap-2 bg-gradient-to-r from-primary to-primary/80 shadow-lg shadow-primary/25"
              >
                {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar Recebimento
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
