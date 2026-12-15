import { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { useEstrategiasElisaoCatalogoAdmin } from '@/hooks/useEstrategiasElisaoCatalogoAdmin';
import {
  CODIGOS_AVALIADOS_PELO_MOTOR,
  resumirCatalogoElisao,
} from '@/hooks/useCatalogoEstrategiasElisao';
import { CatalogoFiltros } from './CatalogoFiltros';
import { EstrategiaDetalheDialog } from './EstrategiaDetalheDialog';
import { EstrategiaFormDialog } from './EstrategiaFormDialog';
import { FILTROS_INICIAIS, filtrarEstrategias, type FiltrosCatalogo } from './catalogo-filtros';
import {
  RISCO_LABEL,
  rotuloCategoria,
  type EstrategiaInsert,
  type EstrategiaRow,
} from './catalogo-schema';
import { formatarEconomia, riscoBadgeClasse } from './catalogo-visual';

/** `undefined` = diálogo fechado; `null` = criando; linha = editando. */
type EmEdicao = EstrategiaRow | null | undefined;

const avaliadaPeloMotor = (codigo: string): boolean =>
  CODIGOS_AVALIADOS_PELO_MOTOR.includes(codigo);

export function CatalogoEstrategiasTab() {
  const { isAdminGlobal } = useAuth();
  const { lista, criar, atualizar, alternarAtivo, excluir } = useEstrategiasElisaoCatalogoAdmin();
  const [filtros, setFiltros] = useState<FiltrosCatalogo>(FILTROS_INICIAIS);
  const [detalhe, setDetalhe] = useState<EstrategiaRow | null>(null);
  const [emEdicao, setEmEdicao] = useState<EmEdicao>(undefined);
  const [aExcluir, setAExcluir] = useState<EstrategiaRow | null>(null);

  const todas = useMemo(() => lista.data ?? [], [lista.data]);
  const visiveis = useMemo(() => {
    const filtradas = filtrarEstrategias(todas, filtros);
    if (filtros.cobertura === 'todas') return filtradas;
    return filtradas.filter((e) =>
      filtros.cobertura === 'motor' ? avaliadaPeloMotor(e.codigo) : !avaliadaPeloMotor(e.codigo)
    );
  }, [todas, filtros]);
  const cobertura = useMemo(() => resumirCatalogoElisao(todas), [todas]);

  const salvar = (payload: EstrategiaInsert) => {
    const fechar = { onSuccess: () => setEmEdicao(undefined) };
    if (emEdicao) atualizar.mutate({ id: emEdicao.id, payload }, fechar);
    else criar.mutate(payload, fechar);
  };

  return (
    <TabsContent value="catalogo" className="space-y-4 mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Catálogo de referência de estratégias de elisão ({todas.length} cadastradas). Independe do
          motor de análise da primeira aba.
        </p>
        {isAdminGlobal && (
          <Button onClick={() => setEmEdicao(null)}>
            <Plus className="h-4 w-4 mr-2" />
            Nova estratégia
          </Button>
        )}
      </div>

      {todas.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Estratégias catalogadas
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{cobertura.total}</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Avaliadas automaticamente
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {cobertura.avaliadasPeloMotor}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Exigem análise manual
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{cobertura.somenteManuais}</CardContent>
          </Card>
        </div>
      )}

      <CatalogoFiltros filtros={filtros} onChange={setFiltros} />

      {lista.isLoading ? (
        <div className="py-10 text-center text-muted-foreground" role="status">
          Carregando catálogo...
        </div>
      ) : lista.isError ? (
        <div role="alert" className="py-10 text-center space-y-2 border rounded-lg border-dashed">
          <p className="text-destructive">Não foi possível carregar o catálogo de estratégias.</p>
          <Button variant="outline" onClick={() => lista.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
          {todas.length === 0
            ? 'Nenhuma estratégia cadastrada no catálogo.'
            : 'Nenhuma estratégia encontrada com os filtros atuais.'}
        </div>
      ) : (
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Risco</TableHead>
                <TableHead className="text-right">Economia</TableHead>
                <TableHead>Cobertura</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs">{e.codigo}</TableCell>
                  <TableCell className="font-medium">{e.nome}</TableCell>
                  <TableCell>{rotuloCategoria(e.categoria)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={riscoBadgeClasse(e.risco)}>
                      {RISCO_LABEL[e.risco]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {formatarEconomia(e.economia_estimada_percentual)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={avaliadaPeloMotor(e.codigo) ? 'default' : 'secondary'}
                      className="text-[10px]"
                    >
                      {avaliadaPeloMotor(e.codigo) ? 'Avaliada automaticamente' : 'Análise manual'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={e.ativo ? 'default' : 'secondary'}>
                      {e.ativo ? 'Ativa' : 'Inativa'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Ver detalhes de ${e.nome}`}
                      onClick={() => setDetalhe(e)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {isAdminGlobal && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Editar ${e.nome}`}
                          onClick={() => setEmEdicao(e)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`${e.ativo ? 'Desativar' : 'Ativar'} ${e.nome}`}
                          disabled={alternarAtivo.isPending}
                          onClick={() => alternarAtivo.mutate({ id: e.id, ativo: !e.ativo })}
                        >
                          <Power className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Excluir ${e.nome}`}
                          onClick={() => setAExcluir(e)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <EstrategiaDetalheDialog estrategia={detalhe} onOpenChange={(o) => !o && setDetalhe(null)} />

      {isAdminGlobal && (
        <>
          <EstrategiaFormDialog
            open={emEdicao !== undefined}
            onOpenChange={(o) => !o && setEmEdicao(undefined)}
            estrategia={emEdicao ?? null}
            existentes={todas}
            salvando={criar.isPending || atualizar.isPending}
            onSalvar={salvar}
          />
          <AlertDialog open={aExcluir !== null} onOpenChange={(o) => !o && setAExcluir(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir estratégia?</AlertDialogTitle>
                <AlertDialogDescription>
                  {aExcluir
                    ? `"${aExcluir.nome}" (${aExcluir.codigo}) será removida do catálogo. Não há como desfazer. Para apenas ocultar, use Desativar.`
                    : ''}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => aExcluir && excluir.mutate(aExcluir.id)}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </TabsContent>
  );
}
