import { useState } from 'react';
import { Loader2, MailX, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { QueryBoundary } from '@/components/ui/query-boundary';
import { useAuth } from '@/hooks/useAuth';
import { useConvitesContador, useRevogarConviteContador } from '@/hooks/useConvitesContador';
import { formatDate, formatDateTime } from '@/lib/formatters';
import {
  derivarStatusConvite,
  podeRevogarConvite,
  type ConviteContador,
  type StatusConvite,
} from '@/lib/tributario/convites-contador';

type VarianteBadge = 'warning' | 'success' | 'secondary' | 'destructive';

const STATUS_UI: Record<StatusConvite, { label: string; variant: VarianteBadge }> = {
  pendente: { label: 'Pendente', variant: 'warning' },
  aceito: { label: 'Aceito', variant: 'success' },
  expirado: { label: 'Expirado', variant: 'secondary' },
  revogado: { label: 'Revogado', variant: 'destructive' },
};

interface Props {
  empresaId: string;
}

export function ConvitesContadorLista({ empresaId }: Props) {
  const { role } = useAuth();
  // Mesmo critério da RLS (has_role global admin/financeiro): sem o papel a lista viria vazia.
  const permitido = role === 'admin' || role === 'financeiro';
  const consulta = useConvitesContador(empresaId, permitido);
  const revogar = useRevogarConviteContador();
  const [alvo, setAlvo] = useState<ConviteContador | null>(null);

  if (!permitido || !empresaId) return null;

  const confirmarRevogacao = () => {
    if (!alvo) return;
    revogar.mutate(alvo.id, {
      onSuccess: () => toast.success('Convite revogado'),
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Erro ao revogar convite'),
      onSettled: () => setAlvo(null),
    });
  };

  const convites = consulta.data ?? [];

  return (
    <Card className="bg-card/50 backdrop-blur border-border/60 mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Convites enviados
        </CardTitle>
        <CardDescription>
          Convites de contador desta empresa. Revogar bloqueia o link imediatamente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QueryBoundary queries={consulta} errorTitle="Não foi possível carregar os convites">
          {convites.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum convite enviado ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expira em</TableHead>
                  <TableHead>Aceito em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {convites.map((c) => {
                  const status = derivarStatusConvite(c);
                  const ui = STATUS_UI[status];
                  return (
                    <TableRow key={c.id}>
                      <TableCell>{c.email}</TableCell>
                      <TableCell>{c.nome || '—'}</TableCell>
                      <TableCell>
                        <Badge variant={ui.variant}>{ui.label}</Badge>
                      </TableCell>
                      <TableCell>{formatDate(c.expires_at)}</TableCell>
                      <TableCell>{c.accepted_at ? formatDateTime(c.accepted_at) : '—'}</TableCell>
                      <TableCell className="text-right">
                        {podeRevogarConvite(status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAlvo(c)}
                            disabled={revogar.isPending}
                          >
                            <MailX className="h-4 w-4" /> Revogar
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </QueryBoundary>
      </CardContent>

      <AlertDialog open={!!alvo} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revogar convite?</AlertDialogTitle>
            <AlertDialogDescription>
              O link enviado para {alvo?.email} deixará de funcionar e o acesso do contador à
              empresa será bloqueado. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarRevogacao} disabled={revogar.isPending}>
              {revogar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Revogar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
