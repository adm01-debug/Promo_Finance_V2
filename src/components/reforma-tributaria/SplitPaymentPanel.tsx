// COMPONENTE: SPLIT PAYMENT
// Recolhimento fracionado LC 214/2025

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { CreditCard, Split, CheckCircle2, Clock, DollarSign, Calculator, Plus } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/lib/formatters';
import useSplitPayment from '@/hooks/useSplitPayment';
import { useAllEmpresas } from '@/hooks/useEmpresas';

const STATUS_COLORS = {
  pendente: 'bg-warning/10 text-warning border-warning/20',
  processado: 'bg-primary/10 text-primary border-primary/20',
  repassado: 'bg-success/10 text-success border-success/20',
  erro: 'bg-destructive/10 text-destructive border-destructive/20',
};

export function SplitPaymentPanel() {
  const [empresaId, setEmpresaId] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [valorSimulacao, setValorSimulacao] = useState(10000);

  const { data: empresas = [] } = useAllEmpresas();
  const { transacoes, estatisticas, calcularSplit, registrarTransacao, confirmarProcessamento } =
    useSplitPayment(empresaId || undefined);

  const simulacao = calcularSplit(valorSimulacao);

  const handleRegistrar = () => {
    if (!empresaId) return;
    registrarTransacao.mutate({ empresaId, valorTotal: valorSimulacao });
    setDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Cronograma Split Payment — aguardando ato conjunto (LC 214/2025 art. 48, §§8º) */}
      <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/30">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <Clock className="h-5 w-5" />
            Split Payment — Aguardando Ato Conjunto (LC 214/2025)
          </CardTitle>
          <CardDescription className="text-amber-700 dark:text-amber-400">
            O recolhimento fracionado automático só entra em vigor após ato conjunto do Comitê
            Gestor do IBS, RFB e Banco Central. Até lá, nenhuma retenção é devida.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md border border-amber-200 bg-white dark:bg-amber-900/20 p-3">
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">
                Piloto voluntário
              </p>
              <p className="font-mono font-bold text-sm">15/10/2026</p>
              <p className="text-xs text-muted-foreground mt-1">
                Plataformas de pagamento que aderirem voluntariamente.
              </p>
            </div>
            <div className="rounded-md border border-amber-200 bg-white dark:bg-amber-900/20 p-3">
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">
                Entrada em vigor (previsão)
              </p>
              <p className="font-mono font-bold text-sm">2º sem. 2027</p>
              <p className="text-xs text-muted-foreground mt-1">
                Obrigatório para instituições de pagamento; facultativo B2B
              </p>
            </div>
            <div className="rounded-md border border-amber-200 bg-white dark:bg-amber-900/20 p-3">
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">
                Status hoje
              </p>
              <p className="font-bold text-sm text-amber-700">⏳ Aguardando ato conjunto</p>
              <p className="text-xs text-muted-foreground mt-1">
                LC 214/2025 art. 48, §§8º; Res. CGIBS a publicar
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Split className="h-5 w-5" />
            Split Payment - LC 214/2025
          </CardTitle>
          <CardDescription>
            Recolhimento fracionado automático de IBS/CBS no momento do pagamento
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-2 min-w-48">
              <Label>Empresa</Label>
              <Select value={empresaId} onValueChange={setEmpresaId}>
                <SelectTrigger aria-label="Empresa">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button disabled={!empresaId}>
                  <Plus className="h-4 w-4 mr-2" />
                  Simular Split Payment
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Simular Split Payment</DialogTitle>
                  <DialogDescription>
                    Calcule a divisão de tributos para uma transação
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Valor da Operação</Label>
                    <Input
                      aria-label="Valor da Operação"
                      type="number"
                      value={valorSimulacao}
                      onChange={(e) => setValorSimulacao(Number(e.target.value))}
                      min={0}
                      step={100}
                    />
                  </div>

                  <div className="p-4 bg-muted rounded-lg space-y-3">
                    <div className="flex justify-between">
                      <span>Valor Total:</span>
                      <span className="font-bold">{formatCurrency(simulacao.valorTotal)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-sm">
                      <span>CBS projetado ({(simulacao.aliquotas.cbs * 100).toFixed(2)}%):</span>
                      <span className="text-primary">{formatCurrency(simulacao.cbsRetido)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>IBS projetado ({(simulacao.aliquotas.ibs * 100).toFixed(2)}%):</span>
                      <span className="text-success">{formatCurrency(simulacao.ibsRetido)}</span>
                    </div>
                    {simulacao.isRetido > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>IS projetado:</span>
                        <span className="text-warning">{formatCurrency(simulacao.isRetido)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-medium">
                      <span>Total projetado:</span>
                      <span className="text-destructive">
                        {formatCurrency(simulacao.totalRetido)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-lg">
                      <span>Valor Líquido Vendedor:</span>
                      <span className="text-primary">{formatCurrency(simulacao.valorLiquido)}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-primary/5 rounded-lg text-sm">
                    <p className="font-medium">Como funciona:</p>
                    <ul className="mt-2 space-y-1 text-muted-foreground">
                      <li>• O adquirente (pagador) retém os tributos</li>
                      <li>• CBS vai direto para a conta do Tesouro Federal</li>
                      <li>• IBS vai para a conta do Comitê Gestor</li>
                      <li>• Vendedor recebe o valor líquido</li>
                    </ul>
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>
                    Fechar
                  </Button>
                  <Button onClick={handleRegistrar}>Registrar simulação</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      {empresaId && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <CreditCard className="h-8 w-8 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">Total Transações</p>
                    <p className="text-2xl font-bold">{estatisticas.totalTransacoes}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <DollarSign className="h-8 w-8 text-success" />
                  <div>
                    <p className="text-sm text-muted-foreground">Volume Operado</p>
                    <p className="text-2xl font-bold">
                      {formatCurrency(estatisticas.valorTotalOperacoes)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <Calculator className="h-8 w-8 text-destructive" />
                  <div>
                    <p className="text-sm text-muted-foreground">Tributos projetados</p>
                    <p className="text-2xl font-bold">
                      {formatCurrency(estatisticas.totalTributosRetidos)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <Clock className="h-8 w-8 text-warning" />
                  <div>
                    <p className="text-sm text-muted-foreground">Pendentes</p>
                    <p className="text-2xl font-bold">{estatisticas.pendentes}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Transações Split Payment</CardTitle>
            </CardHeader>
            <CardContent>
              {transacoes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Split className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Nenhuma transação registrada</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Documento</TableHead>
                      <TableHead className="text-right">Valor Total</TableHead>
                      <TableHead className="text-right">CBS</TableHead>
                      <TableHead className="text-right">IBS</TableHead>
                      <TableHead className="text-right">Líquido</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transacoes.map((transacao) => (
                      <TableRow key={transacao.id}>
                        <TableCell className="font-mono text-sm">
                          {transacao.documento_numero || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(transacao.valor_operacao)}
                        </TableCell>
                        <TableCell className="text-right text-primary">
                          {formatCurrency(transacao.cbs_retido)}
                        </TableCell>
                        <TableCell className="text-right text-success">
                          {formatCurrency(transacao.ibs_retido)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(transacao.valor_liquido)}
                        </TableCell>
                        <TableCell>
                          {format(parseISO(transacao.created_at), 'dd/MM/yyyy')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              STATUS_COLORS[transacao.status as keyof typeof STATUS_COLORS]
                            }
                          >
                            {transacao.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {transacao.status === 'pendente' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => confirmarProcessamento.mutate(transacao.id)}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Processar
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default SplitPaymentPanel;
