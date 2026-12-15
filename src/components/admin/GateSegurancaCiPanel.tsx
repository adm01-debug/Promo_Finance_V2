import { useMemo } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useGateSegurancaCi, type EventoGateCi } from '@/hooks/useGateSegurancaCi';

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function inconclusivo(e: EventoGateCi): boolean {
  return e.observed_status != null && e.observed_status >= 500;
}

export function GateSegurancaCiPanel() {
  const { eventos, isLoading, error, refetch } = useGateSegurancaCi();

  const porExecucao = useMemo(() => {
    const mapa = new Map<string, EventoGateCi[]>();
    for (const e of eventos) {
      const chave = e.workflow_run_url ?? e.created_at;
      mapa.set(chave, [...(mapa.get(chave) ?? []), e]);
    }
    return [...mapa.entries()];
  }, [eventos]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4" aria-hidden />
            Gate de privilégios de RPC (CI)
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            A cada PR o CI chama funções sensíveis como anônimo e como logado esperando bloqueio. O
            histórico guarda só as divergências; sem linhas, o gate está limpo. Resposta 5xx
            significa que o gateway não respondeu: resultado inconclusivo, não prova de vazamento.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          aria-label="Atualizar gate de privilégios"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-32 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler o gate de privilégios: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && eventos.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma divergência registrada pelo CI. O gate de privilégios está limpo.
          </p>
        )}

        {!isLoading &&
          !error &&
          porExecucao.map(([chave, linhas]) => (
            <section key={chave} className="space-y-2">
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {new Date(linhas[0].created_at).toLocaleString('pt-BR')}
                <Badge variant="secondary">{linhas.length} divergência(s)</Badge>
                {linhas[0].git_sha && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {linhas[0].git_sha.slice(0, 7)}
                  </span>
                )}
                {linhas[0].workflow_run_url && (
                  <a
                    href={linhas[0].workflow_run_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary underline"
                  >
                    execução no GitHub
                  </a>
                )}
              </h3>
              <ul className="divide-y rounded-md border text-sm">
                {linhas.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <span className="font-mono text-xs">
                      {e.function_name}{' '}
                      <span className="text-muted-foreground">[{e.role_tested}]</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      esperado {e.expected_state} · resposta {e.observed_status ?? '—'}
                      {e.observed_code ? `/${e.observed_code}` : ''}
                      {inconclusivo(e) && <Badge variant="outline">inconclusivo</Badge>}
                      <Badge variant={e.severity === 'critical' ? 'destructive' : 'secondary'}>
                        {e.severity}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </CardContent>
    </Card>
  );
}
