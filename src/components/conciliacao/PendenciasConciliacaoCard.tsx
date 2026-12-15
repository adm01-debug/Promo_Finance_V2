import { AlertTriangle, BellRing, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { papelEfetivo } from '@/lib/papel-efetivo';
import {
  DIAS_PENDENCIA_CONCILIACAO,
  useAlertasPendenciaConciliacaoAbertos,
  useGerarAlertasPendenciaConciliacao,
  usePendenciasConciliacaoAntigas,
} from '@/hooks/useAlertasPendenciaConciliacao';

/**
 * Pendências antigas de conciliação (regra de negócio que estava só no banco,
 * sem porta de entrada): mostra quantas transações passaram do prazo, quantos
 * alertas já estão abertos e deixa admin ou financeiro rodar a geração
 * agora, sem esperar o cron das 08:20 UTC.
 */
export function PendenciasConciliacaoCard() {
  const { role, roleAtual, currentEmpresaId } = useAuth();
  const papel = papelEfetivo(role, roleAtual, currentEmpresaId);
  const podeGerar = papel === 'admin' || papel === 'financeiro';

  const { data: pendentes = 0, isLoading } = usePendenciasConciliacaoAntigas();
  const { data: alertasAbertos = 0 } = useAlertasPendenciaConciliacaoAbertos();
  const gerar = useGerarAlertasPendenciaConciliacao();

  if (isLoading || pendentes === 0) return null;

  return (
    <Card className="border-warning/40 bg-warning/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4 text-warning" />
          Pendências antigas de conciliação
          <Badge variant="outline" className="ml-1">
            {pendentes}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {pendentes === 1
            ? `1 transação importada está sem conciliar há mais de ${DIAS_PENDENCIA_CONCILIACAO} dias`
            : `${pendentes} transações importadas estão sem conciliar há mais de ${DIAS_PENDENCIA_CONCILIACAO} dias`}
          {alertasAbertos > 0
            ? ` · ${alertasAbertos} alerta(s) já aberto(s) para a equipe`
            : ' · ninguém foi avisado ainda'}
          .
        </p>
        {podeGerar && (
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={gerar.isPending}
            onClick={() => gerar.mutate(DIAS_PENDENCIA_CONCILIACAO)}
          >
            {gerar.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <BellRing className="mr-2 h-4 w-4" />
            )}
            Avisar a equipe agora
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
