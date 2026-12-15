import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Building2, Route, Banknote, Pencil, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { useConfirm } from '@/hooks/useConfirm';
import { useEmpresas, useContasBancariasSelect } from '@/hooks/useOptimizedQueries';
import {
  lerCondicoes,
  useCreateRegraRoteamento,
  useDeleteRegraRoteamento,
  useRegrasRoteamento,
  useUpdateRegraRoteamento,
  type RegraRoteamento,
  type RegraRoteamentoInput,
} from '@/hooks/financial/useRegrasRoteamento';
import { RegraRoteamentoDialog } from './RegraRoteamentoDialog';
import { rotuloConta, rotuloEmpresa } from './regra-roteamento.rotulos';

function descreverCondicao(campo: string, operador: string, valor: unknown): string {
  const alvo = Array.isArray(valor) ? valor.join(', ') : String(valor ?? '');
  const rotuloCampo = campo === 'valor' ? 'valor' : campo === 'uf' ? 'UF' : campo;
  const rotuloOperador =
    operador === 'in' ? 'em' : operador === '>' ? '>' : operador === '<' ? '<' : operador;
  return `${rotuloCampo} ${rotuloOperador} ${alvo}`;
}

export function RegrasRoteamentoTab() {
  const [dialogAberto, setDialogAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<RegraRoteamento | null>(null);

  const { confirmar, confirmDialog } = useConfirm();
  const { data: regras = [], isLoading, isError, error } = useRegrasRoteamento();
  const { data: empresas = [] } = useEmpresas();
  const { data: contas = [] } = useContasBancariasSelect();

  const criar = useCreateRegraRoteamento();
  const atualizar = useUpdateRegraRoteamento();
  const excluir = useDeleteRegraRoteamento();

  const nomeEmpresa = useMemo(() => {
    const mapa = new Map(empresas.map((e) => [e.id, rotuloEmpresa(e)]));
    return (id: string) => mapa.get(id) ?? 'Empresa sem cadastro';
  }, [empresas]);

  const nomeConta = useMemo(() => {
    const mapa = new Map(contas.map((c) => [c.id, rotuloConta(c)]));
    return (id: string | null) => (id ? (mapa.get(id) ?? 'Conta não encontrada') : null);
  }, [contas]);

  const resumo = useMemo(
    () => ({
      ativas: regras.filter((r) => r.ativo !== false).length,
      semConta: regras.filter((r) => !r.conta_bancaria_id).length,
      empresas: new Set(regras.map((r) => r.empresa_id)).size,
    }),
    [regras]
  );

  const proximaPrioridade = regras.reduce((max, r) => Math.max(max, r.prioridade ?? 0), 0) + 1;

  const abrirNova = () => {
    setEmEdicao(null);
    setDialogAberto(true);
  };

  const abrirEdicao = (regra: RegraRoteamento) => {
    setEmEdicao(regra);
    setDialogAberto(true);
  };

  const salvar = (input: RegraRoteamentoInput) => {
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
              <Route className="h-6 w-6 text-primary" /> Roteamento Inteligente multi-CNPJ
            </CardTitle>
            <CardDescription>
              Regras gravadas por empresa (CNPJ) com a conta bancária de destino. Elas aparecem na
              conta correspondente na tela de Contas Bancárias.
            </CardDescription>
          </div>
          <Button onClick={abrirNova} className="gap-2">
            <Plus className="h-4 w-4" /> Nova Regra
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando regras…</p>
          ) : isError ? (
            <p className="py-8 text-center text-sm text-destructive">
              Não foi possível carregar as regras de roteamento
              {error instanceof Error && error.message ? `: ${error.message}` : '.'}
            </p>
          ) : (
            <div className="space-y-4">
              <AnimatePresence>
                {regras.map((regra, index) => {
                  const condicoes = lerCondicoes(regra.condicoes);
                  const conta = nomeConta(regra.conta_bancaria_id);
                  return (
                    <motion.div
                      key={regra.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 rounded-xl border border-line bg-card/5 hover:bg-card/10 transition-all group"
                    >
                      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                        <div className="flex items-center gap-4 flex-1">
                          <div className="h-10 w-10 shrink-0 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                            {regra.prioridade ?? 0}
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-foreground">
                                {regra.nome}
                              </span>
                              <Badge
                                variant={regra.ativo !== false ? 'default' : 'outline'}
                                className="text-[10px] uppercase"
                              >
                                {regra.ativo !== false ? 'Ativa' : 'Inativa'}
                              </Badge>
                              {!regra.conta_bancaria_id && (
                                <Badge variant="destructive" className="gap-1 text-[10px]">
                                  <AlertTriangle className="h-3 w-3" /> sem conta de destino
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Building2 className="h-3 w-3" /> {nomeEmpresa(regra.empresa_id)}
                              </span>
                              {conta && (
                                <span className="flex items-center gap-1">
                                  <Banknote className="h-3 w-3" /> {conta}
                                </span>
                              )}
                            </div>
                            {condicoes.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {condicoes.map((c, i) => (
                                  <Badge
                                    key={`${regra.id}-cond-${i}`}
                                    variant="outline"
                                    className="text-[10px] font-normal"
                                  >
                                    {descreverCondicao(c.campo, c.operador, c.valor)}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Switch
                            checked={regra.ativo !== false}
                            aria-label={`Ativar regra ${regra.nome}`}
                            onCheckedChange={(valor) =>
                              atualizar.mutate({ id: regra.id, ativo: valor })
                            }
                          />
                          <Button
                            aria-label={`Editar regra ${regra.nome}`}
                            variant="ghost"
                            size="icon"
                            onClick={() => abrirEdicao(regra)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            aria-label={`Remover regra ${regra.nome}`}
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              confirmar(
                                {
                                  title: 'Excluir regra de roteamento?',
                                  description: `"${regra.nome}" será removida definitivamente.`,
                                  variant: 'danger',
                                },
                                () => excluir.mutate(regra.id)
                              )
                            }
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {regras.length === 0 && (
                <div className="text-center py-12 border-2 border-dashed border-line rounded-xl">
                  <Route className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground font-medium">
                    Nenhuma regra de roteamento configurada.
                  </p>
                  <Button variant="link" onClick={abrirNova} className="mt-2">
                    Clique para criar a primeira regra
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {regras.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] uppercase text-muted-foreground">Regras ativas</p>
              <p className="text-lg font-semibold text-foreground">
                {resumo.ativas} de {regras.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] uppercase text-muted-foreground">Sem conta de destino</p>
              <p className="text-lg font-semibold text-foreground">{resumo.semConta}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] uppercase text-muted-foreground">Empresas com regra</p>
              <p className="text-lg font-semibold text-foreground">{resumo.empresas}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <RegraRoteamentoDialog
        aberto={dialogAberto}
        onFechar={() => setDialogAberto(false)}
        onSalvar={salvar}
        salvando={criar.isPending || atualizar.isPending}
        regra={emEdicao}
        empresas={empresas}
        contas={contas}
        proximaPrioridade={proximaPrioridade}
      />

      {confirmDialog}
    </div>
  );
}
