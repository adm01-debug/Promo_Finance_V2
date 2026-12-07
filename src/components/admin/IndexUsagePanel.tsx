import { useMemo, useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Database, RefreshCw, Search, TrendingUp } from 'lucide-react';

import {
  formatarBytes,
  tamanhoIndice,
  useIndexUsage,
  type IndexUsageRow,
} from '@/hooks/useIndexUsage';

function formatarData(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function Linha({ linha, destaque }: { linha: IndexUsageRow; destaque: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-foreground">{linha.index_name}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {linha.table_name}
          {linha.is_primary ? ' · chave primária' : linha.is_unique ? ' · único' : ''}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-xs font-semibold text-foreground">{destaque}</p>
        <p className="text-[10px] text-muted-foreground">{formatarBytes(tamanhoIndice(linha))}</p>
      </div>
    </div>
  );
}

/**
 * Uso dos índices no último retrato diário. Expõe em tela os índices que nunca
 * foram usados (candidatos a remoção: ocupam disco e atrasam escrita) e os mais
 * acionados, a partir de `public.index_usage_snapshots`.
 */
export function IndexUsagePanel() {
  const [busca, setBusca] = useState('');
  const { capturadoEm, resumo, isLoading, isError, refetch, isRefetching, truncado } =
    useIndexUsage();

  const nuncaUsadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const lista = termo
      ? resumo.nuncaUsados.filter(
          (l) =>
            l.index_name.toLowerCase().includes(termo) || l.table_name.toLowerCase().includes(termo)
        )
      : resumo.nuncaUsados;
    return lista.slice(0, 40);
  }, [resumo.nuncaUsados, busca]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="h-4 w-4 text-muted-foreground" />
          Uso dos índices
          {resumo.nuncaUsados.length > 0 && (
            <Badge variant="destructive" className="text-[10px]">
              {resumo.nuncaUsados.length} nunca usado(s)
            </Badge>
          )}
        </CardTitle>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            retrato de {formatarData(capturadoEm)}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => void refetch()}
            disabled={isRefetching}
            aria-label="Recarregar uso dos índices"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar o uso dos índices.
          </p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando uso dos índices…</p>
        ) : resumo.total === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum retrato de índice registrado ainda.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-md border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Índices monitorados</p>
                <p className="text-lg font-semibold text-foreground">
                  {resumo.total.toLocaleString('pt-BR')}
                </p>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Nunca usados</p>
                <p className="text-lg font-semibold text-foreground">
                  {resumo.nuncaUsados.length.toLocaleString('pt-BR')}
                </p>
              </div>
              <div className="rounded-md border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Disco preso</p>
                <p className="text-lg font-semibold text-foreground">
                  {formatarBytes(resumo.bytesPresos)}
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Filtrar por índice ou tabela"
                aria-label="Filtrar índices nunca usados"
                className="h-9 pl-8 text-sm"
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Nunca usados (candidatos a remoção)
              </p>
              {nuncaUsadosFiltrados.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {resumo.nuncaUsados.length === 0
                    ? 'Todos os índices foram usados ao menos uma vez.'
                    : 'Nenhum índice corresponde ao filtro.'}
                </p>
              ) : (
                <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                  {nuncaUsadosFiltrados.map((linha) => (
                    <Linha key={linha.id} linha={linha} destaque="0 leitura" />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <TrendingUp className="h-3 w-3" /> Mais acionados
              </p>
              <div className="space-y-1">
                {resumo.maisUsados.map((linha) => (
                  <Linha
                    key={linha.id}
                    linha={linha}
                    destaque={`${Number(linha.idx_scan ?? 0).toLocaleString('pt-BR')} leituras`}
                  />
                ))}
              </div>
            </div>

            {truncado && (
              <p className="text-[11px] text-muted-foreground">
                exibindo os primeiros {resumo.total.toLocaleString('pt-BR')} índices do retrato
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
