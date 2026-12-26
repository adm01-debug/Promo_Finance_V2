import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { QueryErrorState } from '@/components/ui/query-boundary';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useFluxoCaixaDiario } from '@/hooks/useViews';
import { useAuth } from '@/hooks/useAuth';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';

const LIMITE_DIAS = 30;

export function RealizadoDiario() {
  const { currentEmpresaId } = useAuth();
  const consulta = useFluxoCaixaDiario(currentEmpresaId ?? undefined);
  // A view vem em ordem crescente; a tela mostra os mais recentes primeiro.
  const dias = [...(consulta.data ?? [])].reverse().slice(0, LIMITE_DIAS);

  if (consulta.error) {
    return (
      <QueryErrorState queries={consulta} title="Não foi possível carregar o realizado do caixa" />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Realizado dia a dia</CardTitle>
        <CardDescription>
          O que entrou e saiu nos últimos {LIMITE_DIAS} dias com movimentação
        </CardDescription>
      </CardHeader>
      <CardContent>
        {consulta.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : dias.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma movimentação realizada nesta empresa.
          </p>
        ) : (
          <div className="max-h-96 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dia</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Saídas</TableHead>
                  <TableHead className="text-right">Resultado do dia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dias.map((d) => (
                  <TableRow key={d.dia}>
                    <TableCell>{formatDate(d.dia)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(Number(d.entradas_reais ?? 0))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(Number(d.saidas_reais ?? 0))}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-medium tabular-nums',
                        Number(d.saldo_final ?? 0) < 0 && 'text-destructive'
                      )}
                    >
                      {formatCurrency(Number(d.saldo_final ?? 0))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
