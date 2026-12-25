/** Fila de saída: uma linha por (evento, destino). Sem `dados`/`ids` do envelope. */
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import {
  STATUS_ENTREGA,
  useReenfileirarEntrega,
  type EntregaBarramento,
  type StatusEntrega,
} from '@/hooks/admin/useBarramento';
import { CLASSE_BADGE, fmtData, mensagemDoErro } from './barramentoUi';

export interface FilaSaidaBarramentoProps {
  entregas: EntregaBarramento[];
  carregando: boolean;
  status: StatusEntrega | 'todos';
  onStatus: (s: StatusEntrega | 'todos') => void;
}

export function FilaSaidaBarramento({
  entregas,
  carregando,
  status,
  onStatus,
}: FilaSaidaBarramentoProps) {
  const reenfileirar = useReenfileirarEntrega();

  async function onReenfileirar(eventoId: string, destino: string) {
    try {
      await reenfileirar.mutateAsync({ eventoId, destino });
      toast.success('Entrega devolvida à fila, com as tentativas zeradas.');
    } catch (erro) {
      toast.error(mensagemDoErro(erro, 'Não foi possível reenfileirar a entrega.'));
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Fila de saída</CardTitle>
        <Select value={status} onValueChange={(v) => onStatus(v as StatusEntrega | 'todos')}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os estados</SelectItem>
            {STATUS_ENTREGA.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {carregando ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2">Tipo</th>
                  <th className="py-2">Origem</th>
                  <th className="py-2">Destino</th>
                  <th className="py-2">Estado</th>
                  <th className="py-2">Tent.</th>
                  <th className="py-2">Próxima</th>
                  <th className="py-2">Erro</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {entregas.map((e) => (
                  <tr key={`${e.evento_id}:${e.destino}`} className="border-b last:border-0">
                    <td className="py-2 font-medium">{e.tipo}</td>
                    <td className="py-2">{e.origem ?? '—'}</td>
                    <td className="py-2">{e.destino}</td>
                    <td className="py-2">
                      {e.status === 'entregue' ? (
                        <Badge variant="secondary">entregue</Badge>
                      ) : (
                        <Badge className={CLASSE_BADGE[e.status]}>{e.status}</Badge>
                      )}
                    </td>
                    <td className="py-2">{e.tentativas}</td>
                    <td className="py-2 whitespace-nowrap">{fmtData(e.proxima_tentativa_em)}</td>
                    <td className="max-w-[220px] truncate py-2" title={e.ultimo_erro ?? ''}>
                      {e.ultimo_erro ?? '—'}
                    </td>
                    <td className="py-2">
                      {(e.status === 'morto' || e.status === 'erro') && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reenfileirar.isPending}
                          onClick={() => onReenfileirar(e.evento_id, e.destino)}
                        >
                          <RotateCcw className="mr-1 h-3 w-3" /> Reenfileirar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {entregas.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-4 text-center text-muted-foreground">
                      Nenhuma entrega neste estado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
