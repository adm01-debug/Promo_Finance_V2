import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, ExternalLink, History, RefreshCw, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { supabase } from '@/integrations/supabase/client';
import { useAllEmpresas } from '@/hooks/useEmpresas';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { Database } from '@/integrations/supabase/types';

type Registro = Database['public']['Tables']['registro_operacional']['Row'];
type Evento = Database['public']['Tables']['registro_operacional_eventos']['Row'];

type BadgeVariant = 'info' | 'warning' | 'success' | 'outline' | 'secondary' | 'destructive';

const STATUS_INFO: Record<string, { label: string; variant: BadgeVariant }> = {
  aberto: { label: 'Aberto', variant: 'info' },
  em_andamento: { label: 'Em andamento', variant: 'warning' },
  concluido: { label: 'Concluído', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'outline' },
};

const PRIORIDADE_INFO: Record<string, { label: string; variant: BadgeVariant }> = {
  baixa: { label: 'Baixa', variant: 'outline' },
  media: { label: 'Média', variant: 'secondary' },
  alta: { label: 'Alta', variant: 'warning' },
  urgente: { label: 'Urgente', variant: 'destructive' },
};

const TIPO_LABEL: Record<string, string> = {
  'tributario.analise': 'Análise Tributária',
  'sped.gerado': 'SPED Contábil',
  'anomalia.revisada': 'Revisão de Anomalia',
  'boleto.enviado': 'Boleto',
  'elisao.tarefa': 'Tarefa de Elisão',
};

const EVENTO_LABEL: Record<string, string> = {
  criado: 'Criado',
  atualizado: 'Atualizado',
  barramento_falhou: 'Falha no barramento',
};

const STATUS_FILTROS = ['aberto', 'em_andamento', 'concluido', 'cancelado'];

function statusInfo(status: string) {
  return STATUS_INFO[status] ?? { label: status, variant: 'outline' as BadgeVariant };
}

function prioridadeInfo(prioridade: string) {
  return PRIORIDADE_INFO[prioridade] ?? { label: prioridade, variant: 'outline' as BadgeVariant };
}

/** Link para o objeto de origem quando o fato guarda uma rota interna ou anexo https. */
function linkContextual(dados: unknown): { to?: string; href?: string } {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return {};
  const d = dados as Record<string, unknown>;
  const drillUrl = typeof d.drillUrl === 'string' ? d.drillUrl : null;
  const anexo =
    typeof d.link === 'string' ? d.link : typeof d.signedUrl === 'string' ? d.signedUrl : null;
  if (drillUrl && drillUrl.startsWith('/') && !drillUrl.startsWith('//')) return { to: drillUrl };
  if (anexo && /^https?:\/\//.test(anexo)) return { href: anexo };
  return {};
}

export default function RegistroOperacional() {
  const [searchParams, setSearchParams] = useSearchParams();
  const registroParam = searchParams.get('registro');

  const [empresaId, setEmpresaId] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('todos');
  const [statusFiltro, setStatusFiltro] = useState('todos');
  const [busca, setBusca] = useState('');

  const empresasQuery = useAllEmpresas();
  const empresas = useMemo(() => empresasQuery.data ?? [], [empresasQuery.data]);

  // Quando a tela é aberta por link direto (?registro=<id>), descobre a empresa
  // do fato para autorizar a consulta na edge function.
  const registroRaizQuery = useQuery({
    queryKey: ['registro-operacional', 'por-id', registroParam],
    enabled: !!registroParam,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('registro_operacional')
        .select('id, empresa_id')
        .eq('id', registroParam as string)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const empresaDoRegistro = registroRaizQuery.data?.empresa_id ?? '';

  const aplicouLinkRef = useRef(false);
  useEffect(() => {
    if (!aplicouLinkRef.current && empresaDoRegistro) {
      aplicouLinkRef.current = true;
      setEmpresaId(empresaDoRegistro);
      return;
    }
    if (!empresaId && empresas.length > 0) setEmpresaId(empresas[0].id);
  }, [empresaDoRegistro, empresas, empresaId]);

  const registrosQuery = useQuery({
    queryKey: ['registro-operacional', 'lista', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('registro_operacional')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('atualizado_em', { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as Registro[];
    },
  });

  const registros = useMemo(() => {
    const lista = registrosQuery.data ?? [];
    const termo = busca.trim().toLowerCase();
    return lista.filter((r) => {
      if (tipoFiltro !== 'todos' && r.tipo !== tipoFiltro) return false;
      if (statusFiltro !== 'todos' && r.status !== statusFiltro) return false;
      if (!termo) return true;
      return (
        r.titulo.toLowerCase().includes(termo) || (r.resumo ?? '').toLowerCase().includes(termo)
      );
    });
  }, [registrosQuery.data, busca, tipoFiltro, statusFiltro]);

  const detalheQuery = useQuery({
    queryKey: ['registro-operacional', 'detalhe', empresaDoRegistro, registroParam],
    enabled: !!registroParam && !!empresaDoRegistro,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{
        success?: boolean;
        registro?: Registro;
        eventos?: Evento[];
      }>('registro-operacional', {
        body: {
          action: 'consultar',
          empresaId: empresaDoRegistro,
          registroId: registroParam,
        },
      });
      if (error) throw error;
      if (!data?.success || !data.registro) throw new Error('Registro não encontrado');
      return { registro: data.registro, eventos: data.eventos ?? [] };
    },
  });

  const abrirRegistro = (id: string) => {
    const p = new URLSearchParams(searchParams);
    p.set('registro', id);
    setSearchParams(p, { replace: true });
  };

  const fecharRegistro = () => {
    const p = new URLSearchParams(searchParams);
    p.delete('registro');
    setSearchParams(p, { replace: true });
  };

  const recarregar = () => {
    void registrosQuery.refetch();
    if (registroParam) void detalheQuery.refetch();
  };

  const filtrosAtivos = tipoFiltro !== 'todos' || statusFiltro !== 'todos' || busca.trim() !== '';
  const detalhe = detalheQuery.data ?? null;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <PageHeader
        title="Registro Operacional"
        subtitle="Caderno de fatos da operação financeira: análises tributárias, SPED, boletos, anomalias e tarefas de elisão — o registro nativo que substitui o Bitrix24."
        icon={ClipboardList}
        actions={
          <Button variant="outline" onClick={recarregar} disabled={registrosQuery.isFetching}>
            <RefreshCw
              className={cn('h-4 w-4 mr-2', registrosQuery.isFetching && 'animate-spin')}
            />
            Atualizar
          </Button>
        }
      />

      <Card>
        <CardContent className="pt-6">
          {empresasQuery.isError ? (
            <ErrorState
              title="Não foi possível carregar as empresas"
              description={(empresasQuery.error as Error)?.message}
              onRetry={() => void empresasQuery.refetch()}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="registro-empresa"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Empresa
                </label>
                <Select value={empresaId || undefined} onValueChange={setEmpresaId}>
                  <SelectTrigger id="registro-empresa">
                    <SelectValue placeholder="Selecione a empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {empresas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.razao_social}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="registro-tipo"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Tipo de fato
                </label>
                <Select value={tipoFiltro} onValueChange={setTipoFiltro}>
                  <SelectTrigger id="registro-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    {Object.entries(TIPO_LABEL).map(([tipo, label]) => (
                      <SelectItem key={tipo} value={tipo}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="registro-status"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Status
                </label>
                <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                  <SelectTrigger id="registro-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    {STATUS_FILTROS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {statusInfo(status).label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="registro-busca"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Buscar
                </label>
                <Input
                  id="registro-busca"
                  placeholder="Título ou resumo"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className={cn('space-y-3', registroParam ? 'lg:col-span-2' : 'lg:col-span-5')}>
          {!empresaId && !empresasQuery.isLoading && !empresasQuery.isError ? (
            <EmptyState
              icon={ClipboardList}
              title="Selecione uma empresa"
              description="Os fatos registrados são sempre vinculados a uma empresa do grupo."
            />
          ) : registrosQuery.isError ? (
            <ErrorState
              title="Não foi possível carregar o Registro Operacional"
              description={(registrosQuery.error as Error)?.message}
              onRetry={() => void registrosQuery.refetch()}
            />
          ) : registrosQuery.isLoading || (empresasQuery.isLoading && !empresaId) ? (
            <div className="space-y-3" aria-busy="true" aria-live="polite">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : registros.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={
                filtrosAtivos ? 'Nenhum fato encontrado com os filtros' : 'Nenhum fato registrado'
              }
              description={
                filtrosAtivos
                  ? 'Ajuste os filtros para ver outros fatos desta empresa.'
                  : 'Análises tributárias, gerações de SPED, boletos, revisões de anomalias e tarefas de elisão registradas aparecem aqui.'
              }
            />
          ) : (
            registros.map((r) => {
              const s = statusInfo(r.status);
              const p = prioridadeInfo(r.prioridade);
              const selecionado = registroParam === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => abrirRegistro(r.id)}
                  aria-pressed={selecionado}
                  className={cn(
                    'w-full rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selecionado && 'border-primary ring-1 ring-primary'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{TIPO_LABEL[r.tipo] ?? r.tipo}</Badge>
                        <Badge variant={s.variant}>{s.label}</Badge>
                        {r.prioridade !== 'media' && <Badge variant={p.variant}>{p.label}</Badge>}
                      </div>
                      <p className="font-medium leading-snug">{r.titulo}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      {r.valor !== null && (
                        <div className="text-sm font-semibold text-primary">
                          {formatCurrency(Number(r.valor))}
                        </div>
                      )}
                      <div className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(r.atualizado_em)}
                      </div>
                    </div>
                  </div>
                  {r.resumo && (
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{r.resumo}</p>
                  )}
                </button>
              );
            })
          )}
        </div>

        {registroParam && (
          <div className="lg:col-span-3">
            <Card className="lg:sticky lg:top-4">
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <CardTitle className="text-lg">Detalhe do fato</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={fecharRegistro}
                  aria-label="Fechar detalhe"
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                {registroRaizQuery.isError ? (
                  <ErrorState
                    title="Não foi possível abrir o registro"
                    description={(registroRaizQuery.error as Error)?.message}
                    onRetry={() => void registroRaizQuery.refetch()}
                  />
                ) : registroRaizQuery.isLoading ? (
                  <div className="space-y-3" aria-busy="true" aria-live="polite">
                    <Skeleton className="h-8 w-2/3" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : !registroRaizQuery.data ? (
                  <EmptyState
                    icon={ClipboardList}
                    title="Registro não encontrado"
                    description="O fato não existe ou você não tem acesso à empresa dele."
                  />
                ) : detalheQuery.isError ? (
                  <ErrorState
                    title="Não foi possível carregar o detalhe"
                    description={(detalheQuery.error as Error)?.message}
                    onRetry={() => void detalheQuery.refetch()}
                  />
                ) : !detalhe || detalheQuery.isLoading ? (
                  <div className="space-y-3" aria-busy="true" aria-live="polite">
                    <Skeleton className="h-8 w-2/3" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-32 w-full" />
                  </div>
                ) : (
                  <DetalheRegistro
                    registro={detalhe.registro}
                    eventos={detalhe.eventos}
                    empresaNome={
                      empresas.find((e) => e.id === detalhe.registro.empresa_id)?.razao_social ??
                      detalhe.registro.empresa_id
                    }
                  />
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function DetalheRegistro({
  registro,
  eventos,
  empresaNome,
}: {
  registro: Registro;
  eventos: Evento[];
  empresaNome: string;
}) {
  const s = statusInfo(registro.status);
  const p = prioridadeInfo(registro.prioridade);
  const ctx = linkContextual(registro.dados);
  const dados =
    registro.dados && typeof registro.dados === 'object' && !Array.isArray(registro.dados)
      ? (registro.dados as Record<string, unknown>)
      : {};
  const temDados = Object.keys(dados).length > 0;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{TIPO_LABEL[registro.tipo] ?? registro.tipo}</Badge>
          <Badge variant={s.variant}>{s.label}</Badge>
          <Badge variant={p.variant}>Prioridade: {p.label}</Badge>
        </div>
        <h2 className="text-xl font-semibold leading-snug">{registro.titulo}</h2>
        {registro.resumo && (
          <p className="whitespace-pre-line text-sm text-muted-foreground">{registro.resumo}</p>
        )}
      </div>

      {(ctx.to || ctx.href) && (
        <div className="flex flex-wrap gap-2">
          {ctx.to && (
            <Button asChild variant="outline" size="sm">
              <Link to={ctx.to}>
                Abrir origem
                <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
              </Link>
            </Button>
          )}
          {ctx.href && (
            <Button asChild variant="outline" size="sm">
              <a href={ctx.href} target="_blank" rel="noopener noreferrer">
                Abrir anexo
                <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
              </a>
            </Button>
          )}
        </div>
      )}

      <dl className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/20 p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Empresa</dt>
          <dd className="font-medium">{empresaNome}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Valor</dt>
          <dd className="font-medium">
            {registro.valor !== null ? formatCurrency(Number(registro.valor)) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Criado em</dt>
          <dd>{formatDateTime(registro.criado_em)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Atualizado em</dt>
          <dd>{formatDateTime(registro.atualizado_em)}</dd>
        </div>
        {registro.concluido_em && (
          <div>
            <dt className="text-xs text-muted-foreground">Concluído em</dt>
            <dd>{formatDateTime(registro.concluido_em)}</dd>
          </div>
        )}
        {registro.origem_tabela && (
          <div>
            <dt className="text-xs text-muted-foreground">Origem</dt>
            <dd className="font-mono text-xs break-all">
              {registro.origem_tabela}
              {registro.origem_id ? ` · ${registro.origem_id}` : ''}
            </dd>
          </div>
        )}
        {registro.chave_unica && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Chave</dt>
            <dd className="font-mono text-xs break-all">{registro.chave_unica}</dd>
          </div>
        )}
      </dl>

      {temDados && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">Dados do fato</summary>
          <pre className="mt-3 max-h-72 overflow-auto rounded-md bg-muted/40 p-3 text-xs">
            {JSON.stringify(dados, null, 2)}
          </pre>
        </details>
      )}

      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4" />
          Linha do tempo ({eventos.length})
        </h3>
        {eventos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum evento registrado.</p>
        ) : (
          <ol className="space-y-3 border-l pl-4">
            {eventos.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{EVENTO_LABEL[e.tipo] ?? e.tipo}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(e.criado_em)}
                  </span>
                </div>
                {e.mensagem && <p className="mt-1 text-sm">{e.mensagem}</p>}
                {e.autor_id && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Autor: {e.autor_id.slice(0, 8)}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
