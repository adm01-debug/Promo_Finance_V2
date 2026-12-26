import { useMemo, useState } from 'react';
import { CalendarX, Gift, Pencil, Plus, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { QueryErrorState } from '@/components/ui/query-boundary';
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
import { useConfirm } from '@/hooks/useConfirm';
import {
  useAtualizarBeneficioFiscal,
  useBeneficiosFiscais,
  useCriarBeneficioFiscal,
  useExcluirBeneficioFiscal,
} from '@/hooks/useBeneficiosFiscais';
import { formatDate } from '@/lib/formatters';
import {
  FILTROS_PADRAO,
  TIPOS_BENEFICIO,
  TIPO_BENEFICIO_LABEL,
  UFS_BENEFICIO,
  beneficioVigente,
  dataEncerramento,
  filtrarBeneficios,
  formatarPercentualBeneficio,
  hojeIso,
  podeEncerrar,
  rotuloTipoBeneficio,
  type BeneficioFiscal,
  type BeneficioInput,
  type FiltroSituacao,
  type FiltrosBeneficio,
} from '@/lib/tributario/beneficios/beneficio-fiscal';
import { BeneficioFiscalDialog } from './BeneficioFiscalDialog';

const TODOS = '__todos';

/**
 * Aba "Benefícios fiscais": catálogo de incentivos por UF lido pela edge function
 * `consulta-tributaria` (Consulta Rápida). Qualquer autenticado lê (RLS SELECT);
 * criar, editar, encerrar vigência e excluir só para admin (policy
 * `beneficios_write_admin` usa `has_role(uid, 'admin')` global).
 */
export function BeneficiosFiscaisTab() {
  const { isAdminGlobal } = useAuth();
  const { confirmar, confirmDialog } = useConfirm();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<BeneficioFiscal | null>(null);
  const [filtros, setFiltros] = useState<FiltrosBeneficio>(FILTROS_PADRAO);

  const consulta = useBeneficiosFiscais();
  const { data: itens = [], isLoading, isError } = consulta;
  const criar = useCriarBeneficioFiscal();
  const atualizar = useAtualizarBeneficioFiscal();
  const excluir = useExcluirBeneficioFiscal();
  const hoje = hojeIso();

  const visiveis = useMemo(() => filtrarBeneficios(itens, filtros, hoje), [itens, filtros, hoje]);
  const filtrando = JSON.stringify(filtros) !== JSON.stringify(FILTROS_PADRAO);

  const abrirNovo = () => {
    setEmEdicao(null);
    setDialogAberto(true);
  };

  const abrirEdicao = (item: BeneficioFiscal) => {
    setEmEdicao(item);
    setDialogAberto(true);
  };

  const salvar = (input: BeneficioInput) => {
    const fechar = { onSuccess: () => setDialogAberto(false) };
    if (emEdicao) atualizar.mutate({ id: emEdicao.id, ...input }, fechar);
    else criar.mutate(input, fechar);
  };

  const encerrar = (item: BeneficioFiscal) =>
    confirmar(
      {
        title: 'Encerrar vigência?',
        description: `"${item.codigo}" deixa de valer em ${formatDate(dataEncerramento(item.vigente_de, hoje))} e sai das consultas a partir do dia seguinte.`,
        confirmText: 'Encerrar vigência',
        variant: 'warning',
      },
      () =>
        atualizar.mutate({
          id: item.id,
          vigente_ate: dataEncerramento(item.vigente_de, hoje),
        })
    );

  const remover = (item: BeneficioFiscal) =>
    confirmar(
      {
        title: 'Excluir benefício fiscal?',
        description: `"${item.codigo} — ${item.nome}" será removido definitivamente do catálogo.`,
        variant: 'danger',
      },
      () => excluir.mutate(item.id)
    );

  const alterarFiltro = <K extends keyof FiltrosBeneficio>(campo: K, valor: FiltrosBeneficio[K]) =>
    setFiltros((atual) => ({ ...atual, [campo]: valor }));

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" /> Benefícios fiscais
            </CardTitle>
            <CardDescription>
              Incentivos e benefícios por UF exibidos na Consulta Rápida fiscal.
              {!isAdminGlobal && ' Somente administradores podem alterar o catálogo.'}
            </CardDescription>
          </div>
          {isAdminGlobal && (
            <Button onClick={abrirNovo} size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> Novo benefício
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={filtros.uf || TODOS}
              onValueChange={(v) => alterarFiltro('uf', v === TODOS ? '' : v)}
            >
              <SelectTrigger aria-label="Filtrar por UF">
                <SelectValue placeholder="UF" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todas as UFs</SelectItem>
                <SelectItem value="SEM_UF">Sem UF</SelectItem>
                {UFS_BENEFICIO.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filtros.tipo || TODOS}
              onValueChange={(v) => alterarFiltro('tipo', v === TODOS ? '' : v)}
            >
              <SelectTrigger aria-label="Filtrar por tipo">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos os tipos</SelectItem>
                {TIPOS_BENEFICIO.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TIPO_BENEFICIO_LABEL[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filtros.situacao}
              onValueChange={(v) => alterarFiltro('situacao', v as FiltroSituacao)}
            >
              <SelectTrigger aria-label="Filtrar por situação">
                <SelectValue placeholder="Situação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as situações</SelectItem>
                <SelectItem value="vigentes">Somente vigentes</SelectItem>
                <SelectItem value="encerrados">Somente encerrados</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={filtros.busca}
              onChange={(e) => alterarFiltro('busca', e.target.value)}
              placeholder="Buscar por código, nome ou base legal"
              aria-label="Buscar benefício"
            />
          </div>

          {isLoading ? (
            <div className="space-y-2" aria-label="Carregando benefícios fiscais">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <QueryErrorState
              queries={consulta}
              title="Não foi possível carregar os benefícios fiscais"
            />
          ) : itens.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground font-medium">
                Nenhum benefício fiscal cadastrado.
              </p>
              {isAdminGlobal && (
                <Button variant="link" onClick={abrirNovo} className="mt-2">
                  Clique para cadastrar o primeiro benefício
                </Button>
              )}
            </div>
          ) : visiveis.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground font-medium">
                Nenhum benefício corresponde aos filtros.
              </p>
              {filtrando && (
                <Button variant="link" onClick={() => setFiltros(FILTROS_PADRAO)} className="mt-2">
                  Limpar filtros
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>UF</TableHead>
                  <TableHead>Código / Nome</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Percentual</TableHead>
                  <TableHead>Base legal</TableHead>
                  <TableHead>Vigência</TableHead>
                  <TableHead>Situação</TableHead>
                  {isAdminGlobal && <TableHead className="text-right">Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((item) => {
                  const vigente = beneficioVigente(item, hoje);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.uf ?? '—'}</TableCell>
                      <TableCell>
                        <div className="font-medium">{item.nome}</div>
                        <div className="text-xs text-muted-foreground">{item.codigo}</div>
                      </TableCell>
                      <TableCell>{rotuloTipoBeneficio(item.tipo)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarPercentualBeneficio(item.percentual)}
                      </TableCell>
                      <TableCell>{item.base_legal ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(item.vigente_de)} →{' '}
                        {item.vigente_ate ? formatDate(item.vigente_ate) : 'em aberto'}
                      </TableCell>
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
                            aria-label={`Editar benefício ${item.codigo}`}
                            onClick={() => abrirEdicao(item)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {podeEncerrar(item, hoje) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Encerrar vigência de ${item.codigo}`}
                              onClick={() => encerrar(item)}
                            >
                              <CalendarX className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={`Excluir benefício ${item.codigo}`}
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

      <BeneficioFiscalDialog
        aberto={dialogAberto}
        onFechar={() => setDialogAberto(false)}
        onSalvar={salvar}
        salvando={criar.isPending || atualizar.isPending}
        beneficio={emEdicao}
      />

      {confirmDialog}
    </>
  );
}
