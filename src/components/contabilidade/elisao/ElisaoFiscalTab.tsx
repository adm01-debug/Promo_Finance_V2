import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart4,
  ShieldCheck,
  Plus,
  Calculator,
  Zap,
  FileSearch,
  ClipboardList,
  FileDown,
  ChevronRight,
  CheckSquare,
  Clock,
} from 'lucide-react';
import { supabaseDyn as supabase } from '@/lib/supabase-dynamic';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { NovaSimulacaoElisaoDialog } from './NovaSimulacaoElisaoDialog';
import { NovaTarefaElisaoDialog } from './NovaTarefaElisaoDialog';
import { GerenciarTarefaElisaoDialog } from './GerenciarTarefaElisaoDialog';
import { ValidarNotasDialog } from './ValidarNotasDialog';
import { ElisaoDashboardCharts } from './ElisaoDashboardCharts';
import { SimuladorTab } from './SimuladorTab';
import type {
  ElisaoTabProps,
  SimulacaoElisao,
  TarefaElisao,
  AuditoriaLogElisao,
} from './ElisaoFiscalTab.types';
import { ElisaoStatCards } from './ElisaoStatCards';
import { formatDate } from '@/lib/formatters';
import { exportToPDF } from '@/lib/export-utils';
import { COLUNAS_LAUDO, ROTULO_STATUS } from './ElisaoFiscalTab.columns';

export function ElisaoFiscalTab({ empresaId }: ElisaoTabProps) {
  const [activeTab, setActiveTab] = useState('simulador');
  const [isSimModalOpen, setIsSimModalOpen] = useState(false);
  const [isNovaTarefaOpen, setIsNovaTarefaOpen] = useState(false);
  const [tarefaEmGestao, setTarefaEmGestao] = useState<TarefaElisao | null>(null);
  const [ncmEmValidacao, setNcmEmValidacao] = useState<string | null>(null);
  // Queries
  const { data: simulacoes = [] } = useQuery({
    queryKey: ['elisao_simulacoes', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('elisao_simulacoes_regime')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as SimulacaoElisao[];
    },
    enabled: !!empresaId,
  });

  const { data: tarefas = [] } = useQuery({
    queryKey: ['elisao_tarefas', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('elisao_tarefas_acionaveis')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('prazo', { ascending: true });
      if (error) throw error;
      return data as TarefaElisao[];
    },
    enabled: !!empresaId,
  });

  const { data: auditoriaLogs = [] } = useQuery({
    queryKey: ['elisao_auditoria', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('elisao_creditos_auditoria')
        .select('*, elisao_regras_creditos(*)')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as AuditoriaLogElisao[];
    },
    enabled: !!empresaId,
  });

  interface OportunidadeElisao {
    tipo_oportunidade?: string;
    descricao?: string;
    valor_estimado?: number;
    ncm_relacionado?: string;
  }
  const { data: oportunidades = [] } = useQuery<OportunidadeElisao[]>({
    queryKey: ['elisao_oportunidades_reais', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc<OportunidadeElisao[]>(
        'calcular_potencial_elisao',
        {
          p_empresa_id: empresaId,
        }
      );
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!empresaId,
  });

  const economiaTotal = oportunidades.reduce((acc, curr) => acc + (curr.valor_estimado || 0), 0);

  // Regime e gap vêm da simulação mais recente (a query já ordena por created_at
  // desc). Sem simulação não há como comparar com o cenário otimizado, e o card
  // mostra "não apurado" em vez de um percentual fixo.
  const simulacaoRecente = simulacoes[0];
  const cargaAtual = simulacaoRecente?.carga_atual ?? 0;
  const gapPercentual =
    cargaAtual > 0 && simulacaoRecente
      ? ((cargaAtual - simulacaoRecente.carga_simulada) / cargaAtual) * 100
      : null;

  return (
    <div className="space-y-6">
      {/* Header Stat Cards */}
      <ElisaoStatCards
        economiaTotal={economiaTotal}
        regimeAtual={simulacaoRecente?.regime_atual ?? null}
        gapPercentual={gapPercentual}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-auto md:inline-grid">
          <TabsTrigger value="simulador" className="gap-2">
            <Calculator className="h-4 w-4" /> Simulador de Regimes
          </TabsTrigger>
          <TabsTrigger value="creditos" className="gap-2">
            <Zap className="h-4 w-4" /> Créditos & Auditoria
          </TabsTrigger>
          <TabsTrigger value="acionaveis" className="gap-2">
            <ClipboardList className="h-4 w-4" /> Régua de Acionáveis
          </TabsTrigger>
          <TabsTrigger value="dashboard" className="gap-2">
            <BarChart4 className="h-4 w-4" /> Dashboard de Gap
          </TabsTrigger>
        </TabsList>

        {/* Tab content: Simulador */}
        <SimuladorTab
          simulacoes={simulacoes}
          empresaId={empresaId}
          onNovaSimulacao={() => setIsSimModalOpen(true)}
        />

        {/* Tab content: Créditos */}
        <TabsContent value="creditos" className="pt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-500" />
                    Auditoria de Elegibilidade de Créditos
                  </CardTitle>
                  <CardDescription>
                    Rastreabilidade completa: Por que cada crédito foi sugerido e quais as
                    evidências.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() =>
                    void exportToPDF(
                      auditoriaLogs,
                      COLUNAS_LAUDO,
                      'Laudo de Elegibilidade de Créditos'
                    )
                  }
                  disabled={auditoriaLogs.length === 0}
                >
                  <FileDown className="h-4 w-4" /> Exportar Laudo (PDF)
                </Button>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Documento</TableHead>
                        <TableHead>NCM/Regra</TableHead>
                        <TableHead>Metodologia</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead>Elegibilidade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {auditoriaLogs.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="text-center py-12 text-muted-foreground"
                          >
                            <FileSearch className="h-8 w-8 mx-auto mb-2 opacity-20" />
                            Aguardando processamento das notas fiscais para auditoria.
                          </TableCell>
                        </TableRow>
                      ) : (
                        auditoriaLogs.map((log: AuditoriaLogElisao) => (
                          <TableRow key={log.id} className="group">
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-xs font-bold">
                                  NF #{log.nota_fiscal_id.slice(0, 8)}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {formatDate(log.created_at)}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-xs font-mono">{log.ncm}</span>
                                <Badge variant="outline" className="text-[9px] w-fit h-4 px-1">
                                  {log.elisao_regras_creditos?.tipo_credito}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[200px]">
                              <p className="text-[10px] line-clamp-2 italic text-muted-foreground">
                                {log.metodologia_applied ||
                                  'Baseado na Lei 10.147/00 para produtos monofásicos.'}
                              </p>
                            </TableCell>
                            <TableCell className="text-xs font-bold text-emerald-600">
                              R$ {log.valor_credito_calculado.toLocaleString('pt-BR')}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  log.status_aprovacao === 'aprovado'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : log.status_aprovacao === 'rejeitado'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                }
                              >
                                {ROTULO_STATUS[log.status_aprovacao ?? 'pendente'] ?? 'Pendente'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Zap className="h-5 w-5 text-amber-500" />
                  Potencial Identificado
                </CardTitle>
                <CardDescription>Consolidado por Categoria</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {oportunidades.map((op, i) => (
                  <div key={i} className="flex flex-col p-3 rounded-lg border bg-muted/20">
                    <div className="flex justify-between items-start mb-1">
                      <span className="text-xs font-bold">{op.tipo_oportunidade}</span>
                      <span className="text-xs font-bold text-emerald-600">
                        R$ {(op.valor_estimado ?? 0).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <div className="text-[10px] text-muted-foreground mb-2">{op.descricao}</div>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[9px] font-mono">
                        NCM {op.ncm_relacionado}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px] gap-1"
                        onClick={() => setNcmEmValidacao(op.ncm_relacionado ?? null)}
                        disabled={!op.ncm_relacionado}
                        aria-label={`Validar notas do NCM ${op.ncm_relacionado ?? ''}`}
                      >
                        Validar Notas <ChevronRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab content: Acionáveis */}
        <TabsContent value="acionaveis" className="pt-4 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold">Régua de Acionáveis (Recovery)</h3>
              <p className="text-sm text-muted-foreground">
                Transforme oportunidades em tarefas reais com prazos e responsáveis.
              </p>
            </div>
            <Button className="gap-2" onClick={() => setIsNovaTarefaOpen(true)}>
              <Plus className="h-4 w-4" /> Nova Tarefa
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tarefas.length === 0 ? (
              <div className="col-span-3 py-12 text-center border-2 border-dashed rounded-xl">
                <CheckSquare className="h-12 w-12 text-muted-foreground/20 mx-auto mb-4" />
                <h4 className="font-medium text-muted-foreground">
                  Nenhuma tarefa de recuperação ativa
                </h4>
                <p className="text-xs text-muted-foreground/80 max-w-xs mx-auto mt-1">
                  Gere acionáveis a partir das oportunidades identificadas na auditoria.
                </p>
              </div>
            ) : (
              tarefas.map((task: TarefaElisao) => (
                <Card key={task.id} className="relative overflow-hidden group">
                  <div
                    className={`absolute left-0 top-0 bottom-0 w-1 ${task.status === 'done' ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  />
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <Badge variant="outline" className="text-[9px]">
                        {task.tipo_oportunidade}
                      </Badge>
                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDate(task.prazo)}
                      </div>
                    </div>
                    <CardTitle className="text-sm mt-2">{task.titulo}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-[11px] text-muted-foreground line-clamp-2">
                      {task.descricao}
                    </p>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-medium">
                        <span>Checklist de Recuperação</span>
                        <span>
                          {Array.isArray(task.checklist)
                            ? task.checklist.filter((i) => i.done).length
                            : 0}
                          /{Array.isArray(task.checklist) ? task.checklist.length : 0}
                        </span>
                      </div>
                      <Progress
                        value={
                          Array.isArray(task.checklist)
                            ? (task.checklist.filter((i) => i.done).length /
                                task.checklist.length) *
                              100
                            : 0
                        }
                        className="h-1"
                      />
                    </div>
                    <div className="flex justify-between items-center pt-2">
                      <div className="text-[11px] font-bold text-emerald-600">
                        R$ {task.valor_envolvido?.toLocaleString('pt-BR')}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs px-2 group-hover:bg-primary/10"
                        onClick={() => setTarefaEmGestao(task)}
                        aria-label={`Gerenciar tarefa ${task.titulo ?? ''}`}
                      >
                        Gerenciar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* Tab content: Dashboard */}
        <TabsContent value="dashboard" className="pt-4 space-y-4">
          <ElisaoDashboardCharts simulacoes={simulacoes} />
        </TabsContent>
      </Tabs>

      {/* Modal Nova Simulação */}
      <NovaSimulacaoElisaoDialog
        open={isSimModalOpen}
        onOpenChange={setIsSimModalOpen}
        empresaId={empresaId}
      />

      <NovaTarefaElisaoDialog
        open={isNovaTarefaOpen}
        onOpenChange={setIsNovaTarefaOpen}
        empresaId={empresaId}
      />

      <GerenciarTarefaElisaoDialog
        tarefa={tarefaEmGestao}
        empresaId={empresaId}
        onOpenChange={(aberto) => {
          if (!aberto) setTarefaEmGestao(null);
        }}
      />

      <ValidarNotasDialog
        ncm={ncmEmValidacao}
        empresaId={empresaId}
        logs={auditoriaLogs}
        onOpenChange={(aberto) => {
          if (!aberto) setNcmEmValidacao(null);
        }}
      />
    </div>
  );
}
