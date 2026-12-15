import { ShieldAlert, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useRiscoCreditoCliente } from '@/hooks/useRiscoCreditoCliente';

const FAIXA_LABEL: Record<string, string> = {
  BAIXO: 'Risco baixo',
  MEDIO: 'Risco médio',
  ALTO: 'Risco alto',
};

const FAIXA_CLASS: Record<string, string> = {
  BAIXO: 'bg-success/10 text-success border-success/20',
  MEDIO: 'bg-warning/10 text-warning border-warning/20',
  ALTO: 'bg-destructive/10 text-destructive border-destructive/20',
};

const formatDataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

interface RiscoCreditoCardProps {
  clienteId: string;
  open?: boolean;
}

export function RiscoCreditoCard({ clienteId, open = true }: RiscoCreditoCardProps) {
  const { hasRole } = useAuth();
  // A edge asaas-proxy só aceita admin/financeiro; a leitura (RLS) é de qualquer
  // usuário da empresa, então só o botão é restrito.
  const podeAnalisar = hasRole(['admin', 'financeiro']);
  const { analises, isLoading, isError, analisar, isAnalisando } = useRiscoCreditoCliente(
    clienteId,
    open
  );
  const atual = analises[0];
  const anteriores = analises.slice(1);

  return (
    <Card className="bg-card/50" data-testid="risco-credito-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-muted-foreground" />
            Risco de crédito
          </span>
          {podeAnalisar && (
            <Button size="sm" variant="outline" onClick={analisar} disabled={isAnalisando}>
              <Sparkles className="h-3.5 w-3.5 mr-1" />
              {isAnalisando ? 'Analisando...' : atual ? 'Reanalisar' : 'Analisar'}
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : isError ? (
          <p className="text-destructive">Não foi possível carregar a análise de risco.</p>
        ) : !atual ? (
          <p className="text-muted-foreground">
            Nenhuma análise de risco registrada para este cliente.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-semibold tabular-nums">
                {atual.score_risco}
                <span className="text-xs font-normal text-muted-foreground"> / 1000</span>
              </span>
              <Badge className={FAIXA_CLASS[atual.faixa_risco] ?? 'bg-muted text-muted-foreground'}>
                {FAIXA_LABEL[atual.faixa_risco] ?? atual.faixa_risco}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Analisado em {formatDataHora(atual.created_at)}
              </span>
            </div>
            {atual.recomendacao && <p>{atual.recomendacao}</p>}
            {anteriores.length > 0 && (
              <ul className="space-y-1 border-t pt-2 text-xs text-muted-foreground">
                {anteriores.map((a) => (
                  <li key={a.id} className="flex justify-between gap-2">
                    <span>{formatDataHora(a.created_at)}</span>
                    <span className="tabular-nums">
                      {a.score_risco} · {FAIXA_LABEL[a.faixa_risco] ?? a.faixa_risco}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
