import { useState, useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  AlertTriangle,
  Calculator,
  CalendarIcon,
  FileText,
  Loader2,
  Percent,
  User,
  DollarSign,
  Hash,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useAcordosParcelamento } from '@/hooks/useAcordosParcelamento';
import { simularParcelamento } from '@/hooks/useAcordosParcelamento.helpers';
import { formatCurrency } from '@/lib/formatters';
import { useConfetti } from '@/hooks/useConfetti';
import { sounds } from '@/lib/sound-feedback';
import type { AcordoParcelamentoDialogProps, FormValues } from './AcordoParcelamentoDialog.types';
import { formSchema } from './AcordoParcelamentoDialog.helpers';

export function AcordoParcelamentoDialog({
  open,
  onOpenChange,
  contasReceberId = [],
  valorTotal = 0,
  clienteNome = '',
  empresaId,
  propostaIA = null,
}: AcordoParcelamentoDialogProps) {
  const { criarAcordo, isCriando } = useAcordosParcelamento();
  const { customCelebration } = useConfetti();
  const [numeroParcelas, setNumeroParcelas] = useState(3);
  // N-145: o acordo e um compromisso de varias parcelas; confirmar so depois da
  // leitura final evita desconto/data errados que o cliente final enxerga.
  const [revisando, setRevisando] = useState(false);
  const [pendente, setPendente] = useState<FormValues | null>(null);

  const form = useForm<z.input<typeof formSchema>, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      cliente_nome: clienteNome,
      cliente_email: '',
      cliente_telefone: '',
      valor_original: valorTotal,
      desconto_percentual: 0,
      juros_percentual: 0,
      numero_parcelas: 3,
      data_primeiro_vencimento: new Date(),
      dia_vencimento: 10,
      observacoes: '',
    },
  });

  useEffect(() => {
    if (open) {
      const parcelasProposta = propostaIA
        ? Number(/\d+/.exec(propostaIA.condicoes.join(' '))?.[0] ?? 3)
        : 3;
      const numeroParcelasInicial = Math.min(60, Math.max(1, parcelasProposta));
      form.reset({
        cliente_nome: clienteNome,
        valor_original: valorTotal,
        numero_parcelas: numeroParcelasInicial,
        data_primeiro_vencimento: new Date(),
        dia_vencimento: 10,
        desconto_percentual: propostaIA
          ? Number(
              (
                ((propostaIA.valorOriginal - propostaIA.valorProposto) / propostaIA.valorOriginal) *
                100
              ).toFixed(2)
            )
          : 0,
        juros_percentual: 0,
        observacoes: propostaIA
          ? `Proposta IA aceita: ${propostaIA.descricao} (${propostaIA.condicoes.join('; ')})`
          : '',
      });
      setNumeroParcelas(numeroParcelasInicial);
      setRevisando(false);
      setPendente(null);
    }
  }, [open, clienteNome, valorTotal, propostaIA, form]);

  const valorOriginal = form.watch('valor_original');
  const descontoPercentual = form.watch('desconto_percentual');
  const jurosPercentual = form.watch('juros_percentual');

  const simulacao = useMemo(() => {
    return simularParcelamento({
      valorOriginal: valorOriginal || 0,
      descontoPercentual,
      jurosPercentual,
      numeroParcelas,
    });
  }, [valorOriginal, descontoPercentual, jurosPercentual, numeroParcelas]);

  const onSubmit = (values: FormValues) => {
    setPendente(values);
    setRevisando(true);
  };

  const confirmarAcordo = () => {
    const values = pendente;
    if (!values) return;
    setRevisando(false);
    criarAcordo(
      {
        cliente_nome: values.cliente_nome,
        cliente_email: values.cliente_email || null,
        cliente_telefone: values.cliente_telefone || null,
        valor_original: values.valor_original,
        desconto_percentual: values.desconto_percentual,
        juros_percentual: values.juros_percentual,
        numero_parcelas: numeroParcelas,
        data_primeiro_vencimento: format(values.data_primeiro_vencimento, 'yyyy-MM-dd'),
        dia_vencimento: values.dia_vencimento,
        observacoes: values.observacoes || null,
        contas_receber_ids: contasReceberId,
        empresa_id: empresaId,
      },
      {
        onSuccess: () => {
          sounds.success();
          customCelebration({
            title: 'Acordo criado!',
            description: `${numeroParcelas}x de ${formatCurrency(simulacao.valorParcela)}`,
          });
          form.reset();
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" />
            Criar Acordo de Parcelamento
          </DialogTitle>
          <DialogDescription>
            Simule e crie um acordo de parcelamento para o cliente
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {propostaIA && (
              <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm flex items-start gap-2">
                <FileText className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                <span>
                  Acordo originado da proposta aceita na Negociação IA:{' '}
                  <strong>{propostaIA.descricao}</strong> — valor proposto{' '}
                  {formatCurrency(propostaIA.valorProposto)}. Revise as condições antes de salvar.
                </span>
              </div>
            )}
            {contasReceberId.length === 0 && clienteNome.length > 0 && (
              <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  Nenhuma conta a receber vinculada. O status das contas não será atualizado
                  automaticamente ao criar o acordo.
                </span>
              </div>
            )}

            {/* Dados do Cliente */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="cliente_nome"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cliente</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input {...field} placeholder="Nome do cliente" className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cliente_email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email (opcional)</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="email@exemplo.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cliente_telefone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefone (opcional)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="(00) 00000-0000" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Valores e Condições */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="valor_original"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor Original da Dívida</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="number"
                            step="0.01"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            className="pl-10"
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Percent className="h-4 w-4" />
                    Desconto: {descontoPercentual}%
                  </Label>
                  <Slider
                    value={[descontoPercentual ?? 0]}
                    onValueChange={([v]) => form.setValue('desconto_percentual', v)}
                    max={50}
                    step={1}
                    className="w-full"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Percent className="h-4 w-4" />
                    Juros: {jurosPercentual}%
                  </Label>
                  <Slider
                    value={[jurosPercentual ?? 0]}
                    onValueChange={([v]) => form.setValue('juros_percentual', v)}
                    max={30}
                    step={0.5}
                    className="w-full"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Hash className="h-4 w-4" />
                    Número de Parcelas: {numeroParcelas}x
                  </Label>
                  <Slider
                    value={[numeroParcelas]}
                    onValueChange={([v]) => {
                      setNumeroParcelas(v);
                      form.setValue('numero_parcelas', v);
                    }}
                    min={1}
                    max={24}
                    step={1}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Simulação */}
              <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Simulação do Acordo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Valor original:</span>
                    <span>{formatCurrency(simulacao.valorOriginal)}</span>
                  </div>
                  {simulacao.desconto > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Desconto ({descontoPercentual}%):</span>
                      <span>-{formatCurrency(simulacao.desconto)}</span>
                    </div>
                  )}
                  {simulacao.juros > 0 && (
                    <div className="flex justify-between text-warning">
                      <span>Juros ({jurosPercentual}%):</span>
                      <span>+{formatCurrency(simulacao.juros)}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between font-medium text-lg">
                    <span>Valor Total:</span>
                    <span>{formatCurrency(simulacao.valorTotal)}</span>
                  </div>
                  <div className="flex justify-between text-primary font-bold text-xl">
                    <span>{numeroParcelas}x de:</span>
                    <span>{formatCurrency(simulacao.valorParcela)}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Separator />

            {/* Datas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="data_primeiro_vencimento"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Data do Primeiro Vencimento</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              'w-full pl-3 text-left font-normal',
                              !field.value && 'text-muted-foreground'
                            )}
                          >
                            {field.value ? (
                              format(field.value, 'dd/MM/yyyy', { locale: ptBR })
                            ) : (
                              <span>Selecione</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          autoFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dia_vencimento"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dia do Vencimento (mensal)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={31}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 10)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="observacoes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Observações (opcional)</FormLabel>
                  <FormControl>
                    <Textarea {...field} placeholder="Informações adicionais sobre o acordo..." />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isCriando}>
                <FileText className="mr-2 h-4 w-4" />
                Revisar e criar
              </Button>
            </DialogFooter>
          </form>
        </Form>

        {/* N-145: leitura final antes de gravar o compromisso. */}
        <ConfirmDialog
          open={revisando}
          onOpenChange={(aberto) => {
            if (!aberto) setRevisando(false);
          }}
          variant="warning"
          title="Confirmar acordo de parcelamento"
          description="Revise as condicoes abaixo. O acordo gera parcelas que o cliente final enxerga."
          confirmLabel="Criar acordo"
          cancelLabel="Voltar e revisar"
          isLoading={isCriando}
          onConfirm={confirmarAcordo}
        >
          {pendente && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <span className="text-muted-foreground">Cliente</span>
                <span className="font-medium text-right">{pendente.cliente_nome}</span>
                <span className="text-muted-foreground">Valor original</span>
                <span className="text-right">{formatCurrency(simulacao.valorOriginal)}</span>
                <span className="text-muted-foreground">
                  Desconto ({pendente.desconto_percentual.toFixed(2)}%)
                </span>
                <span className="text-right text-destructive">
                  -{formatCurrency(simulacao.desconto)}
                </span>
                <span className="text-muted-foreground">
                  Juros ({pendente.juros_percentual.toFixed(2)}%)
                </span>
                <span className="text-right">+{formatCurrency(simulacao.juros)}</span>
                <span className="text-muted-foreground">Total do acordo</span>
                <span className="text-right font-semibold">
                  {formatCurrency(simulacao.valorTotal)}
                </span>
                <span className="text-muted-foreground">Primeira parcela</span>
                <span className="text-right">
                  {format(pendente.data_primeiro_vencimento, 'dd/MM/yyyy', { locale: ptBR })}
                </span>
              </div>
              <Separator />
              <p className="font-medium">
                {numeroParcelas}x de {formatCurrency(simulacao.valorParcela)}
              </p>
              <div className="max-h-48 overflow-y-auto rounded-md border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-2 py-1 text-left font-medium">Parcela</th>
                      <th className="px-2 py-1 text-right font-medium">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: numeroParcelas }, (_, i) => (
                      <tr key={i} className="border-t">
                        <td className="px-2 py-1">
                          {i + 1} de {numeroParcelas}
                        </td>
                        <td className="px-2 py-1 text-right">
                          {formatCurrency(simulacao.valorParcela)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </ConfirmDialog>
      </DialogContent>
    </Dialog>
  );
}
