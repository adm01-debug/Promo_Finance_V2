import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Trash2, Pencil, Gauge } from 'lucide-react';

import { useAuth } from '@/hooks/useAuth';
import { useConfirm } from '@/hooks/useConfirm';
import {
  useCreateRiskRule,
  useDeleteRiskRule,
  useRiskRules,
  useUpdateRiskRule,
  type RiskRule,
  type RiskRuleInput,
} from '@/hooks/financial/useRiskRules';
import { formatDate } from '@/lib/formatters';
import { RegraRiscoDialog } from './RegraRiscoDialog';

type FiltroStatus = 'todas' | 'ativas' | 'inativas';
type Ordenacao = 'criacao' | 'nome' | 'impacto';

const formatarImpacto = (valor: number) =>
  `${valor > 0 ? '+' : ''}${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(valor)}`;

/**
 * Aba "Risco" de Configurações: CRUD das regras de `risk_rules` da empresa ativa.
 * Qualquer membro lê (RLS SELECT); criar/editar/excluir só para admin, que é o
 * papel presente em todas as policies de escrita (`has_role` global).
 */
export function RegrasRiscoTab() {
  const { currentEmpresaId, isAdminGlobal } = useAuth();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<RiskRule | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroStatus>('todas');
  const [ordem, setOrdem] = useState<Ordenacao>('criacao');

  const { confirmar, confirmDialog } = useConfirm();
  const { data: regras = [], isLoading, isError, error } = useRiskRules(currentEmpresaId);
  const criar = useCreateRiskRule(currentEmpresaId);
  const atualizar = useUpdateRiskRule();
  const excluir = useDeleteRiskRule();

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtradas = regras.filter((r) => {
      if (filtro === 'ativas' && r.is_active === false) return false;
      if (filtro === 'inativas' && r.is_active !== false) return false;
      if (!termo) return true;
      return (
        r.name.toLowerCase().includes(termo) || (r.description ?? '').toLowerCase().includes(termo)
      );
    });
    if (ordem === 'nome')
      return [...filtradas].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (ordem === 'impacto')
      return [...filtradas].sort((a, b) => Math.abs(b.score_impact) - Math.abs(a.score_impact));
    return filtradas;
  }, [regras, busca, filtro, ordem]);

  const abrirNova = () => {
    setEmEdicao(null);
    setDialogAberto(true);
  };

  const abrirEdicao = (regra: RiskRule) => {
    setEmEdicao(regra);
    setDialogAberto(true);
  };

  const salvar = (input: RiskRuleInput) => {
    if (emEdicao) {
      atualizar.mutate({ id: emEdicao.id, ...input }, { onSuccess: () => setDialogAberto(false) });
      return;
    }
    criar.mutate(input, { onSuccess: () => setDialogAberto(false) });
  };

  return (
    <div className="space-y-6">
      <Card className="premium-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-xl flex items-center gap-2">
              <Gauge className="h-6 w-6 text-primary" /> Regras de risco
            </CardTitle>
            <CardDescription>
              Regras da empresa ativa: condição em JSON e impacto no score. Somente administradores
              podem criar, editar ou excluir.
            </CardDescription>
          </div>
          {isAdminGlobal && (
            <Button onClick={abrirNova} disabled={!currentEmpresaId} className="gap-2">
              <Plus className="h-4 w-4" /> Nova Regra
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!currentEmpresaId ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Selecione uma empresa para ver as regras de risco.
            </p>
          ) : isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando regras…</p>
          ) : isError ? (
            <p className="py-8 text-center text-sm text-destructive">
              Não foi possível carregar as regras de risco
              {error instanceof Error && error.message ? `: ${error.message}` : '.'}
            </p>
          ) : (
            <>
              {regras.length > 0 && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    aria-label="Buscar regra de risco"
                    placeholder="Buscar por nome ou descrição"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className="sm:max-w-xs"
                  />
                  <Select value={filtro} onValueChange={(v) => setFiltro(v as FiltroStatus)}>
                    <SelectTrigger aria-label="Filtrar por situação" className="sm:w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas</SelectItem>
                      <SelectItem value="ativas">Ativas</SelectItem>
                      <SelectItem value="inativas">Inativas</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={ordem} onValueChange={(v) => setOrdem(v as Ordenacao)}>
                    <SelectTrigger aria-label="Ordenar regras" className="sm:w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="criacao">Mais antigas primeiro</SelectItem>
                      <SelectItem value="nome">Nome (A–Z)</SelectItem>
                      <SelectItem value="impacto">Maior impacto no score</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-4">
                {visiveis.map((regra) => (
                  <div
                    key={regra.id}
                    className="p-4 rounded-xl border border-line bg-card/5 hover:bg-card/10 transition-all"
                  >
                    <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">{regra.name}</span>
                          <Badge
                            variant={regra.is_active !== false ? 'default' : 'outline'}
                            className="text-[10px] uppercase"
                          >
                            {regra.is_active !== false ? 'Ativa' : 'Inativa'}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-normal">
                            Impacto {formatarImpacto(regra.score_impact)}
                          </Badge>
                        </div>
                        {regra.description && (
                          <p className="text-xs text-muted-foreground">{regra.description}</p>
                        )}
                        <pre className="max-w-full overflow-x-auto rounded bg-muted/40 p-2 text-[11px]">
                          {JSON.stringify(regra.condition)}
                        </pre>
                        <p className="text-[11px] text-muted-foreground">
                          Atualizada em {formatDate(regra.updated_at)}
                        </p>
                      </div>

                      {isAdminGlobal && (
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={regra.is_active !== false}
                            aria-label={`Ativar regra ${regra.name}`}
                            onCheckedChange={(valor) =>
                              atualizar.mutate({ id: regra.id, is_active: valor })
                            }
                          />
                          <Button
                            aria-label={`Editar regra ${regra.name}`}
                            variant="ghost"
                            size="icon"
                            onClick={() => abrirEdicao(regra)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            aria-label={`Remover regra ${regra.name}`}
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            onClick={() =>
                              confirmar(
                                {
                                  title: 'Excluir regra de risco?',
                                  description: `"${regra.name}" será removida definitivamente.`,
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
                ))}

                {regras.length === 0 && (
                  <div className="text-center py-12 border-2 border-dashed border-line rounded-xl">
                    <Gauge className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                    <p className="text-muted-foreground font-medium">
                      Nenhuma regra de risco configurada.
                    </p>
                    {isAdminGlobal && (
                      <Button variant="link" onClick={abrirNova} className="mt-2">
                        Clique para criar a primeira regra
                      </Button>
                    )}
                  </div>
                )}

                {regras.length > 0 && visiveis.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhuma regra corresponde aos filtros.
                  </p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <RegraRiscoDialog
        aberto={dialogAberto}
        onFechar={() => setDialogAberto(false)}
        onSalvar={salvar}
        salvando={criar.isPending || atualizar.isPending}
        regra={emEdicao}
      />

      {confirmDialog}
    </div>
  );
}
