import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';

import { useAuth } from '@/hooks/useAuth';
import { useConfirm } from '@/hooks/useConfirm';
import {
  useAtualizarRegraDuplicidade,
  useConfiguracaoDuplicidadeAtiva,
  useCriarRegraDuplicidade,
  useExcluirRegraDuplicidade,
  useRegrasDuplicidade,
  type RegraDuplicidade,
} from '@/hooks/financial/useRegrasDuplicidade';
import {
  camposDesconhecidos,
  descreverCampos,
  descreverTempo,
  idsRegrasRepetidas,
  resolverOrigemRegras,
  type RegraDuplicidadeInput,
} from '@/lib/duplicidade/regras';
import { formatDate } from '@/lib/formatters';
import { RegraDuplicidadeDialog } from './RegraDuplicidadeDialog';

/**
 * Regras de bloqueio por empresa (`regras_duplicidade`): quais campos comparar, por quanto
 * tempo bloquear e se a regra está ativa. O banco (`avaliar_regras_duplicidade_pagar`)
 * lê estas regras; sem nenhuma ativa, cai na configuração antiga de `configuracoes_duplicidade`.
 */
export function RegrasBloqueioDuplicidadePanel() {
  const { currentEmpresaId, isFinanceiro } = useAuth();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<RegraDuplicidade | null>(null);

  const { confirmar, confirmDialog } = useConfirm();
  const { data: regras = [], isLoading, isError, error } = useRegrasDuplicidade(currentEmpresaId);
  const { data: configuracao } = useConfiguracaoDuplicidadeAtiva(currentEmpresaId);
  const criar = useCriarRegraDuplicidade(currentEmpresaId);
  const atualizar = useAtualizarRegraDuplicidade();
  const excluir = useExcluirRegraDuplicidade();

  const repetidas = useMemo(() => idsRegrasRepetidas(regras), [regras]);
  const origem = useMemo(() => resolverOrigemRegras(regras, configuracao), [regras, configuracao]);

  const abrirNova = () => {
    setEmEdicao(null);
    setDialogAberto(true);
  };

  const abrirEdicao = (regra: RegraDuplicidade) => {
    setEmEdicao(regra);
    setDialogAberto(true);
  };

  const salvar = (input: RegraDuplicidadeInput) => {
    if (emEdicao) {
      atualizar.mutate({ id: emEdicao.id, ...input }, { onSuccess: () => setDialogAberto(false) });
      return;
    }
    criar.mutate(input, { onSuccess: () => setDialogAberto(false) });
  };

  const textoOrigem =
    origem.origem === 'regras'
      ? `O banco aplica as ${origem.ativas} regra(s) ativa(s) abaixo, além do bloqueio padrão (mesmo fornecedor, valor, documento e vencimento).`
      : origem.origem === 'configuracao'
        ? `Nenhuma regra ativa: o banco usa a configuração antiga (versão ${origem.versao}: ${descreverCampos(origem.campos)}) e o bloqueio padrão.`
        : 'Nenhuma regra ativa: vale só o bloqueio padrão do banco (mesmo fornecedor, valor, documento e vencimento).';

  return (
    <Card className="premium-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-xl">
            <ShieldAlert className="h-6 w-6 text-primary" /> Regras de bloqueio de contas a pagar
          </CardTitle>
          <CardDescription>
            Quais campos comparar e por quanto tempo bloquear um lançamento repetido. Os bloqueios
            gerados aparecem em{' '}
            <Link to="/contas-pagar/bloqueios" className="font-medium text-primary underline">
              Cofre de Integridade
            </Link>
            .
          </CardDescription>
        </div>
        {isFinanceiro && (
          <Button onClick={abrirNova} disabled={!currentEmpresaId} className="gap-2">
            <Plus className="h-4 w-4" /> Nova regra
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!currentEmpresaId ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Selecione uma empresa para ver as regras de duplicidade.
          </p>
        ) : isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando regras…</p>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            Não foi possível carregar as regras de duplicidade
            {error instanceof Error && error.message ? `: ${error.message}` : '.'}
          </p>
        ) : (
          <>
            <p className="rounded-lg border border-line bg-muted/30 p-3 text-xs text-muted-foreground">
              {textoOrigem}
            </p>

            <div className="space-y-3">
              {regras.map((regra) => {
                const desconhecidos = camposDesconhecidos(regra.campos_validacao);
                const nome = descreverCampos(regra.campos_validacao);
                return (
                  <div
                    key={regra.id}
                    className="rounded-xl border border-line bg-card/5 p-4 transition-all hover:bg-card/10"
                  >
                    <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">{nome}</span>
                          <Badge
                            variant={regra.ativa !== false ? 'default' : 'outline'}
                            className="text-[10px] uppercase"
                          >
                            {regra.ativa !== false ? 'Ativa' : 'Inativa'}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-normal">
                            Bloqueio de {descreverTempo(regra.tempo_bloqueio_minutos)}
                          </Badge>
                          {repetidas.has(regra.id) && (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              Repetida
                            </Badge>
                          )}
                        </div>
                        {desconhecidos.length > 0 && (
                          <p className="text-xs text-destructive">
                            Regra ignorada pelo banco: campo(s) desconhecido(s){' '}
                            {desconhecidos.join(', ')}. Edite a regra para corrigir.
                          </p>
                        )}
                        {regra.created_at && (
                          <p className="text-[11px] text-muted-foreground">
                            Criada em {formatDate(regra.created_at)}
                          </p>
                        )}
                      </div>

                      {isFinanceiro && (
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={regra.ativa !== false}
                            aria-label={`Ativar regra ${nome}`}
                            onCheckedChange={(valor) =>
                              atualizar.mutate({ id: regra.id, ativa: valor })
                            }
                          />
                          <Button
                            aria-label={`Editar regra ${nome}`}
                            variant="ghost"
                            size="icon"
                            onClick={() => abrirEdicao(regra)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            aria-label={`Remover regra ${nome}`}
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            onClick={() =>
                              confirmar(
                                {
                                  title: 'Excluir regra de duplicidade?',
                                  description: `"${nome}" (${descreverTempo(regra.tempo_bloqueio_minutos)}) deixa de bloquear lançamentos.`,
                                  variant: 'danger',
                                },
                                () => excluir.mutate(regra.id)
                              )
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {regras.length === 0 && (
                <div className="rounded-xl border-2 border-dashed border-line py-12 text-center">
                  <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-muted-foreground opacity-20" />
                  <p className="font-medium text-muted-foreground">
                    Nenhuma regra de duplicidade configurada.
                  </p>
                  {isFinanceiro && (
                    <Button variant="link" onClick={abrirNova} className="mt-2">
                      Clique para criar a primeira regra
                    </Button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>

      <RegraDuplicidadeDialog
        aberto={dialogAberto}
        onFechar={() => setDialogAberto(false)}
        onSalvar={salvar}
        salvando={criar.isPending || atualizar.isPending}
        regra={emEdicao}
      />

      {confirmDialog}
    </Card>
  );
}
