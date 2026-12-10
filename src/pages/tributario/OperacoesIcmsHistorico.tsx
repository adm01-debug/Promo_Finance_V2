import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useOperacoesIcms, type FiltrosOperacoesIcms } from '@/hooks/useOperacoesIcms';
import { UFS } from '@/lib/tributario/icms';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';

const TODAS = 'todas';

function SeletorUf({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor?: string;
  onChange: (uf?: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label>{rotulo}</Label>
      <Select value={valor ?? TODAS} onValueChange={(v) => onChange(v === TODAS ? undefined : v)}>
        <SelectTrigger aria-label={rotulo}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TODAS}>Todas</SelectItem>
          {UFS.map((uf) => (
            <SelectItem key={uf} value={uf}>
              {uf}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function OperacoesIcmsHistorico() {
  const { currentEmpresaId } = useAuth();
  const [filtros, setFiltros] = useState<FiltrosOperacoesIcms>({ ordem: 'desc' });
  const [pagina, setPagina] = useState(1);
  const [tamanhoPagina, setTamanhoPagina] = useState(20);

  const { data, isLoading, isError, error } = useOperacoesIcms(
    currentEmpresaId,
    filtros,
    pagina,
    tamanhoPagina
  );

  const atualizar = (parcial: Partial<FiltrosOperacoesIcms>) => {
    setFiltros((f) => ({ ...f, ...parcial }));
    setPagina(1);
  };

  const total = data?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / tamanhoPagina));
  const linhas = data?.linhas ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Histórico de operações</CardTitle>
        <CardDescription>
          Operações com ICMS próprio, ST, DIFAL e FCP registradas para a empresa selecionada.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!currentEmpresaId ? (
          <Alert>
            <AlertDescription>Selecione uma empresa para ver o histórico.</AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <SeletorUf
                rotulo="UF origem"
                valor={filtros.ufOrigem}
                onChange={(ufOrigem) => atualizar({ ufOrigem })}
              />
              <SeletorUf
                rotulo="UF destino"
                valor={filtros.ufDestino}
                onChange={(ufDestino) => atualizar({ ufDestino })}
              />
              <div className="space-y-1">
                <Label htmlFor="icms-hist-de">Data de</Label>
                <Input
                  id="icms-hist-de"
                  type="date"
                  value={filtros.dataDe ?? ''}
                  onChange={(e) => atualizar({ dataDe: e.target.value || undefined })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="icms-hist-ate">Data até</Label>
                <Input
                  id="icms-hist-ate"
                  type="date"
                  value={filtros.dataAte ?? ''}
                  onChange={(e) => atualizar({ dataAte: e.target.value || undefined })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="icms-hist-ordem">Ordenação</Label>
                <Select
                  value={filtros.ordem ?? 'desc'}
                  onValueChange={(v) => atualizar({ ordem: v === 'asc' ? 'asc' : 'desc' })}
                >
                  <SelectTrigger id="icms-hist-ordem">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Mais recentes primeiro</SelectItem>
                    <SelectItem value="asc">Mais antigas primeiro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {isError ? (
              <Alert variant="error">
                <AlertDescription>
                  Não foi possível carregar o histórico:{' '}
                  {error instanceof Error ? error.message : 'erro desconhecido'}
                </AlertDescription>
              </Alert>
            ) : isLoading ? (
              <div className="space-y-2" data-testid="icms-hist-loading">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : linhas.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma operação encontrada para os filtros informados.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Origem → Destino</TableHead>
                      <TableHead>NCM</TableHead>
                      <TableHead>CFOP</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead className="text-right">ICMS próprio</TableHead>
                      <TableHead className="text-right">ST</TableHead>
                      <TableHead className="text-right">DIFAL</TableHead>
                      <TableHead className="text-right">FCP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linhas.map((op) => (
                      <TableRow key={op.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(op.data_operacao)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-medium">
                          {op.uf_origem} → {op.uf_destino}
                        </TableCell>
                        <TableCell>{op.ncm ?? '-'}</TableCell>
                        <TableCell>{op.cfop ?? '-'}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(op.valor_operacao)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(op.icms_operacao_propria)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(op.icms_st)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(op.difal)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(op.fcp)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {!isError && total > 0 && (
              <TablePagination
                currentPage={pagina}
                totalPages={totalPaginas}
                pageSize={tamanhoPagina}
                totalItems={total}
                onPageChange={setPagina}
                onPageSizeChange={(n) => {
                  setTamanhoPagina(n);
                  setPagina(1);
                }}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
