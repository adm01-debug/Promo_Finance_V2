import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertCircle, History, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { listarAuditoriaResetSenha } from '@/lib/seguranca/tokens-conta-api';
import { avaliarToken, ROTULO_STATUS_TOKEN, type StatusToken } from '@/lib/seguranca/tokens-conta';

const VARIANTE: Record<StatusToken, 'default' | 'secondary' | 'outline'> = {
  ativo: 'default',
  usado: 'secondary',
  expirado: 'outline',
};

const fmt = (iso: string | null) =>
  iso ? format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : '—';

/** Admin: histórico de resets aprovados (emissão, expiração, uso e IP). */
export function AuditoriaResetSenha() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['auditoria-reset-senha'],
    queryFn: () => listarAuditoriaResetSenha(100),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Auditoria de Reset de Senha
        </CardTitle>
        <CardDescription>
          Emissão, expiração e uso de cada link aprovado. Só o final do hash é exibido; o token em
          si nunca é armazenado em claro.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 py-6 text-sm text-destructive" role="alert">
            <AlertCircle className="h-4 w-4" />
            Não foi possível carregar a auditoria de resets.
          </div>
        ) : !data || data.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum reset de senha registrado ainda.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Emitido em</TableHead>
                <TableHead>Expira em</TableHead>
                <TableHead>Usado em</TableHead>
                <TableHead>IP</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((linha) => {
                const status = avaliarToken(
                  { expires_at: linha.expira_em, used_at: linha.usado_em },
                  new Date()
                );
                return (
                  <TableRow key={linha.id}>
                    <TableCell className="font-medium">{linha.user_email ?? '—'}</TableCell>
                    <TableCell>{fmt(linha.emitido_em)}</TableCell>
                    <TableCell>{fmt(linha.expira_em)}</TableCell>
                    <TableCell>{fmt(linha.usado_em)}</TableCell>
                    <TableCell>{linha.ip_origem ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">…{linha.token_final}</TableCell>
                    <TableCell>
                      <Badge variant={VARIANTE[status]}>{ROTULO_STATUS_TOKEN[status]}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
