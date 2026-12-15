import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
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
import { useHistoricoEnvios } from '@/hooks/useRegrasAlerta';
import { CANAIS, ROTULO_CANAL, ROTULO_TIPO } from './regraAlertaModel';

/** `alerts_sent.status` é texto livre; estes são os estados do ciclo de entrega. */
const STATUS: ReadonlyArray<[string, string]> = [
  ['pending', 'Pendente'],
  ['sent', 'Enviado'],
  ['delivered', 'Entregue'],
  ['failed', 'Falhou'],
];

const fmt = (v: string | null) =>
  v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

function variante(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'failed') return 'destructive';
  if (status === 'delivered' || status === 'sent') return 'default';
  return 'secondary';
}

export function HistoricoEnviosTab({ habilitado }: { habilitado: boolean }) {
  const [canal, setCanal] = useState('todos');
  const [status, setStatus] = useState('todos');
  const {
    data = [],
    isLoading,
    isError,
    error,
  } = useHistoricoEnvios({ canal, status }, habilitado);

  if (!habilitado) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        O histórico de envios é restrito aos papéis administrador, gerente e operador.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Select value={canal} onValueChange={setCanal}>
          <SelectTrigger className="w-44" aria-label="Filtrar por canal">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os canais</SelectItem>
            {CANAIS.map((c) => (
              <SelectItem key={c} value={c}>
                {ROTULO_CANAL[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44" aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {STATUS.map(([valor, rotulo]) => (
              <SelectItem key={valor} value={valor}>
                {rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar o histórico: {error instanceof Error ? error.message : 'erro'}
        </p>
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nenhum envio registrado para os filtros escolhidos.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Criado em</TableHead>
              <TableHead>Alerta</TableHead>
              <TableHead>Canal</TableHead>
              <TableHead>Destinatário</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Entregue em</TableHead>
              <TableHead className="text-right">Tentativas</TableHead>
              <TableHead>Erro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{fmt(e.created_at)}</TableCell>
                <TableCell>
                  {e.alerts?.title ??
                    (e.alerts ? (ROTULO_TIPO as Record<string, string>)[e.alerts.type] : '—')}
                </TableCell>
                <TableCell>
                  {(ROTULO_CANAL as Record<string, string>)[e.channel] ?? e.channel}
                </TableCell>
                <TableCell>{e.recipient}</TableCell>
                <TableCell>
                  <Badge variant={variante(e.status)}>
                    {STATUS.find(([v]) => v === e.status)?.[1] ?? e.status}
                  </Badge>
                </TableCell>
                <TableCell>{fmt(e.delivered_at)}</TableCell>
                <TableCell className="text-right tabular-nums">{e.retry_count ?? 0}</TableCell>
                <TableCell className="max-w-64 truncate" title={e.error_message ?? undefined}>
                  {e.error_message ?? '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
