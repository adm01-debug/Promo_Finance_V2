/**
 * Painel "Saúde e segurança do banco": executa os gates 25..35 (mesmos
 * critérios do CI) e lista os achados por severidade, com recomendação,
 * contagem por gate e comparação com a última execução feita neste navegador.
 */
import { useMemo, useState } from 'react';
import { Database, RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useDbGates } from '@/hooks/useDbGates';
import {
  GATES,
  ROTULO_SEVERIDADE,
  classificarSeveridade,
  contarPorSeveridade,
  ordenarAchados,
  recomendacaoDoAchado,
  type GateId,
  type Severidade,
} from '@/lib/db-gates';

const VARIANTE: Record<Severidade, 'destructive' | 'warning' | 'info' | 'secondary'> = {
  critica: 'destructive',
  alta: 'warning',
  media: 'info',
  baixa: 'secondary',
};

function textoDelta(delta: number | null | undefined): string | null {
  if (delta === null || delta === undefined) return null;
  if (delta === 0) return 'sem mudança';
  return delta > 0 ? `+${delta} desde a última execução` : `${delta} desde a última execução`;
}

export function DbGatesPanel() {
  // Papel GLOBAL (user_roles): é o mesmo que has_role(auth.uid(),'admin') nas RPCs.
  const { role } = useAuth();
  const { data, isLoading, isFetching, isError, error, refetch } = useDbGates(role === 'admin');
  const [filtro, setFiltro] = useState<GateId | 'todos'>('todos');

  const todos = useMemo(
    () => ordenarAchados((data?.resultados ?? []).flatMap((r) => r.achados)),
    [data]
  );
  const porSeveridade = useMemo(() => contarPorSeveridade(todos), [todos]);
  const visiveis = filtro === 'todos' ? todos : todos.filter((a) => a.gate === filtro);
  const gatesComErro = (data?.resultados ?? []).filter((r) => r.erro !== null);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4" aria-hidden />
            Saúde e segurança do banco
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Executa os gates de segurança do banco (os mesmos que o CI usa) e lista o que precisa de
            correção, do mais grave ao menos grave.
            {data?.anterior
              ? ` Execução anterior neste navegador: ${new Date(data.anterior.executadoEm).toLocaleString('pt-BR')}.`
              : ' Primeira execução neste navegador: ainda não há comparação.'}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void refetch()}
          disabled={isFetching || role !== 'admin'}
          aria-label="Executar gates do banco"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} aria-hidden />
          Executar gates
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-40 w-full" />}

        {isError && (
          <p className="text-sm text-destructive">
            Falha ao executar os gates:{' '}
            {error instanceof Error ? error.message : 'erro desconhecido'}
          </p>
        )}

        {data && (
          <>
            <p className="text-xs text-muted-foreground">
              Executado em {new Date(data.executadoEm).toLocaleString('pt-BR')}
            </p>

            <div className="flex flex-wrap gap-2" aria-label="Achados por severidade">
              {(Object.keys(porSeveridade) as Severidade[]).map((s) => (
                <Badge key={s} variant={VARIANTE[s]}>
                  {ROTULO_SEVERIDADE[s]}: {porSeveridade[s]}
                </Badge>
              ))}
            </div>

            {gatesComErro.map((r) => (
              <p key={r.gate} className="text-sm text-destructive">
                Gate {r.gate} não executou: {r.erro}
              </p>
            ))}

            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar por gate"
            >
              <Button
                size="sm"
                variant={filtro === 'todos' ? 'default' : 'outline'}
                onClick={() => setFiltro('todos')}
              >
                Todos ({todos.length})
              </Button>
              {GATES.map((g) => {
                const n = data.contagens[g.id];
                return (
                  <Button
                    key={g.id}
                    size="sm"
                    variant={filtro === g.id ? 'default' : 'outline'}
                    onClick={() => setFiltro(g.id)}
                    title={g.titulo}
                  >
                    Gate {g.id} ({n === null || n === undefined ? 'erro' : n})
                  </Button>
                );
              })}
            </div>

            {filtro !== 'todos' && (
              <div className="rounded-md border bg-muted/30 p-3 text-xs">
                <p className="font-medium">{GATES.find((g) => g.id === filtro)?.titulo}</p>
                <p className="text-muted-foreground">
                  {GATES.find((g) => g.id === filtro)?.descricao}
                </p>
                {textoDelta(data.delta[filtro]) && (
                  <p className="mt-1 text-muted-foreground">{textoDelta(data.delta[filtro])}</p>
                )}
              </div>
            )}

            {visiveis.length === 0 && gatesComErro.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhum achado {filtro === 'todos' ? 'nos gates executados' : `no gate ${filtro}`}.
              </p>
            )}

            {visiveis.length > 0 && (
              <ul className="divide-y rounded-md border text-sm">
                {visiveis.map((a) => {
                  const sev = classificarSeveridade(a);
                  return (
                    <li
                      key={`${a.gate}-${a.objeto}-${a.detalhe ?? ''}`}
                      className="space-y-1 px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={VARIANTE[sev]}>{ROTULO_SEVERIDADE[sev]}</Badge>
                        <span className="text-xs text-muted-foreground">Gate {a.gate}</span>
                        <span className="font-mono text-xs">{a.objeto}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[a.detalhe, a.extra, a.motivo].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-xs">Recomendação: {recomendacaoDoAchado(a)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
