import { useState } from 'react';
import { CalendarX, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { QueryErrorState } from '@/components/ui/query-boundary';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useConfirm } from '@/hooks/useConfirm';
import {
  useAtualizarBenchmarkSetorial,
  useBenchmarksSetoriais,
  useCriarBenchmarkSetorial,
  useExcluirBenchmarkSetorial,
} from '@/hooks/useBenchmarksSetoriais';
import { formatDate } from '@/lib/formatters';
import {
  REGIME_BENCHMARK_LABEL,
  dataEncerramento,
  estaVigente,
  formatarPct,
  hojeIso,
  podeEncerrar,
  type BenchmarkInput,
  type BenchmarkSetorial,
  type RegimeBenchmark,
} from '@/lib/tributario/benchmarks/benchmark-setorial';
import { BenchmarkSetorialDialog } from './BenchmarkSetorialDialog';

const rotuloRegime = (regime: string) =>
  REGIME_BENCHMARK_LABEL[regime as RegimeBenchmark] ?? regime;

/**
 * Aba "Benchmarks setoriais": catálogo de carga tributária por CNAE/regime lido
 * por `comparar-benchmark-setorial` e `gerar-alertas-tributarios`. Qualquer
 * autenticado lê (RLS SELECT); criar, editar, encerrar vigência e excluir só
 * para admin (policy `benchmarks_admin_write` usa `has_role` global).
 */
export function BenchmarksSetoriaisTab() {
  const { isAdminGlobal } = useAuth();
  const { confirmar, confirmDialog } = useConfirm();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<BenchmarkSetorial | null>(null);

  const consulta = useBenchmarksSetoriais();
  const { data: itens = [], isLoading, isError } = consulta;
  const criar = useCriarBenchmarkSetorial();
  const atualizar = useAtualizarBenchmarkSetorial();
  const excluir = useExcluirBenchmarkSetorial();
  const hoje = hojeIso();

  const abrirNovo = () => {
    setEmEdicao(null);
    setDialogAberto(true);
  };

  const abrirEdicao = (item: BenchmarkSetorial) => {
    setEmEdicao(item);
    setDialogAberto(true);
  };

  const salvar = (input: BenchmarkInput) => {
    const fechar = { onSuccess: () => setDialogAberto(false) };
    if (emEdicao) atualizar.mutate({ id: emEdicao.id, ...input }, fechar);
    else criar.mutate(input, fechar);
  };

  const encerrar = (item: BenchmarkSetorial) =>
    confirmar(
      {
        title: 'Encerrar vigência?',
        description: `"${item.setor}" (${rotuloRegime(item.regime)}) deixa de valer em ${formatDate(dataEncerramento(item.vigencia_inicio, hoje))} e sai das comparações a partir do dia seguinte.`,
        confirmText: 'Encerrar vigência',
        variant: 'warning',
      },
      () =>
        atualizar.mutate({
          id: item.id,
          vigencia_fim: dataEncerramento(item.vigencia_inicio, hoje),
        })
    );

  const remover = (item: BenchmarkSetorial) =>
    confirmar(
      {
        title: 'Excluir benchmark?',
        description: `"${item.setor}" (${rotuloRegime(item.regime)}, início em ${formatDate(item.vigencia_inicio)}) será removido definitivamente.`,
        variant: 'danger',
      },
      () => excluir.mutate(item.id)
    );

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" /> Benchmarks setoriais
            </CardTitle>
            <CardDescription>
              Carga tributária de referência por CNAE e regime, usada na comparação setorial e nos
              alertas tributários.
              {!isAdminGlobal && ' Somente administradores podem alterar o catálogo.'}
            </CardDescription>
          </div>
          {isAdminGlobal && (
            <Button onClick={abrirNovo} size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> Novo benchmark
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2" aria-label="Carregando benchmarks">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <QueryErrorState
              queries={consulta}
              title="Não foi possível carregar os benchmarks setoriais"
            />
          ) : itens.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground font-medium">
                Nenhum benchmark setorial cadastrado.
              </p>
              {isAdminGlobal && (
                <Button variant="link" onClick={abrirNovo} className="mt-2">
                  Clique para cadastrar o primeiro benchmark
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CNAE / Setor</TableHead>
                  <TableHead>Regime</TableHead>
                  <TableHead className="text-right">Média</TableHead>
                  <TableHead className="text-right">P25</TableHead>
                  <TableHead className="text-right">Mediana</TableHead>
                  <TableHead className="text-right">P75</TableHead>
                  <TableHead>Vigência</TableHead>
                  <TableHead>Fonte</TableHead>
                  <TableHead>Situação</TableHead>
                  {isAdminGlobal && <TableHead className="text-right">Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.map((item) => {
                  const vigente = estaVigente(item, hoje);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium">{item.setor}</div>
                        <div className="text-xs text-muted-foreground">CNAE {item.cnae_prefix}</div>
                      </TableCell>
                      <TableCell>{rotuloRegime(item.regime)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarPct(item.carga_media_pct)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarPct(item.carga_p25_pct)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarPct(item.mediana)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarPct(item.carga_p75_pct)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(item.vigencia_inicio)} →{' '}
                        {item.vigencia_fim ? formatDate(item.vigencia_fim) : 'em aberto'}
                      </TableCell>
                      <TableCell>{item.fonte ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={vigente ? 'default' : 'outline'}>
                          {vigente ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </TableCell>
                      {isAdminGlobal && (
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Editar benchmark ${item.setor} ${rotuloRegime(item.regime)}`}
                            onClick={() => abrirEdicao(item)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {podeEncerrar(item, hoje) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Encerrar vigência de ${item.setor} ${rotuloRegime(item.regime)}`}
                              onClick={() => encerrar(item)}
                            >
                              <CalendarX className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={`Excluir benchmark ${item.setor} ${rotuloRegime(item.regime)}`}
                            onClick={() => remover(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <BenchmarkSetorialDialog
        aberto={dialogAberto}
        onFechar={() => setDialogAberto(false)}
        onSalvar={salvar}
        salvando={criar.isPending || atualizar.isPending}
        benchmark={emEdicao}
      />

      {confirmDialog}
    </>
  );
}
