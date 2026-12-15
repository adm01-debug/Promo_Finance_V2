import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { useRegimesTributariosEmpresa } from '@/hooks/useRegimesTributariosEmpresa';
import { RegimeTributarioFormDialog } from './RegimeTributarioFormDialog';
import {
  alteraCadastroDaEmpresa,
  formatarData,
  formatarPercentual,
  nomeDoRegime,
  regimeCanonico,
  valoresDoPayload,
  valoresIniciais,
  type RegimeFormValues,
  type RegimePayload,
  type RegimeTributarioRow,
} from './regimeTributario.helpers';

type Fluxo =
  | { etapa: 'form'; registro: RegimeTributarioRow | null; rascunho: RegimeFormValues | null }
  | { etapa: 'confirmar'; registro: RegimeTributarioRow | null; payload: RegimePayload }
  | { etapa: 'excluir'; registro: RegimeTributarioRow }
  | null;

export function RegimeTributarioSection({ empresaId }: { empresaId: string | null | undefined }) {
  const { hasRole, isRoleLoading } = useAuth();
  const { lista, regimeAtual, salvar, excluir } = useRegimesTributariosEmpresa(empresaId);
  const [fluxo, setFluxo] = useState<Fluxo>(null);

  // Escrita só para admin/financeiro (o cliente normaliza contador/manager para financeiro);
  // a RLS da tabela libera qualquer vínculo ativo na empresa, então o gate é só da UI.
  const podeEscrever = !isRoleLoading && hasRole(['admin', 'financeiro']);
  const registros = lista.data ?? [];
  const atualNome = nomeDoRegime(regimeAtual.data);

  const confirmarSalvar = async () => {
    if (fluxo?.etapa !== 'confirmar') return;
    try {
      await salvar.mutateAsync({ id: fluxo.registro?.id, payload: fluxo.payload });
      setFluxo(null);
    } catch {
      // toast de erro já emitido pelo hook; mantém a confirmação aberta para nova tentativa.
    }
  };

  const confirmarExcluir = async () => {
    if (fluxo?.etapa !== 'excluir') return;
    try {
      await excluir.mutateAsync(fluxo.registro.id);
      setFluxo(null);
    } catch {
      // toast de erro já emitido pelo hook.
    }
  };

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Regime tributário e reduções CBS/IBS</CardTitle>
          <CardDescription>
            Histórico de vigência por data de início. Regime atual no cadastro da empresa:{' '}
            <strong>{regimeAtual.data ? atualNome : 'não informado'}</strong>.
          </CardDescription>
        </div>
        {podeEscrever && empresaId && (
          <Button onClick={() => setFluxo({ etapa: 'form', registro: null, rascunho: null })}>
            <Plus className="mr-2 h-4 w-4" />
            Novo regime
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!empresaId ? (
          <p className="text-sm text-muted-foreground">
            Selecione uma empresa para ver e cadastrar regimes tributários.
          </p>
        ) : lista.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : lista.error ? (
          <Alert variant="error">
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>Erro ao carregar regimes tributários: {(lista.error as Error).message}</span>
              <Button size="sm" variant="outline" onClick={() => lista.refetch()}>
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        ) : registros.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum regime tributário cadastrado para esta empresa.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Início da vigência</TableHead>
                <TableHead>Regime</TableHead>
                <TableHead>Redução CBS</TableHead>
                <TableHead>Redução IBS</TableHead>
                <TableHead>Situação</TableHead>
                {podeEscrever && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {registros.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatarData(r.data_inicio)}</TableCell>
                  <TableCell>{r.regime_nome}</TableCell>
                  <TableCell>{formatarPercentual(r.reducao_cbs)}</TableCell>
                  <TableCell>{formatarPercentual(r.reducao_ibs)}</TableCell>
                  <TableCell>
                    <Badge variant={r.ativo === false ? 'secondary' : 'default'}>
                      {r.ativo === false ? 'Inativo' : 'Ativo'}
                    </Badge>
                  </TableCell>
                  {podeEscrever && (
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar regime ${r.regime_nome}`}
                        onClick={() => setFluxo({ etapa: 'form', registro: r, rascunho: null })}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Excluir regime ${r.regime_nome}`}
                        onClick={() => setFluxo({ etapa: 'excluir', registro: r })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!podeEscrever && !isRoleLoading && empresaId && (
          <p className="text-xs text-muted-foreground">
            Somente administrador e financeiro/contador da empresa podem alterar o regime
            tributário.
          </p>
        )}
      </CardContent>

      {fluxo?.etapa === 'form' && (
        <RegimeTributarioFormDialog
          editando={!!fluxo.registro}
          inicial={fluxo.rascunho ?? valoresIniciais(fluxo.registro)}
          nomeForaDoPadrao={
            fluxo.registro && !regimeCanonico(fluxo.registro.regime_nome)
              ? fluxo.registro.regime_nome
              : null
          }
          onCancelar={() => setFluxo(null)}
          onValidado={(payload) =>
            setFluxo({ etapa: 'confirmar', registro: fluxo.registro, payload })
          }
        />
      )}

      {fluxo?.etapa === 'confirmar' && (
        <ConfirmDialog
          open
          variant={
            alteraCadastroDaEmpresa(fluxo.payload.regime_nome, fluxo.payload.ativo)
              ? 'warning'
              : 'default'
          }
          title="Confirmar regime tributário"
          description={
            alteraCadastroDaEmpresa(fluxo.payload.regime_nome, fluxo.payload.ativo)
              ? `Ao salvar, o regime tributário no cadastro da empresa passará de "${atualNome}" para "${fluxo.payload.regime_nome}", imediatamente e independentemente da data de início informada. Isso afeta apurações e relatórios.`
              : 'Este registro não altera o regime do cadastro da empresa (está inativo ou o nome não é um regime padrão).'
          }
          confirmLabel="Salvar"
          cancelLabel="Voltar"
          isLoading={salvar.isPending}
          onConfirm={confirmarSalvar}
          onOpenChange={() =>
            setFluxo({
              etapa: 'form',
              registro: fluxo.registro,
              rascunho: valoresDoPayload(fluxo.payload),
            })
          }
        />
      )}

      {fluxo?.etapa === 'excluir' && (
        <ConfirmDialog
          open
          variant="danger"
          title="Excluir registro de regime"
          description={`Excluir "${fluxo.registro.regime_nome}" (início ${formatarData(fluxo.registro.data_inicio)}) apaga o registro do histórico e não tem volta. O regime atual do cadastro da empresa ("${atualNome}") não é revertido.`}
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          isLoading={excluir.isPending}
          onConfirm={confirmarExcluir}
          onOpenChange={() => setFluxo(null)}
        />
      )}
    </Card>
  );
}
