/** O que chegou pelo barramento e o Finance não conseguiu tratar. */
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Inbox, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useReprocessarEntrada, type ErroEntrada } from '@/hooks/admin/useBarramento';
import { fmtData, mensagemDoErro } from './barramentoUi';

export interface EntradaErrosBarramentoProps {
  erros: ErroEntrada[];
  carregando: boolean;
  verResolvidos: boolean;
  onVerResolvidos: (v: boolean) => void;
}

export function EntradaErrosBarramento({
  erros,
  carregando,
  verResolvidos,
  onVerResolvidos,
}: EntradaErrosBarramentoProps) {
  const reprocessar = useReprocessarEntrada();

  async function onReprocessar(eventoId: string) {
    try {
      const ok = await reprocessar.mutateAsync(eventoId);
      if (ok) toast.success('Evento reprocessado.');
      else toast.info('O evento não foi reprocessado: já estava processado ou falhou de novo.');
    } catch (erro) {
      toast.error(mensagemDoErro(erro, 'Não foi possível reprocessar o evento.'));
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Inbox className="h-4 w-4" /> Entrada que falhou
        </CardTitle>
        <div className="flex items-center gap-2 text-sm">
          <Switch
            id="barramento-resolvidos"
            checked={verResolvidos}
            onCheckedChange={onVerResolvidos}
          />
          <Label htmlFor="barramento-resolvidos">Incluir resolvidos</Label>
        </div>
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
                  <th className="py-2">Erro</th>
                  <th className="py-2">Tent.</th>
                  <th className="py-2">Último</th>
                  <th className="py-2">Resolvido</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {erros.map((x) => (
                  <tr key={x.evento_id} className="border-b last:border-0">
                    <td className="py-2 font-medium">{x.tipo}</td>
                    <td className="py-2">{x.origem ?? '—'}</td>
                    <td className="max-w-[320px] truncate py-2" title={x.erro}>
                      {x.erro}
                    </td>
                    <td className="py-2">{x.tentativas}</td>
                    <td className="py-2 whitespace-nowrap">{fmtData(x.ultimo_em)}</td>
                    <td className="py-2 whitespace-nowrap">{fmtData(x.resolvido_em)}</td>
                    <td className="py-2">
                      {!x.resolvido_em && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reprocessar.isPending}
                          onClick={() => onReprocessar(x.evento_id)}
                        >
                          <RotateCcw className="mr-1 h-3 w-3" /> Reprocessar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {erros.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-4 text-center text-muted-foreground">
                      Nada falhou na entrada.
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
