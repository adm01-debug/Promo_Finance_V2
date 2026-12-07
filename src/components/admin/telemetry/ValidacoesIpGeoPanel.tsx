import { useMemo } from 'react';
import { Globe2, RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AMOSTRA, useValidacoesIpGeo } from '@/hooks/useValidacoesIpGeo';

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function topPor<T>(itens: T[], chave: (i: T) => string, n: number): [string, number][] {
  const mapa = new Map<string, number>();
  for (const i of itens) mapa.set(chave(i), (mapa.get(chave(i)) ?? 0) + 1);
  return [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

export function ValidacoesIpGeoPanel() {
  const { eventos, total24h, totalBloqueios, isLoading, error, refetch } = useValidacoesIpGeo();

  const porPais = useMemo(() => topPor(eventos, (e) => e.pais ?? 'sem país', 6), [eventos]);
  const porIp = useMemo(() => topPor(eventos, (e) => e.ip, 6), [eventos]);
  const negados = useMemo(() => eventos.filter((e) => e.success === false).slice(0, 10), [eventos]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe2 className="h-4 w-4" aria-hidden />
            Validações de IP e país no login
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Cada tentativa de login passa por uma checagem de IP/país. Os eventos são anteriores ao
            login, então não identificam o usuário — só IP, país e fonte da consulta. Retenção de 90
            dias.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          aria-label="Atualizar validações de IP"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler as validações de IP: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && eventos.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma validação registrada.</p>
        )}

        {!isLoading && !error && eventos.length > 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Kpi rotulo="Validações (24 h)" valor={total24h.toLocaleString('pt-BR')} />
              <Kpi
                rotulo="Bloqueios (90 dias)"
                valor={totalBloqueios.toLocaleString('pt-BR')}
                destaque={totalBloqueios > 0}
              />
              <Kpi
                rotulo="IPs distintos na amostra"
                valor={String(new Set(eventos.map((e) => e.ip)).size)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Países e IPs abaixo consideram as últimas {AMOSTRA} validações.
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              <Ranking titulo="Países" linhas={porPais} total={eventos.length} />
              <Ranking titulo="IPs mais frequentes" linhas={porIp} total={eventos.length} mono />
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-medium">Últimos bloqueios na amostra</h3>
              {negados.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhum bloqueio entre as últimas {AMOSTRA} validações.
                </p>
              ) : (
                <ul className="divide-y rounded-md border text-sm">
                  {negados.map((e) => (
                    <li key={e.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                      <span className="font-mono text-xs">
                        {e.ip} {e.pais ? `· ${e.pais}` : ''}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {e.failure_reason ?? 'sem motivo'} ·{' '}
                        {e.created_at ? new Date(e.created_at).toLocaleString('pt-BR') : 'sem data'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Kpi({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <div className="text-xl font-semibold">
        {valor} {destaque && <Badge variant="destructive">atenção</Badge>}
      </div>
    </div>
  );
}

function Ranking({
  titulo,
  linhas,
  total,
  mono,
}: {
  titulo: string;
  linhas: [string, number][];
  total: number;
  mono?: boolean;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">{titulo}</h3>
      <ul className="divide-y rounded-md border text-sm">
        {linhas.map(([nome, n]) => (
          <li key={nome} className="flex justify-between gap-2 px-3 py-2">
            <span className={mono ? 'font-mono text-xs' : 'text-xs'}>{nome}</span>
            <span className="text-xs text-muted-foreground">
              {n} ({Math.round((n / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
