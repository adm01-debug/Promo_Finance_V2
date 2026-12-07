import { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsolamentoTenant, type GateIsolamento } from '@/hooks/useIsolamentoTenant';

const GRUPOS: { gate: GateIsolamento; titulo: string; explicacao: string }[] = [
  {
    gate: 'policy_sem_empresa',
    titulo: 'Policies sem vínculo de empresa',
    explicacao:
      'Regra de acesso que só confere o papel (has_role) em tabela que tem empresa: quem tem o papel enxerga todas as empresas.',
  },
  {
    gate: 'rpc_sem_escopo',
    titulo: 'Funções que leem tabelas de empresa sem filtrar a empresa',
    explicacao:
      'Função com privilégio elevado, liberada para usuários logados, que lê tabela com empresa_id sem checar a empresa do chamador.',
  },
  {
    gate: 'tabela_sem_indice',
    titulo: 'Tabelas com RLS por empresa sem índice de empresa',
    explicacao:
      'Sem índice começando por empresa_id, cada consulta de uma empresa varre a tabela inteira.',
  },
];

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

export function IsolamentoTenantPanel() {
  const { achados, isLoading, error, refetch } = useIsolamentoTenant();
  const [filtro, setFiltro] = useState<GateIsolamento | 'todos'>('todos');

  const contagem = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const a of achados) mapa[a.gate] = (mapa[a.gate] ?? 0) + 1;
    return mapa;
  }, [achados]);

  const grupos = GRUPOS.filter((g) => filtro === 'todos' || filtro === g.gate);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" aria-hidden />
            Isolamento entre empresas
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Verificação ao vivo do banco: pontos onde uma empresa pode enxergar dados de outra ou
            consultas que não escalam por empresa. Lista vazia = tudo corrigido.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          aria-label="Atualizar isolamento entre empresas"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler o isolamento entre empresas: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && achados.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum furo de isolamento encontrado pelos gates 25, 29 e 31.
          </p>
        )}

        {!isLoading && !error && achados.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar">
              <Button
                size="sm"
                variant={filtro === 'todos' ? 'default' : 'outline'}
                onClick={() => setFiltro('todos')}
              >
                Todos ({achados.length})
              </Button>
              {GRUPOS.map((g) => (
                <Button
                  key={g.gate}
                  size="sm"
                  variant={filtro === g.gate ? 'default' : 'outline'}
                  onClick={() => setFiltro(g.gate)}
                >
                  {g.titulo.split(' ')[0]} ({contagem[g.gate] ?? 0})
                </Button>
              ))}
            </div>

            {grupos.map((g) => {
              const itens = achados.filter((a) => a.gate === g.gate);
              if (itens.length === 0) return null;
              return (
                <section key={g.gate} className="space-y-2">
                  <h3 className="text-sm font-medium">
                    {g.titulo} <Badge variant="secondary">{itens.length}</Badge>
                  </h3>
                  <p className="text-xs text-muted-foreground">{g.explicacao}</p>
                  <ul className="divide-y rounded-md border text-sm">
                    {itens.map((a) => (
                      <li
                        key={`${a.gate}-${a.objeto}-${a.detalhe}`}
                        className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
                      >
                        <span className="font-mono text-xs">{a.objeto}</span>
                        <span className="text-xs text-muted-foreground">
                          {a.detalhe}
                          {a.extra ? ` · ${a.extra}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </CardContent>
    </Card>
  );
}
