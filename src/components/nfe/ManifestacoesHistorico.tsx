import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Filter, History, Search } from 'lucide-react';
import { MANIFESTACAO_LABEL, type ManifestacaoTipo } from '@/hooks/useManifestarNfe';
import { STATUS_RETORNO_ACEITO, useNfeEventos } from '@/hooks/useNfeEventos';
import { formatDateTime } from '@/lib/formatters';

const TIPOS: { value: string; label: string }[] = [
  { value: 'todos', label: 'Todos os Tipos' },
  ...(Object.keys(MANIFESTACAO_LABEL) as ManifestacaoTipo[]).map((codigo) => ({
    value: codigo,
    label: MANIFESTACAO_LABEL[codigo],
  })),
];

const RESULTADOS = [
  { value: 'todos', label: 'Todos os Resultados' },
  { value: 'aceitos', label: 'Aceitos pela SEFAZ' },
  { value: 'rejeitados', label: 'Rejeitados' },
];

function rotuloEvento(tipo: string): string {
  return MANIFESTACAO_LABEL[tipo as ManifestacaoTipo] ?? tipo;
}

// Histórico persistido (banco) das manifestações do destinatário enviadas à SEFAZ.
export function ManifestacoesHistorico() {
  const [searchTerm, setSearchTerm] = useState('');
  const [tipoFilter, setTipoFilter] = useState('todos');
  const [resultadoFilter, setResultadoFilter] = useState('todos');
  const { data, isLoading, isError, error, refetch, isFetching } = useNfeEventos({
    tipo: tipoFilter,
  });
  const eventos = useMemo(() => data ?? [], [data]);

  const filtrados = useMemo(() => {
    const termo = searchTerm.trim().toLowerCase();
    return eventos.filter((e) => {
      const aceito = e.status_retorno != null && STATUS_RETORNO_ACEITO.includes(e.status_retorno);
      if (resultadoFilter === 'aceitos' && !aceito) return false;
      if (resultadoFilter === 'rejeitados' && aceito) return false;
      if (!termo) return true;
      return [e.chave_acesso, e.numero, e.protocolo, e.motivo_retorno, e.razao_emitente].some((v) =>
        v?.toLowerCase().includes(termo)
      );
    });
  }, [eventos, searchTerm, resultadoFilter]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Histórico de Manifestações (SEFAZ)
        </CardTitle>
        <CardDescription>
          {isLoading ? 'Carregando...' : `${filtrados.length} manifestação(ões) encontrada(s)`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Buscar manifestações"
              placeholder="Buscar por número, chave, protocolo, emitente ou motivo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={tipoFilter} onValueChange={setTipoFilter}>
            <SelectTrigger aria-label="Tipo de manifestação" className="w-full md:w-52">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              {TIPOS.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={resultadoFilter} onValueChange={setResultadoFilter}>
            <SelectTrigger aria-label="Resultado da manifestação" className="w-full md:w-52">
              <SelectValue placeholder="Resultado" />
            </SelectTrigger>
            <SelectContent>
              {RESULTADOS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading && (
          <div className="space-y-3" role="status" aria-label="Carregando manifestações">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {isError && (
          <div role="alert" className="text-center py-8 space-y-3">
            <p className="text-destructive">
              Não foi possível carregar o histórico de manifestações.
            </p>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : 'Erro desconhecido.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Tentar novamente
            </Button>
          </div>
        )}

        {!isLoading && !isError && (
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-3">
              {filtrados.map((e) => {
                const aceito =
                  e.status_retorno != null && STATUS_RETORNO_ACEITO.includes(e.status_retorno);
                return (
                  <div
                    key={e.id}
                    className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline">{rotuloEvento(e.tipo_evento)}</Badge>
                          <Badge variant={aceito ? 'success' : 'destructive'} className="font-mono">
                            {e.status_retorno ?? 'sem retorno'}
                          </Badge>
                          {e.numero && (
                            <span className="text-sm text-muted-foreground">
                              NF-e #{e.numero}
                              {e.serie ? ` (série ${e.serie})` : ''}
                            </span>
                          )}
                          {e.sequencial > 1 && (
                            <span className="text-xs text-muted-foreground">
                              Seq. {e.sequencial}
                            </span>
                          )}
                        </div>
                        {e.razao_emitente && <p className="text-sm truncate">{e.razao_emitente}</p>}
                        {e.motivo_retorno && (
                          <p className="text-sm text-muted-foreground">{e.motivo_retorno}</p>
                        )}
                        {e.justificativa && (
                          <p className="text-sm">
                            <span className="text-muted-foreground">Justificativa: </span>
                            {e.justificativa}
                          </p>
                        )}
                        {e.protocolo && (
                          <p className="text-xs text-muted-foreground font-mono">
                            Protocolo: {e.protocolo}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground font-mono break-all">
                          {e.chave_acesso}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground shrink-0">
                        {formatDateTime(e.data_evento)}
                      </p>
                    </div>
                  </div>
                );
              })}

              {filtrados.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  {eventos.length === 0 && tipoFilter === 'todos' ? (
                    <>
                      <p>Nenhuma manifestação registrada</p>
                      <p className="text-sm">
                        Ciência, confirmação, desconhecimento e operação não realizada enviadas à
                        SEFAZ aparecem aqui.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>Nenhuma manifestação encontrada</p>
                      <p className="text-sm">Ajuste os filtros</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
