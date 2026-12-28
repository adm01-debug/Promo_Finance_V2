import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDivergenciasConciliacao } from '@/hooks/useDivergenciasConciliacao';
import { useConciliacaoAudit } from '@/hooks/useConciliacaoAudit';
import { AlertTriangle, CheckCircle, ShieldCheck, Loader2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';

export function DivergenciasConciliacaoPanel({ empresaId }: { empresaId?: string }) {
  const { divergencias, isLoading, resolverDivergencia } = useDivergenciasConciliacao();
  const { runAudit } = useConciliacaoAudit(empresaId);
  const [isAuditing, setIsAuditing] = useState(false);
  const [justificativas, setJustificativas] = useState<Record<string, string>>({});

  const handleRunAudit = async () => {
    setIsAuditing(true);
    await runAudit.mutateAsync();
    setIsAuditing(false);
  };

  if (isLoading) return <div className="p-8 text-center">Carregando divergências...</div>;

  const pendentes = divergencias.filter((d) => !d.resolvida);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-destructive/5 border-destructive/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-destructive">Pendentes</p>
              <p className="text-2xl font-bold">{pendentes.length}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-destructive opacity-50" />
          </CardContent>
        </Card>

        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Auditoria Preventiva</p>
              <Button
                variant="link"
                className="h-auto p-0 text-xs font-black uppercase text-primary/70 hover:text-primary"
                onClick={handleRunAudit}
                disabled={isAuditing}
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin mr-1" /> Executando...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3 w-3 mr-1" /> Executar Auditoria Agora
                  </>
                )}
              </Button>
            </div>
            <ShieldCheck className="h-8 w-8 text-primary opacity-50" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Audit de Divergências</CardTitle>
          <Badge
            variant="outline"
            className="font-mono text-[10px] uppercase tracking-widest opacity-60"
          >
            Real-Time Monitoring
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {divergencias.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Nenhuma divergência encontrada.
            </div>
          ) : (
            divergencias.map((d) => (
              <div
                key={d.id}
                className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/30 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={d.resolvida ? 'default' : 'destructive'}>
                      {d.resolvida ? 'Resolvida' : 'Pendente'}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {formatDate(d.created_at)}
                    </span>
                  </div>
                  <p className="font-medium">{d.descricao}</p>
                  {d.recomendacao && (
                    <p className="text-sm text-muted-foreground">{d.recomendacao}</p>
                  )}
                  {d.valor_divergencia != null && d.valor_divergencia !== 0 && (
                    <p className="text-sm font-semibold">
                      Diferença:{' '}
                      <span
                        className={d.valor_divergencia > 0 ? 'text-success' : 'text-destructive'}
                      >
                        {formatCurrency(d.valor_divergencia)}
                      </span>
                    </p>
                  )}
                </div>
                {!d.resolvida && (
                  <div className="flex flex-col gap-2 w-64 shrink-0">
                    <Input
                      placeholder="Justificativa (opcional)"
                      value={justificativas[d.id] ?? ''}
                      onChange={(e) =>
                        setJustificativas((prev) => ({ ...prev, [d.id]: e.target.value }))
                      }
                      className="h-8 text-xs"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={resolverDivergencia.isPending}
                        onClick={() =>
                          resolverDivergencia.mutate({
                            id: d.id,
                            decisao: 'aceito',
                            justificativa: justificativas[d.id],
                          })
                        }
                      >
                        Aceitar
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={resolverDivergencia.isPending}
                        onClick={() =>
                          resolverDivergencia.mutate({
                            id: d.id,
                            decisao: 'corrigido',
                            justificativa: justificativas[d.id],
                          })
                        }
                      >
                        Revisar
                      </Button>
                    </div>
                  </div>
                )}
                {d.resolvida && (
                  <div className="text-right space-y-1">
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle className="h-3 w-3" /> Resolvida
                    </Badge>
                    {d.resolvida_em && (
                      <p className="text-xs text-muted-foreground">
                        em {formatDate(d.resolvida_em)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
