import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Network, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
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
import { useIpWhitelist, type IpWhitelistRow } from '@/hooks/useIpWhitelist';
import type { IpWhitelistFormData } from '@/lib/ip-whitelist-schema';
import { IpWhitelistDialog } from './IpWhitelistDialog';

const mensagem = (erro: unknown, padrao: string) =>
  erro instanceof Error && erro.message ? `${padrao}: ${erro.message}` : padrao;

export function IpWhitelistPanel() {
  // A RLS de escrita exige admin em `user_roles` (has_role global); o papel
  // bruto `manager` só lê. `isAdminGlobal` é o mesmo critério da policy.
  const { isAdminGlobal } = useAuth();
  const { lista, criar, alternar, excluir } = useIpWhitelist();
  const [dialogAberto, setDialogAberto] = useState(false);
  const { confirmar, confirmDialog } = useConfirm();

  const adicionar = (dados: IpWhitelistFormData) =>
    criar.mutate(dados, {
      onSuccess: () => {
        setDialogAberto(false);
        toast.success('IP adicionado à lista');
      },
      onError: (e) => toast.error(mensagem(e, 'Erro ao adicionar IP')),
    });

  const trocarAtivo = (linha: IpWhitelistRow, ativo: boolean) =>
    alternar.mutate(
      { id: linha.id, is_active: ativo },
      {
        onSuccess: () => toast.success(ativo ? 'IP ativado' : 'IP desativado'),
        onError: (e) => toast.error(mensagem(e, 'Erro ao atualizar IP')),
      }
    );

  const remover = (linha: IpWhitelistRow) =>
    confirmar(
      {
        title: `Excluir ${linha.ip_address} da lista?`,
        description: 'O cadastro é apagado e não há como desfazer.',
        confirmText: 'Excluir',
        variant: 'danger',
      },
      () =>
        excluir.mutate(linha.id, {
          onSuccess: () => toast.success('IP excluído da lista'),
          onError: (e) => toast.error(mensagem(e, 'Erro ao excluir IP')),
        })
    );

  const linhas = lista.data ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="h-5 w-5 text-primary" />
            <CardTitle>IPs permitidos</CardTitle>
          </div>
          {isAdminGlobal && (
            <Button variant="outline" size="sm" onClick={() => setDialogAberto(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar IP
            </Button>
          )}
        </div>
        <CardDescription>
          Cadastro de endereços IP e faixas CIDR autorizados.
          {!isAdminGlobal && ' Somente leitura: apenas administradores editam.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 p-4 rounded-lg border border-warning/50 bg-warning/10">
          <AlertTriangle className="h-5 w-5 text-warning mt-0.5" />
          <p className="text-sm text-warning/90">
            Esta lista é apenas cadastro e administração. Hoje nenhuma função do login consulta
            estes IPs; a aplicação dela no login depende de configuração separada.
          </p>
        </div>

        {lista.isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : lista.isError ? (
          <div role="alert" className="py-8 text-center text-destructive">
            Erro ao carregar os IPs permitidos.
          </div>
        ) : linhas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center border rounded-lg bg-muted/30">
            <Network className="h-12 w-12 text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Nenhum IP cadastrado</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>IP</TableHead>
                <TableHead>CIDR</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Status</TableHead>
                {isAdminGlobal && <TableHead className="w-24 text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((linha) => (
                <TableRow key={linha.id}>
                  <TableCell className="font-mono">{linha.ip_address}</TableCell>
                  <TableCell className="font-mono">{linha.cidr_range ?? '—'}</TableCell>
                  <TableCell>{linha.description}</TableCell>
                  <TableCell>
                    {isAdminGlobal ? (
                      <Switch
                        checked={linha.is_active ?? false}
                        aria-label={`Ativar ${linha.ip_address}`}
                        onCheckedChange={(ativo) => trocarAtivo(linha, ativo)}
                        disabled={alternar.isPending}
                      />
                    ) : (
                      <Badge variant={linha.is_active ? 'default' : 'secondary'}>
                        {linha.is_active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    )}
                  </TableCell>
                  {isAdminGlobal && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir ${linha.ip_address}`}
                        onClick={() => remover(linha)}
                        disabled={excluir.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <IpWhitelistDialog
        open={dialogAberto}
        isSubmitting={criar.isPending}
        onOpenChange={setDialogAberto}
        onSubmit={adicionar}
      />
      {confirmDialog}
    </Card>
  );
}
