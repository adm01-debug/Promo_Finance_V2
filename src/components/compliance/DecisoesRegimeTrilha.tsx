import { Fragment, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateTime } from '@/lib/formatters';
import {
  useTrilhaDecisoesRegime,
  type DecisaoRegimeRow,
  type FiltroIA,
  type OrdemTrilha,
} from '@/hooks/useTrilhaDecisoesRegime';

const POR_PAGINA = 25;

const ACOES: { value: string; label: string }[] = [
  { value: 'simulated', label: 'Simulação' },
  { value: 'cache_hit', label: 'Cache (reuso)' },
  { value: 'decided', label: 'Decisão' },
  { value: 'exported', label: 'Exportação' },
];

const rotuloAcao = (a: string) => ACOES.find((x) => x.value === a)?.label ?? a;

function nomeEmpresa(r: DecisaoRegimeRow) {
  return r.empresa?.nome_fantasia || r.empresa?.razao_social || '—';
}

function competencia(r: DecisaoRegimeRow) {
  if (r.ano == null || r.mes == null) return '—';
  return `${String(r.mes).padStart(2, '0')}/${r.ano}`;
}

function BlocoTexto({ titulo, texto }: { titulo: string; texto: string | null }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
      <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2 text-xs max-h-64 overflow-auto">
        {texto && texto.trim() ? texto : '—'}
      </pre>
    </div>
  );
}

export function DecisoesRegimeTrilha() {
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [acao, setAcao] = useState('todas');
  const [ia, setIa] = useState<FiltroIA>('todos');
  const [ordem, setOrdem] = useState<OrdemTrilha>('desc');
  const [pagina, setPagina] = useState(1);
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());

  const { data, isLoading, isError, error, isPlaceholderData, refetch } = useTrilhaDecisoesRegime({
    inicio: inicio || undefined,
    fim: fim || undefined,
    acao,
    ia,
    ordem,
    pagina,
    porPagina: POR_PAGINA,
  });

  useEffect(() => {
    setPagina(1);
  }, [inicio, fim, acao, ia, ordem]);

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const alternar = (id: string) =>
    setExpandidos((prev) => {
      const prox = new Set(prev);
      if (prox.has(id)) prox.delete(id);
      else prox.add(id);
      return prox;
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2 p-3 border rounded-md bg-muted/30">
        <div>
          <label htmlFor="dr-inicio" className="text-xs text-muted-foreground block mb-1">
            Início
          </label>
          <Input
            id="dr-inicio"
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className="w-40"
          />
        </div>
        <div>
          <label htmlFor="dr-fim" className="text-xs text-muted-foreground block mb-1">
            Fim
          </label>
          <Input
            id="dr-fim"
            type="date"
            value={fim}
            onChange={(e) => setFim(e.target.value)}
            className="w-40"
          />
        </div>
        <div>
          <span className="text-xs text-muted-foreground block mb-1">Ação</span>
          <Select value={acao} onValueChange={setAcao}>
            <SelectTrigger className="w-40" aria-label="Filtrar por ação">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              {ACOES.map((a) => (
                <SelectItem key={a.value} value={a.value}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="text-xs text-muted-foreground block mb-1">Justificado por IA</span>
          <Select value={ia} onValueChange={(v) => setIa(v as FiltroIA)}>
            <SelectTrigger className="w-44" aria-label="Filtrar por justificativa de IA">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="sim">Com justificativa de IA</SelectItem>
              <SelectItem value="nao">Sem justificativa de IA</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between p-3 border-b">
            <span className="text-sm text-muted-foreground" role="status" aria-live="polite">
              {isLoading
                ? 'Carregando...'
                : isPlaceholderData
                  ? 'Atualizando…'
                  : `${total.toLocaleString('pt-BR')} decisões`}
            </span>
          </div>

          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-8 text-center space-y-3" role="alert">
              <p className="text-sm text-destructive">
                Não foi possível carregar a trilha de decisões de regime.
              </p>
              <p className="text-xs text-muted-foreground">
                {(error as { message?: string } | null)?.message}
              </p>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-3 h-8 gap-1"
                      onClick={() => setOrdem((o) => (o === 'desc' ? 'asc' : 'desc'))}
                      aria-label={`Ordenar por data (${ordem === 'desc' ? 'mais recentes primeiro' : 'mais antigos primeiro'})`}
                    >
                      Data/Hora
                      {ordem === 'desc' ? (
                        <ArrowDown className="h-3 w-3" />
                      ) : (
                        <ArrowUp className="h-3 w-3" />
                      )}
                    </Button>
                  </TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Justificado por IA</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const aberto = expandidos.has(r.id);
                  return (
                    <Fragment key={r.id}>
                      <TableRow>
                        <TableCell className="text-sm">{formatDateTime(r.created_at)}</TableCell>
                        <TableCell className="text-sm">{nomeEmpresa(r)}</TableCell>
                        <TableCell className="text-sm">{competencia(r)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{rotuloAcao(r.action)}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={r.is_ai_justified ? 'default' : 'secondary'}>
                            {r.is_ai_justified ? 'Sim' : 'Não'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            aria-label={aberto ? 'Recolher detalhes' : 'Expandir detalhes'}
                            aria-expanded={aberto}
                            size="icon"
                            variant="ghost"
                            onClick={() => alternar(r.id)}
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${aberto ? 'rotate-180' : ''}`}
                            />
                          </Button>
                        </TableCell>
                      </TableRow>
                      {aberto && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell colSpan={6}>
                            <div className="grid gap-3 lg:grid-cols-3">
                              <BlocoTexto
                                titulo="Parâmetros"
                                texto={
                                  r.parameters == null
                                    ? null
                                    : JSON.stringify(r.parameters, null, 2)
                                }
                              />
                              <BlocoTexto titulo="Prompt" texto={r.prompt} />
                              <BlocoTexto titulo="Resposta" texto={r.response} />
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Nenhuma decisão de regime registrada.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}

          <div className="flex items-center justify-between p-3 border-t">
            <span className="text-xs text-muted-foreground">
              Página {pagina} de {totalPaginas}
            </span>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="outline"
                aria-label="Página anterior"
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => p - 1)}
              >
                <ChevronLeft className="h-3 w-3" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label="Próxima página"
                disabled={pagina >= totalPaginas}
                onClick={() => setPagina((p) => p + 1)}
              >
                <ChevronRight className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
