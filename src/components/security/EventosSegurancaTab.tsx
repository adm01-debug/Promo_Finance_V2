import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { useDebounce } from '@/hooks/useDebounce';
import { useIpMaskPreference } from '@/hooks/useIpMaskPreference';
import {
  FILTRO_TODOS,
  SEVERIDADES_CONHECIDAS,
  useEventosSeguranca,
  useTiposEventoSeguranca,
  type EventoSeguranca,
} from '@/hooks/useEventosSeguranca';
import { formatDateTime } from '@/lib/formatters';
import { maskIp } from '@/lib/ip-mask';
import { EventoSegurancaDetalhe } from './EventoSegurancaDetalhe';

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function variantSeveridade(severity: string | null) {
  if (severity === 'critical' || severity === 'error') return 'destructive' as const;
  if (severity === 'warning') return 'outline' as const;
  return 'secondary' as const;
}

/**
 * Aba "Eventos de segurança": leitura de `public.security_audit_logs`, visível
 * só para admin global (mesmo critério da policy de SELECT).
 */
export function EventosSegurancaTab() {
  const { isAdminGlobal } = useAuth();
  const { enabled: mascararIp } = useIpMaskPreference();
  const [severity, setSeverity] = useState(FILTRO_TODOS);
  const [eventType, setEventType] = useState(FILTRO_TODOS);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selecionado, setSelecionado] = useState<EventoSeguranca | null>(null);
  const email = useDebounce(emailInput, 300);

  const { eventos, total, isLoading, error, refetch } = useEventosSeguranca(
    { severity, eventType, de, ate, email, page, pageSize },
    isAdminGlobal
  );
  const { data: tipos = [] } = useTiposEventoSeguranca(isAdminGlobal);

  const severidades = useMemo(() => {
    const extras = eventos.map((e) => e.severity).filter((s): s is string => !!s);
    return [...new Set<string>([...SEVERIDADES_CONHECIDAS, ...extras])];
  }, [eventos]);

  if (!isAdminGlobal) return null;

  const filtrando =
    severity !== FILTRO_TODOS || eventType !== FILTRO_TODOS || !!de || !!ate || !!email.trim();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const mudar =
    <T,>(setter: (v: T) => void) =>
    (valor: T) => {
      setter(valor);
      setPage(1);
    };

  const limpar = () => {
    setSeverity(FILTRO_TODOS);
    setEventType(FILTRO_TODOS);
    setDe('');
    setAte('');
    setEmailInput('');
    setPage(1);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Eventos de segurança</CardTitle>
          <CardDescription>
            Trilha somente leitura (tabela security_audit_logs), visível apenas para
            administradores.
          </CardDescription>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          aria-label="Atualizar eventos de segurança"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={severity} onValueChange={mudar(setSeverity)}>
            <SelectTrigger aria-label="Filtrar por severidade">
              <SelectValue placeholder="Severidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todas as severidades</SelectItem>
              {severidades.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={eventType} onValueChange={mudar(setEventType)}>
            <SelectTrigger aria-label="Filtrar por tipo de evento">
              <SelectValue placeholder="Tipo de evento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todos os tipos</SelectItem>
              {tipos.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="date"
            value={de}
            max={ate || undefined}
            onChange={(e) => mudar(setDe)(e.target.value)}
            aria-label="Período: de"
          />
          <Input
            type="date"
            value={ate}
            min={de || undefined}
            onChange={(e) => mudar(setAte)(e.target.value)}
            aria-label="Período: até"
          />
          <Input
            type="search"
            placeholder="Buscar por e-mail"
            value={emailInput}
            onChange={(e) => mudar(setEmailInput)(e.target.value)}
            aria-label="Buscar por e-mail"
          />
        </div>

        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <div className="space-y-2">
            <p className="text-sm text-destructive">
              Falha ao ler os eventos de segurança: {mensagemErro(error)}
            </p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}

        {!isLoading && !error && eventos.length === 0 && (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            {filtrando ? (
              <>
                <p>Nenhum evento encontrado com os filtros atuais.</p>
                <Button variant="link" onClick={limpar}>
                  Limpar filtros
                </Button>
              </>
            ) : (
              <>
                <p className="font-medium text-foreground">
                  Nenhum evento de segurança registrado.
                </p>
                <p className="mt-1">
                  A tabela está vazia e, hoje, nenhuma parte do sistema grava eventos nela. Quando
                  houver registros, eles aparecerão aqui.
                </p>
              </>
            )}
          </div>
        )}

        {!isLoading && !error && eventos.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Severidade</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead className="text-right">Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eventos.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDateTime(e.created_at)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{e.event_type}</TableCell>
                    <TableCell>
                      <Badge variant={variantSeveridade(e.severity)}>{e.severity ?? '—'}</Badge>
                    </TableCell>
                    <TableCell>{e.user_email ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {maskIp(e.ip_address, mascararIp)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelecionado(e)}
                        aria-label={`Ver detalhe do evento ${e.event_type}`}
                      >
                        Ver
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              currentPage={page}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={total}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setPage(1);
              }}
            />
          </>
        )}
      </CardContent>
      <EventoSegurancaDetalhe
        evento={selecionado}
        mascararIp={mascararIp}
        onClose={() => setSelecionado(null)}
      />
    </Card>
  );
}
