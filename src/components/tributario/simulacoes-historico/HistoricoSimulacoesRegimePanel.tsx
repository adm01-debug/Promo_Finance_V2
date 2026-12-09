import { useEffect, useState } from 'react';
import { Eye, GitCompare, History, RefreshCw, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import {
  useExcluirSimulacaoRegime,
  useHistoricoSimulacoesRegime,
  useReexecutarSimulacaoRegime,
} from '@/hooks/useHistoricoSimulacoesRegime';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { versaoDesatualizada } from '@/lib/tributario/versao';
import {
  ROTULO_REGIME,
  totalPaginas,
  type SimulacaoHistorico,
} from '@/lib/tributario/simulacoes-historico';
import { ComparacaoSimulacoesDialog } from './ComparacaoSimulacoesDialog';
import { SimulacaoDetalheDialog } from './SimulacaoDetalheDialog';

const MAX_COMPARACAO = 2;

export function HistoricoSimulacoesRegimePanel() {
  const { user, currentEmpresaId } = useAuth();
  const [pagina, setPagina] = useState(1);
  const [tamanho, setTamanho] = useState(10);
  const [selecionadas, setSelecionadas] = useState<Record<string, SimulacaoHistorico>>({});
  const [aberta, setAberta] = useState<SimulacaoHistorico | null>(null);
  const [comparando, setComparando] = useState<[SimulacaoHistorico, SimulacaoHistorico] | null>(
    null
  );
  const [excluindo, setExcluindo] = useState<SimulacaoHistorico | null>(null);

  const consulta = useHistoricoSimulacoesRegime(pagina, tamanho);
  const reexecutar = useReexecutarSimulacaoRegime();
  const excluir = useExcluirSimulacaoRegime();

  // Trocar de empresa invalida a seleção e volta ao início.
  useEffect(() => {
    setPagina(1);
    setSelecionadas({});
  }, [currentEmpresaId]);

  const itens = consulta.data?.itens ?? [];
  const total = consulta.data?.total ?? 0;
  const paginas = totalPaginas(total, tamanho);

  // Página fora do intervalo (ex.: excluiu o último item da última página).
  useEffect(() => {
    if (pagina > paginas) setPagina(paginas);
  }, [pagina, paginas]);

  const alternar = (item: SimulacaoHistorico, marcado: boolean) =>
    setSelecionadas((atual) => {
      const resto = Object.fromEntries(Object.entries(atual).filter(([id]) => id !== item.id));
      return marcado ? { ...resto, [item.id]: item } : resto;
    });

  const escolhidas = Object.values(selecionadas);

  if (!currentEmpresaId) {
    return (
      <EmptyState
        icon={History}
        title="Selecione uma empresa"
        description="O histórico de simulações é separado por empresa."
      />
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4" /> Simulações executadas
        </CardTitle>
        <Button
          size="sm"
          variant="outline"
          disabled={escolhidas.length !== MAX_COMPARACAO}
          onClick={() => setComparando([escolhidas[0], escolhidas[1]])}
        >
          <GitCompare className="h-4 w-4 mr-2" />
          Comparar selecionadas ({escolhidas.length}/{MAX_COMPARACAO})
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {consulta.isLoading ? (
          <div className="space-y-2 p-4" role="status" aria-label="Carregando histórico">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : consulta.isError ? (
          <div className="p-6 text-sm space-y-3" role="alert">
            <p className="text-destructive">Não foi possível carregar o histórico de simulações.</p>
            <Button size="sm" variant="outline" onClick={() => consulta.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : total === 0 ? (
          <EmptyState
            icon={History}
            variant="compact"
            title="Nenhuma simulação registrada"
            description="Execute e salve uma simulação em Simulação de Regimes: ela aparece aqui com inputs, resultado por regime e versão do motor."
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Executada em</TableHead>
                  <TableHead>Período</TableHead>
                  <TableHead>Regime recomendado</TableHead>
                  <TableHead className="text-right">Economia anual</TableHead>
                  <TableHead>Motor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.map((s) => {
                  const marcada = !!selecionadas[s.id];
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <Checkbox
                          aria-label={`Selecionar simulação de ${formatDateTime(s.criadaEm)}`}
                          checked={marcada}
                          disabled={!marcada && escolhidas.length >= MAX_COMPARACAO}
                          onChange={(e) => alternar(s, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDateTime(s.criadaEm)}
                      </TableCell>
                      <TableCell>{s.periodoInicio.slice(0, 4)}</TableCell>
                      <TableCell>
                        {s.regimeRecomendado ? (
                          <Badge variant="outline">{ROTULO_REGIME[s.regimeRecomendado]}</Badge>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {s.economiaAnual !== null ? formatCurrency(s.economiaAnual) : '—'}
                      </TableCell>
                      <TableCell className="text-xs">
                        v{s.versaoMotor}
                        {versaoDesatualizada(s.versaoMotor) && (
                          <Badge variant="outline" className="ml-1 text-[10px] text-warning">
                            desatualizado
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Abrir simulação"
                          onClick={() => setAberta(s)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Reexecutar com os mesmos inputs"
                          disabled={!s.inputs || reexecutar.isPending}
                          title={
                            s.inputs
                              ? 'Reexecutar com os mesmos inputs'
                              : 'Inputs ilegíveis: não é possível reexecutar'
                          }
                          onClick={() => reexecutar.mutate(s)}
                        >
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Excluir simulação"
                          onClick={() => setExcluindo(s)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <TablePagination
              currentPage={pagina}
              totalPages={paginas}
              pageSize={tamanho}
              totalItems={total}
              onPageChange={setPagina}
              onPageSizeChange={(n) => {
                setTamanho(n);
                setPagina(1);
              }}
              pageSizeOptions={[10, 20, 50]}
            />
          </>
        )}
      </CardContent>

      <SimulacaoDetalheDialog
        simulacao={aberta}
        usuarioAtualId={user?.id}
        onOpenChange={(o) => !o && setAberta(null)}
      />
      <ComparacaoSimulacoesDialog
        par={comparando}
        onOpenChange={(o) => !o && setComparando(null)}
      />
      <ConfirmDialog
        open={!!excluindo}
        onOpenChange={(o) => !o && setExcluindo(null)}
        title="Excluir simulação do histórico?"
        description="A simulação deixa de aparecer na lista. O registro é mantido para auditoria (exclusão lógica)."
        confirmText="Excluir"
        variant="danger"
        isLoading={excluir.isPending}
        onConfirm={async () => {
          if (!excluindo) return;
          const alvo = excluindo;
          try {
            await excluir.mutateAsync(alvo.id);
            alternar(alvo, false);
          } catch {
            // o toast de erro já é exibido pelo hook
          } finally {
            setExcluindo(null);
          }
        }}
      />
    </Card>
  );
}
