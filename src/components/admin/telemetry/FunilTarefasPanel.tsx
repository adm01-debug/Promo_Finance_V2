import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFunilTarefas7d } from '@/hooks/useViews';
import { Filter, ListChecks } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
<<<<<<< HEAD
import { formatarDuracao } from './formatar-duracao';
=======
>>>>>>> a3c593e95 (feat(telemetria): recupera funil de tarefas-nucleo (N-157) e fila offline (UX-04))

const ROTULO_TAREFA: Record<string, string> = {
  conta_pagar_nova: 'Lançar conta a pagar',
  conta_receber_nova: 'Lançar conta a receber',
  conciliacao: 'Conciliar extrato',
  aprovacao: 'Aprovar pagamento',
};

<<<<<<< HEAD
=======
function formatarDuracao(ms: number | null): string {
  if (ms === null) return '—';
  if (ms >= 60000) return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  if (ms >= 1000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms)}ms`;
}

>>>>>>> a3c593e95 (feat(telemetria): recupera funil de tarefas-nucleo (N-157) e fila offline (UX-04))
/**
 * N-157: funil das tarefas-núcleo nos últimos 7 dias — quantas começaram,
 * quantas terminaram, taxa de conclusão e p50/p75 do tempo até concluir.
 */
export function FunilTarefasPanel() {
  const { data: funil, isLoading } = useFunilTarefas7d();

  if (isLoading) return <Skeleton className="h-[200px] w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Filter className="h-4 w-4" /> Funil de tarefas (7 dias)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!funil || funil.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Sem eventos de funil ainda — os números aparecem assim que alguém abrir um formulário de
            lançamento, a conciliação ou a fila de aprovações.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground text-left border-b">
                  <th className="py-2 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <ListChecks className="h-3.5 w-3.5" /> Tarefa
                    </span>
                  </th>
                  <th className="py-2 font-medium text-right">Iniciadas</th>
                  <th className="py-2 font-medium text-right">Concluídas</th>
                  <th className="py-2 font-medium text-right">Abandonadas</th>
                  <th className="py-2 font-medium text-right">Conclusão</th>
                  <th className="py-2 font-medium text-right">p50</th>
                  <th className="py-2 font-medium text-right">p75</th>
                </tr>
              </thead>
              <tbody>
                {funil.map((linha) => (
                  <tr key={linha.tarefa} className="border-b last:border-0">
                    <td className="py-2">{ROTULO_TAREFA[linha.tarefa] ?? linha.tarefa}</td>
                    <td className="py-2 text-right tabular-nums">{linha.iniciadas}</td>
                    <td className="py-2 text-right tabular-nums">{linha.concluidas}</td>
                    <td className="py-2 text-right tabular-nums">{linha.abandonadas}</td>
                    <td className="py-2 text-right">
                      <Badge
                        variant={
                          linha.taxaConclusao >= 70
                            ? 'outline'
                            : linha.taxaConclusao >= 40
                              ? 'secondary'
                              : 'destructive'
                        }
                        className="text-[10px] px-1 h-4 tabular-nums"
                      >
                        {Math.round(linha.taxaConclusao)}%
                      </Badge>
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatarDuracao(linha.p50Ms)}</td>
                    <td className="py-2 text-right tabular-nums">{formatarDuracao(linha.p75Ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
