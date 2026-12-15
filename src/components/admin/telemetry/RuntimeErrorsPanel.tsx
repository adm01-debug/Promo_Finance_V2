import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bug, CheckCircle2, RefreshCw, Undo2 } from 'lucide-react';

import { useAuth } from '@/hooks/useAuth';
import {
  LIMITE_LINHAS_ERROS,
  pesoSeveridade,
  useAlterarResolucaoErro,
  useRuntimeErrorLogs,
  type RuntimeErrorGrupo,
} from '@/hooks/useRuntimeErrorLogs';

type Ordenacao = 'recentes' | 'ocorrencias' | 'severidade';

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function severidadeBadge(severity: string) {
  if (pesoSeveridade(severity) >= 3) {
    return (
      <Badge variant="destructive" className="text-[10px]">
        {severity}
      </Badge>
    );
  }
  if (severity === 'warning') {
    return (
      <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600">
        {severity}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px]">
      {severity}
    </Badge>
  );
}

const ordenadores: Record<Ordenacao, (a: RuntimeErrorGrupo, b: RuntimeErrorGrupo) => number> = {
  recentes: (a, b) => b.last_seen_at.localeCompare(a.last_seen_at),
  ocorrencias: (a, b) => b.occurrence_count - a.occurrence_count,
  severidade: (a, b) =>
    pesoSeveridade(b.severity) - pesoSeveridade(a.severity) ||
    b.last_seen_at.localeCompare(a.last_seen_at),
};

/**
 * Erros de runtime (public.runtime_error_logs) agrupados por fingerprint, com
 * ação de marcar resolvido/reabrir. Leitura e UPDATE: admin/manager (RLS).
 */
export function RuntimeErrorsPanel() {
  const { user } = useAuth();
  const [incluirResolvidos, setIncluirResolvidos] = useState(false);
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('recentes');

  const { grupos, isLoading, isError, refetch, isRefetching, truncado } =
    useRuntimeErrorLogs(incluirResolvidos);
  const alterar = useAlterarResolucaoErro();

  const lista = useMemo(() => [...grupos].sort(ordenadores[ordenacao]), [grupos, ordenacao]);
  const abertos = grupos.filter((g) => !g.resolved).length;

  const alterarResolucao = (grupo: RuntimeErrorGrupo, resolved: boolean) => {
    alterar.mutate(
      { ids: grupo.ids, resolved, userId: user?.id ?? null },
      {
        onSuccess: () => toast.success(resolved ? 'Erro marcado como resolvido' : 'Erro reaberto'),
        onError: (e: Error) => toast.error(`Falha ao atualizar o erro: ${e.message}`),
      }
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bug className="h-4 w-4 text-muted-foreground" />
          Erros de runtime
          {abertos > 0 && (
            <Badge variant="destructive" className="text-[10px]">
              {abertos} em aberto
            </Badge>
          )}
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={incluirResolvidos ? 'secondary' : 'outline'}
            className="h-7 px-2 text-xs"
            onClick={() => setIncluirResolvidos((v) => !v)}
            aria-pressed={incluirResolvidos}
          >
            {incluirResolvidos ? 'Ocultar resolvidos' : 'Mostrar resolvidos'}
          </Button>
          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value as Ordenacao)}
            className="text-xs bg-background border rounded px-2 py-1"
            aria-label="Ordenação dos erros de runtime"
          >
            <option value="recentes">Mais recentes</option>
            <option value="ocorrencias">Mais ocorrências</option>
            <option value="severidade">Maior severidade</option>
          </select>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => void refetch()}
            disabled={isRefetching}
            aria-label="Recarregar erros de runtime"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
        {isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar os erros de runtime.
          </p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando erros…</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {incluirResolvidos
              ? 'Nenhum erro de runtime registrado.'
              : 'Nenhum erro de runtime em aberto.'}
          </p>
        ) : (
          <div className="max-h-96 space-y-1 overflow-y-auto pr-1">
            {lista.map((grupo) => (
              <div
                key={grupo.chave}
                className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {severidadeBadge(grupo.severity)}
                    <span className="text-xs font-medium text-foreground">{grupo.error_name}</span>
                    {grupo.resolved && (
                      <Badge variant="outline" className="text-[10px]">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Resolvido
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 break-words text-[11px] text-muted-foreground">
                    {grupo.error_message}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {grupo.occurrence_count.toLocaleString('pt-BR')} ocorrência(s) · último em{' '}
                    {formatarData(grupo.last_seen_at)}
                    {grupo.url ? ` · ${grupo.url}` : ''}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 shrink-0 px-2 text-xs"
                  disabled={alterar.isPending}
                  onClick={() => alterarResolucao(grupo, !grupo.resolved)}
                >
                  {grupo.resolved ? (
                    <>
                      <Undo2 className="mr-1 h-3 w-3" /> Reabrir
                    </>
                  ) : (
                    'Marcar resolvido'
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
        {truncado && (
          <p className="text-[11px] text-muted-foreground">
            exibindo os {LIMITE_LINHAS_ERROS} registros mais recentes
          </p>
        )}
      </CardContent>
    </Card>
  );
}
