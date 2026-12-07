import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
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
import { QueryErrorState } from '@/components/ui/query-boundary';
import { useSsoUserGroups, SSO_USER_GROUPS_LIMIT } from '@/hooks/useSsoUserGroups';

const TODOS = 'todos';

/** Aba somente leitura: quem recebeu qual papel via SSO e por quê (auditoria de acesso). */
export function SSOUserGroupsTab() {
  const consulta = useSsoUserGroups();
  const [provedor, setProvedor] = useState(TODOS);
  const [papel, setPapel] = useState(TODOS);
  const linhas = useMemo(() => consulta.data ?? [], [consulta.data]);

  const provedores = useMemo(
    () => [...new Map(linhas.map((l) => [l.provider_id, l.provider_nome])).entries()],
    [linhas]
  );
  const papeis = useMemo(
    () => [...new Set(linhas.map((l) => l.matched_role).filter((r): r is string => !!r))].sort(),
    [linhas]
  );
  const filtradas = linhas.filter(
    (l) =>
      (provedor === TODOS || l.provider_id === provedor) &&
      (papel === TODOS || l.matched_role === papel)
  );

  if (consulta.isError) {
    return <QueryErrorState queries={consulta} title="Não foi possível carregar grupos e papéis" />;
  }
  if (consulta.isLoading) return <Skeleton className="h-40" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Grupos e papéis por usuário
        </CardTitle>
        <CardDescription>
          Grupos recebidos do provedor de identidade e o papel que o login SSO concedeu. Somente
          leitura: os dados são gravados pelo login SSO.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {linhas.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Nenhum usuário sincronizado via SSO ainda</p>
            <p className="mt-1 max-w-md mx-auto">
              Os registros aparecem aqui depois do primeiro login por SSO. O SSO ainda não está
              ativo em produção: configure um provedor na aba Provedores e ative-o.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-4">
              <div className="space-y-1">
                <Label htmlFor="sso-grupos-provedor" className="text-xs">
                  Provedor
                </Label>
                <Select value={provedor} onValueChange={setProvedor}>
                  <SelectTrigger
                    id="sso-grupos-provedor"
                    className="w-[220px]"
                    aria-label="Filtrar por provedor"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todos os provedores</SelectItem>
                    {provedores.map(([id, nome]) => (
                      <SelectItem key={id} value={id}>
                        {nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="sso-grupos-papel" className="text-xs">
                  Papel concedido
                </Label>
                <Select value={papel} onValueChange={setPapel}>
                  <SelectTrigger
                    id="sso-grupos-papel"
                    className="w-[220px]"
                    aria-label="Filtrar por papel"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todos os papéis</SelectItem>
                    {papeis.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Provedor</TableHead>
                  <TableHead>Grupos</TableHead>
                  <TableHead>Grupo casado</TableHead>
                  <TableHead>Papel concedido</TableHead>
                  <TableHead>Última sincronização</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtradas.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      Nenhum registro para os filtros selecionados.
                    </TableCell>
                  </TableRow>
                )}
                {filtradas.map((l) => (
                  <TableRow key={`${l.user_id}-${l.provider_id}`}>
                    <TableCell>
                      <div className="font-medium">{l.user_email ?? 'E-mail indisponível'}</div>
                      {l.user_nome && (
                        <div className="text-xs text-muted-foreground">{l.user_nome}</div>
                      )}
                    </TableCell>
                    <TableCell>{l.provider_nome}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {l.groups.length === 0 && <span className="text-muted-foreground">—</span>}
                        {l.groups.map((g) => (
                          <Badge key={g} variant="outline">
                            {g}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>{l.matched_group ?? '—'}</TableCell>
                    <TableCell>
                      {l.matched_role ? <Badge>{l.matched_role}</Badge> : <span>Papel padrão</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(l.last_synced_at), 'dd/MM/yyyy HH:mm')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {linhas.length >= SSO_USER_GROUPS_LIMIT && (
              <p className="text-xs text-muted-foreground">
                Exibindo os {SSO_USER_GROUPS_LIMIT} registros mais recentes.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
