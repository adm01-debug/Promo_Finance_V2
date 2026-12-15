import { AlertTriangle, BarChart3, CheckCircle2, Clock, Percent, Receipt } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAsaasPaymentStats } from '@/hooks/useAsaasEstatisticas';
import { calcularTaxas, formatarPercentual } from '@/lib/asaas/estatisticas';
import { formatCurrency, formatDate } from '@/lib/formatters';

interface Props {
  empresaId: string;
}

/** Estatísticas de cobranças calculadas no servidor (`get_asaas_payment_stats`). */
export function AsaasEstatisticasCards({ empresaId }: Props) {
  const { data, isLoading, isError, error } = useAsaasPaymentStats(empresaId);

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="error">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível carregar as estatísticas de cobranças</AlertTitle>
        <AlertDescription>
          {error instanceof Error ? error.message : 'Tente novamente em instantes.'}
        </AlertDescription>
      </Alert>
    );
  }

  if (data.totalPagamentos === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-sm text-muted-foreground">
          <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Ainda não há cobranças para calcular estatísticas.
        </CardContent>
      </Card>
    );
  }

  const taxas = calcularTaxas(data);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          Estatísticas de cobranças
        </CardTitle>
        <CardDescription>
          {data.totalPagamentos} cobranças no total
          {taxas.baseCobrancas !== data.totalPagamentos
            ? ` (${taxas.baseCobrancas} sem as canceladas, base das taxas)`
            : ''}
          {data.geradoEm ? ` · atualizado em ${formatDate(data.geradoEm)}` : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Indicador
            icon={<Percent className="h-4 w-4 text-primary" />}
            titulo="Taxa de pagamento"
            valor={formatarPercentual(taxas.taxaPagamento)}
            detalhe={`${data.qtdPago} de ${taxas.baseCobrancas} cobranças · ${formatarPercentual(taxas.taxaPagamentoValor)} do valor`}
          />
          <Indicador
            icon={<CheckCircle2 className="h-4 w-4 text-success" />}
            titulo="Pago"
            valor={formatCurrency(data.totalPago)}
            detalhe={`Líquido ${formatCurrency(data.valorLiquidoRecebido)} · ticket médio ${formatCurrency(data.ticketMedioPago)}`}
          />
          <Indicador
            icon={<Clock className="h-4 w-4 text-warning" />}
            titulo="Pendente"
            valor={formatCurrency(data.totalPendente)}
            detalhe={`${data.qtdPendente} cobranças${
              data.proximoVencimento ? ` · próximo vence ${formatDate(data.proximoVencimento)}` : ''
            }`}
          />
          <Indicador
            icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
            titulo="Vencido"
            valor={formatCurrency(data.totalVencido)}
            detalhe={`${data.qtdVencido} cobranças · inadimplência ${formatarPercentual(taxas.taxaInadimplencia)}`}
          />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Receipt className="h-3 w-3" />
            Canceladas: {data.qtdCancelado} ({formatCurrency(data.totalCancelado)})
          </span>
          <span>Reembolsado: {formatCurrency(data.totalReembolsado)}</span>
          <span>Tarifas retidas: {formatCurrency(taxas.tarifasRetidas)}</span>
          {data.ultimoRecebimento && (
            <span>Último recebimento: {formatDate(data.ultimoRecebimento)}</span>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

function Indicador({
  icon,
  titulo,
  valor,
  detalhe,
}: {
  icon: React.ReactNode;
  titulo: string;
  valor: string;
  detalhe: string;
}) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-sm text-muted-foreground">{titulo}</span>
      </div>
      <p className="text-2xl font-bold mt-1">{valor}</p>
      <p className="text-xs text-muted-foreground">{detalhe}</p>
    </div>
  );
}
