import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Download, ScrollText, X } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import { useAsaasAuditoriaEmpresa, useExportarAuditoriaAsaas } from '@/hooks/useAsaasEstatisticas';
import {
  FILTROS_AUDITORIA_VAZIOS,
  periodoValido,
  totalDePaginas,
  type FiltrosAuditoria,
} from '@/lib/asaas/estatisticas';
import { formatCurrency, formatDateTime } from '@/lib/formatters';

interface Props {
  empresaId: string;
  empresaNome?: string | null;
}

/** Status de cobrança do Asaas que a trilha registra em `new_status`. */
const STATUS_FILTRO: ReadonlyArray<{ valor: string; rotulo: string }> = [
  { valor: 'PENDING', rotulo: 'Pendente' },
  { valor: 'CONFIRMED', rotulo: 'Confirmada' },
  { valor: 'RECEIVED', rotulo: 'Recebida' },
  { valor: 'OVERDUE', rotulo: 'Vencida' },
  { valor: 'REFUNDED', rotulo: 'Estornada' },
  { valor: 'CANCELED', rotulo: 'Cancelada' },
];
const TODOS = '__todos__';

function resumoDetalhes(details: unknown): string {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return '';
  const msg = (details as { message?: unknown }).message;
  if (typeof msg === 'string' && msg) return msg;
  const json = JSON.stringify(details);
  return json === '{}' ? '' : json.length > 140 ? `${json.slice(0, 137)}...` : json;
}

/**
 * Trilha de auditoria (`asaas_audit_trail`) de toda a empresa, com filtros, paginação
 * e exportação em CSV (`export_asaas_audit_csv`). Restrita a administradores (RLS e RPC).
 */
export function AsaasAuditoriaPanel({ empresaId, empresaNome }: Props) {
  const { isAdmin } = useAuth();
  const [filtros, setFiltros] = useState<FiltrosAuditoria>(FILTROS_AUDITORIA_VAZIOS);
  const [pagina, setPagina] = useState(1);
  const periodoOk = periodoValido(filtros.de, filtros.ate);
  const { data, isLoading, isError, error, isFetching } = useAsaasAuditoriaEmpresa(
    empresaId,
    periodoOk ? filtros : { ...filtros, de: '', ate: '' },
    pagina
  );
  const exportar = useExportarAuditoriaAsaas(empresaId, empresaNome);

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <ScrollText className="h-12 w-12 mx-auto mb-2 opacity-30" />
          <p className="font-medium">Auditoria restrita</p>
          <p className="text-sm">Somente administradores consultam e exportam a trilha do Asaas.</p>
        </CardContent>
      </Card>
    );
  }

  const atualiza = (parcial: Partial<FiltrosAuditoria>) => {
    setFiltros((f) => ({ ...f, ...parcial }));
    setPagina(1);
  };
  const filtrosAtivos = Object.values(filtros).some((v) => v !== '');
  const total = data?.total ?? 0;
  const paginas = totalDePaginas(total);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Trilha de auditoria</CardTitle>
              <CardDescription>
                Eventos registrados nas cobranças da empresa ({total} no filtro atual)
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportar.mutate()}
            disabled={exportar.isPending}
          >
            <Download className="h-4 w-4 mr-2" />
            {exportar.isPending ? 'Exportando...' : 'Exportar auditoria (CSV)'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <Label htmlFor="aud-acao">Ação</Label>
            <Input
              id="aud-acao"
              placeholder="Ex.: sincroniza"
              value={filtros.acao}
              onChange={(e) => atualiza({ acao: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="aud-status">Status novo</Label>
            <Select
              value={filtros.statusNovo || TODOS}
              onValueChange={(v) => atualiza({ statusNovo: v === TODOS ? '' : v })}
            >
              <SelectTrigger id="aud-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos</SelectItem>
                {STATUS_FILTRO.map((s) => (
                  <SelectItem key={s.valor} value={s.valor}>
                    {s.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="aud-de">De</Label>
            <Input
              id="aud-de"
              type="date"
              value={filtros.de}
              onChange={(e) => atualiza({ de: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="aud-ate">Até</Label>
            <Input
              id="aud-ate"
              type="date"
              value={filtros.ate}
              onChange={(e) => atualiza({ ate: e.target.value })}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!filtrosAtivos}
            onClick={() => {
              setFiltros(FILTROS_AUDITORIA_VAZIOS);
              setPagina(1);
            }}
          >
            <X className="h-4 w-4 mr-1" />
            Limpar filtros
          </Button>
        </div>
        {!periodoOk && (
          <p className="text-xs text-destructive">
            A data inicial é posterior à final; o período foi ignorado.
          </p>
        )}

        {isError ? (
          <Alert variant="error">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Não foi possível carregar a trilha</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : 'Tente novamente em instantes.'}
            </AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : !data || data.eventos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <ScrollText className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>
              {filtrosAtivos
                ? 'Nenhum evento para os filtros escolhidos'
                : 'Nenhum evento de auditoria registrado'}
            </p>
          </div>
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : undefined}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Cobrança</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Detalhes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.eventos.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDateTime(ev.created_at)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{ev.action}</TableCell>
                    <TableCell className="text-xs">
                      <span className="font-mono">{ev.asaas_id ?? '—'}</span>
                      {ev.valor != null && (
                        <span className="block text-muted-foreground">
                          {formatCurrency(ev.valor)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {ev.previous_status || ev.new_status ? (
                        <span className="flex items-center gap-1">
                          {ev.previous_status && (
                            <Badge variant="outline" className="text-[10px]">
                              {ev.previous_status}
                            </Badge>
                          )}
                          {ev.previous_status && ev.new_status && <span>→</span>}
                          {ev.new_status && (
                            <Badge variant="secondary" className="text-[10px]">
                              {ev.new_status}
                            </Badge>
                          )}
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate text-xs text-muted-foreground">
                      {resumoDetalhes(ev.details) || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between pt-3">
              <span className="text-xs text-muted-foreground">
                Página {pagina} de {paginas}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagina <= 1}
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagina >= paginas}
                  onClick={() => setPagina((p) => Math.min(paginas, p + 1))}
                >
                  Próxima
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
