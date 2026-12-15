import { useMemo, useState } from 'react';
import { Link2, Loader2, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAcordosParcelamento } from '@/hooks/useAcordosParcelamento';
import type { AcordoParcelamento } from '@/hooks/useAcordosParcelamento.types';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { ParcelasAcordoDialog } from './ParcelasAcordoDialog';

const statusLabel: Record<AcordoParcelamento['status'], string> = {
  ativo: 'Ativo',
  quitado: 'Quitado',
  cancelado: 'Cancelado',
  inadimplente: 'Inadimplente',
};

const statusVariant: Record<
  AcordoParcelamento['status'],
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  ativo: 'secondary',
  quitado: 'default',
  cancelado: 'outline',
  inadimplente: 'destructive',
};

/**
 * Etapa 149: o acordo era criado e ficava sem acompanhamento na tela — a
 * listagem usa o `acordos` que o hook já carregava e o diálogo de parcelas
 * dá o caminho para quitar parcela ou desfazer o acordo.
 */
export function AcordosAtivosPanel() {
  const { acordos, isLoading } = useAcordosParcelamento();
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<AcordoParcelamento | null>(null);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return acordos;
    return acordos.filter(
      (a) =>
        a.cliente_nome.toLowerCase().includes(termo) ||
        a.numero_acordo.toLowerCase().includes(termo)
    );
  }, [acordos, busca]);

  return (
    <Card className="border-none bg-background/20 shadow-xl ring-1 ring-line-2 rounded-[2.5rem] backdrop-blur-3xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-primary" />
          Acordos e parcelas
        </CardTitle>
        <CardDescription>
          Acompanhe os acordos criados, quite parcelas e desfaça acordos lançados por engano.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por cliente ou número do acordo"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : filtrados.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {acordos.length === 0
              ? 'Nenhum acordo registrado ainda.'
              : 'Nenhum acordo encontrado para a busca.'}
          </p>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {filtrados.map((acordo) => (
              <div
                key={acordo.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {acordo.cliente_nome} · {acordo.numero_acordo}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatCurrency(acordo.valor_total_acordo)} em {acordo.numero_parcelas}x · 1º
                    venc. {formatDate(acordo.data_primeiro_vencimento)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusVariant[acordo.status]}>{statusLabel[acordo.status]}</Badge>
                  <Button size="sm" variant="outline" onClick={() => setSelecionado(acordo)}>
                    Ver parcelas
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <ParcelasAcordoDialog
        acordo={selecionado}
        open={!!selecionado}
        onOpenChange={(aberto) => !aberto && setSelecionado(null)}
      />
    </Card>
  );
}
