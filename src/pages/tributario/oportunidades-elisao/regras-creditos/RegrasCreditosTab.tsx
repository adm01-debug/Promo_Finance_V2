import { useMemo, useState } from 'react';
import { Pencil, Plus, Power, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { TabsContent } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { useRegrasCreditosElisao } from '@/hooks/useRegrasCreditosElisao';
import {
  FILTROS_REGRAS_INICIAIS,
  filtrarRegrasCredito,
  type FiltrosRegrasCredito,
} from '@/lib/tributario/elisao/regras-creditos';
import {
  TIPOS_CREDITO,
  TIPO_CREDITO_LABEL,
  descreverNcmRegra,
  rotuloTipoCredito,
  type RegraCreditoInsert,
  type RegraCreditoRow,
} from '@/lib/tributario/elisao/regras-creditos-schema';
import { RegraCreditoFormDialog } from './RegraCreditoFormDialog';

/** `undefined` = diálogo fechado; `null` = criando; linha = editando. */
type EmEdicao = RegraCreditoRow | null | undefined;

const formatarAliquota = (a: number | null): string =>
  a === null ? '—' : `${a.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`;

export function RegrasCreditosTab() {
  const { isAdminGlobal } = useAuth();
  const { lista, criar, atualizar, alternarAtivo } = useRegrasCreditosElisao();
  const [filtros, setFiltros] = useState<FiltrosRegrasCredito>(FILTROS_REGRAS_INICIAIS);
  const [emEdicao, setEmEdicao] = useState<EmEdicao>(undefined);

  const todas = useMemo(() => lista.data ?? [], [lista.data]);
  const visiveis = useMemo(() => filtrarRegrasCredito(todas, filtros), [todas, filtros]);
  const tiposForaDaLista = useMemo(
    () =>
      [...new Set(todas.map((r) => r.tipo_credito).filter((t): t is string => !!t))].filter(
        (t) => !(TIPOS_CREDITO as readonly string[]).includes(t)
      ),
    [todas]
  );

  const set = (k: keyof FiltrosRegrasCredito) => (v: string) =>
    setFiltros((f) => ({ ...f, [k]: v }));

  const salvar = (payload: RegraCreditoInsert) => {
    const fechar = { onSuccess: () => setEmEdicao(undefined) };
    if (emEdicao) atualizar.mutate({ id: emEdicao.id, payload }, fechar);
    else criar.mutate(payload, fechar);
  };

  return (
    <TabsContent value="regras-credito" className="space-y-4 mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Regras de crédito tributário ({todas.length} cadastradas). A auditoria de créditos aplica
          a regra ativa mais específica para o NCM e o CST/CSOSN de cada crédito e registra qual
          foi.
        </p>
        {isAdminGlobal && (
          <Button onClick={() => setEmEdicao(null)}>
            <Plus className="h-4 w-4 mr-2" />
            Nova regra
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Buscar regra de crédito"
            className="pl-9"
            placeholder="Buscar por código, nome, NCM ou base legal"
            value={filtros.busca}
            onChange={(e) => set('busca')(e.target.value)}
          />
        </div>
        <Select value={filtros.tipo} onValueChange={set('tipo')}>
          <SelectTrigger aria-label="Filtrar por tipo de crédito">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os tipos</SelectItem>
            {TIPOS_CREDITO.map((t) => (
              <SelectItem key={t} value={t}>
                {TIPO_CREDITO_LABEL[t]}
              </SelectItem>
            ))}
            {tiposForaDaLista.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
            <SelectItem value="sem">Tipo não informado</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filtros.status} onValueChange={set('status')}>
          <SelectTrigger aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Ativas e inativas</SelectItem>
            <SelectItem value="ativas">Somente ativas</SelectItem>
            <SelectItem value="inativas">Somente inativas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {lista.isLoading ? (
        <div className="py-10 text-center text-muted-foreground" role="status">
          Carregando regras de crédito...
        </div>
      ) : lista.isError ? (
        <div role="alert" className="py-10 text-center space-y-2 border rounded-lg border-dashed">
          <p className="text-destructive">Não foi possível carregar as regras de crédito.</p>
          <Button variant="outline" onClick={() => lista.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
          {todas.length === 0
            ? 'Nenhuma regra de crédito cadastrada.'
            : 'Nenhuma regra encontrada com os filtros atuais.'}
        </div>
      ) : (
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>NCM</TableHead>
                <TableHead>CST/CSOSN</TableHead>
                <TableHead className="text-right">Alíquota</TableHead>
                <TableHead>Fundamento legal</TableHead>
                <TableHead>Status</TableHead>
                {isAdminGlobal && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.codigo}</TableCell>
                  <TableCell className="font-medium">{r.nome}</TableCell>
                  <TableCell>{rotuloTipoCredito(r.tipo_credito)}</TableCell>
                  <TableCell className="font-mono text-xs">{descreverNcmRegra(r)}</TableCell>
                  <TableCell>{r.cst_csosn ?? 'Qualquer'}</TableCell>
                  <TableCell className="text-right">{formatarAliquota(r.aliquota)}</TableCell>
                  <TableCell className="max-w-64 truncate" title={r.fundamento_legal ?? undefined}>
                    {r.fundamento_legal ?? r.base_legal ?? '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={r.ativo ? 'default' : 'secondary'}>
                      {r.ativo ? 'Ativa' : 'Inativa'}
                    </Badge>
                  </TableCell>
                  {isAdminGlobal && (
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar ${r.nome}`}
                        onClick={() => setEmEdicao(r)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`${r.ativo ? 'Desativar' : 'Ativar'} ${r.nome}`}
                        disabled={alternarAtivo.isPending}
                        onClick={() => alternarAtivo.mutate({ id: r.id, ativo: !r.ativo })}
                      >
                        <Power className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {isAdminGlobal && (
        <RegraCreditoFormDialog
          open={emEdicao !== undefined}
          onOpenChange={(o) => !o && setEmEdicao(undefined)}
          regra={emEdicao ?? null}
          existentes={todas}
          salvando={criar.isPending || atualizar.isPending}
          onSalvar={salvar}
        />
      )}
    </TabsContent>
  );
}
