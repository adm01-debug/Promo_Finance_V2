import { todayISOLocal, toISOLocal } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import {
  FileText,
  Download,
  FileSpreadsheet,
  Filter,
  BarChart3,
  RefreshCw,
  Mail,
  Printer,
  ChevronDown,
  ArrowUpDown,
  Clock,
  Sparkles,
} from 'lucide-react';
import { RelatoriosAgendados } from '@/components/relatorios/RelatoriosAgendados';
import { RelatoriosResumosSemanais } from '@/components/relatorios/RelatoriosResumosSemanais';

import { RelatorioDrillDown } from '@/components/relatorios/RelatorioDrillDown';
import { ExportRelatorioAvancadoPDF } from '@/components/relatorios/ExportRelatorioAvancadoPDF';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useEmpresas, useContasBancarias } from '@/hooks/useFinancialData';
import {
  useComparativoPeriodos,
  useFluxoMensal,
  useDespesasPorCategoria,
  useReceitasPorCliente,
  useInadimplenciaPorMes,
  useRelatorioKPIs,
  useRelatorioDetalhado,
} from '@/hooks/useRelatoriosData';
import { generateFluxoCaixaPDF, generateFluxoCaixaCSV } from '@/lib/pdf-generator';
import { RelatoriosKpiCards } from '@/components/relatorios/RelatoriosKpis';
import { RelatoriosVisaoGeral } from '@/components/relatorios/RelatoriosVisaoGeral';
import { RelatoriosFilters } from '@/components/relatorios/RelatoriosFilters';
import { RelatoriosComparativo } from '@/components/relatorios/RelatoriosComparativo';
import { RelatoriosDetalhado } from '@/components/relatorios/RelatoriosDetalhado';
import { RelatoriosModelos, type ModeloRelatorio } from '@/components/relatorios/RelatoriosModelos';
import { useNavigate } from 'react-router-dom';
import { relatoriosDisponiveis } from './Relatorios.catalogo';
import { PageBackground } from '@/components/layout/PageHeader';
import { motion } from 'framer-motion';
import { useUrlTab } from '@/hooks/useUrlTab';
import { QueryBoundary } from '@/components/ui/query-boundary';

// Abas na URL (?tab=): Voltar retorna à aba anterior e o link abre na visão certa.
// Modelos cuja exportação existe de fato nesta tela. Os demais mostram o porquê
// em vez de fingir que geraram um arquivo.
const MODELOS_EXPORTAVEIS = ['2'];

const RELATORIOS_TABS = [
  'visao-geral',
  'drill-down',
  'comparativo',
  'detalhado',
  'modelos',
  'agendados',
  'resumos',
] as const;

export default function Relatorios() {
  const [tab, setTab] = useUrlTab('visao-geral', RELATORIOS_TABS);
  const [periodoInicio, setPeriodoInicio] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return toISOLocal(d);
  });
  const [periodoFim, setPeriodoFim] = useState(() => todayISOLocal());
  const [empresaSelecionada, setEmpresaSelecionada] = useState('all');
  const [contaSelecionada, setContaSelecionada] = useState('all');
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Modelos sem tela de destino ainda não têm gerador: avisa em vez de fingir.
  const abrirModelo = (modelo: ModeloRelatorio) => {
    // "Comparativo de Períodos" mora numa aba desta própria tela, não numa rota:
    // mandar para a mesma URL sem trocar `?tab=` deixaria o botão sem efeito.
    if (modelo.id === '7') {
      setTab('comparativo');
      return;
    }
    if (!modelo.rota) {
      toast({
        title: 'Relatório ainda não disponível',
        description: `${modelo.nome} não tem tela de geração neste módulo.`,
      });
      return;
    }
    navigate(modelo.rota);
  };

  const gerarModelo = (modelo: ModeloRelatorio) => {
    if (!MODELOS_EXPORTAVEIS.includes(modelo.id)) return;
    void handleExport('pdf');
  };

  const empresasQuery = useEmpresas();
  const { data: empresas } = empresasQuery;
  const { data: contasBancarias } = useContasBancarias();
  // E-051: "Todas" vira a lista explícita das empresas do seletor; sem lista,
  // os hooks não disparam (antes a consulta saía sem filtro de empresa).
  const escopoEmpresas = useMemo(
    () => (empresaSelecionada === 'all' ? (empresas || []).map((e) => e.id) : empresaSelecionada),
    [empresaSelecionada, empresas]
  );
  const comparativoQuery = useComparativoPeriodos(6, escopoEmpresas);
  const { data: comparativoPeriodos, isLoading: loadingComparativo } = comparativoQuery;
  const fluxoQuery = useFluxoMensal(6, escopoEmpresas);
  const { data: fluxoMensal, isLoading: loadingFluxo } = fluxoQuery;
  const despesasQuery = useDespesasPorCategoria(escopoEmpresas);
  const { data: despesasPorCategoria, isLoading: loadingDespesas } = despesasQuery;
  const receitasQuery = useReceitasPorCliente(6, escopoEmpresas);
  const { data: receitasPorCliente, isLoading: loadingReceitas } = receitasQuery;
  const inadimplenciaQuery = useInadimplenciaPorMes(6, escopoEmpresas);
  const { data: inadimplenciaPorMes, isLoading: loadingInadimplencia } = inadimplenciaQuery;
  const kpisQuery = useRelatorioKPIs(periodoInicio, periodoFim, escopoEmpresas);
  const { data: kpis, isLoading: loadingKpis, refetch: refetchKpis } = kpisQuery;
  const detalhadoQuery = useRelatorioDetalhado(periodoInicio, periodoFim, escopoEmpresas);
  const { data: transacoesDetalhadas, isLoading: loadingDetalhado } = detalhadoQuery;
  // Exportar com consulta falha geraria um documento com valores zerados.
  const exportacaoIndisponivel = [
    empresasQuery,
    comparativoQuery,
    fluxoQuery,
    despesasQuery,
    receitasQuery,
    inadimplenciaQuery,
    kpisQuery,
    detalhadoQuery,
  ].some((q) => q.error);

  const isLoading =
    loadingComparativo ||
    loadingFluxo ||
    loadingDespesas ||
    loadingReceitas ||
    loadingInadimplencia ||
    loadingKpis ||
    loadingDetalhado;

  // RelatoriosFilters/RelatoriosDetalhado consomem shapes mínimos não-nulos;
  // normalizamos os campos nullable do Supabase na fronteira dos componentes.
  const contasBancariasOptions = useMemo(
    () =>
      (contasBancarias || []).map((c) => ({
        id: c.id,
        banco: c.banco ?? '',
        conta: c.conta ?? '',
      })),
    [contasBancarias]
  );
  const transacoesDetalhadasNormalizadas = useMemo(
    () => (transacoesDetalhadas || []).map((t) => ({ ...t, descricao: t.descricao ?? '-' })),
    [transacoesDetalhadas]
  );

  const handleExport = async (format: 'pdf' | 'excel') => {
    setIsGenerating(true);
    try {
      const fluxoData = (fluxoMensal || []).map((f) => ({
        data: f.mes,
        receitas: f.receitas,
        despesas: f.despesas,
        saldo: f.saldo,
      }));
      if (format === 'pdf') generateFluxoCaixaPDF(fluxoData, 'Relatório Financeiro');
      else generateFluxoCaixaCSV(fluxoData);
      toast({
        title: `Relatório exportado`,
        description: `O arquivo ${format.toUpperCase()} foi gerado com sucesso.`,
      });
    } catch {
      toast({
        title: 'Erro ao exportar',
        description: 'Não foi possível gerar o arquivo.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
    toast({
      title: 'Preparando impressão',
      description: 'O relatório está sendo preparado para impressão.',
    });
  };

  const handleEmail = () => {
    toast({
      title: 'Enviar por e-mail',
      description: 'Configure os destinatários para enviar o relatório.',
    });
  };

  const handleRefresh = () => {
    refetchKpis();
    toast({ title: 'Atualizando dados', description: 'Os relatórios estão sendo recarregados.' });
  };

  const totalReceitas = kpis?.totalReceitas || 0;
  const totalDespesas = kpis?.totalDespesas || 0;
  const saldoPeriodo = kpis?.saldoPeriodo || 0;

  const crescimento = useMemo(() => {
    if (!comparativoPeriodos || comparativoPeriodos.length < 2) return 0;
    const ultimo = comparativoPeriodos[comparativoPeriodos.length - 1];
    if (ultimo.anterior === 0) return 0;
    return ((ultimo.atual - ultimo.anterior) / ultimo.anterior) * 100;
  }, [comparativoPeriodos]);

  const empresaNome =
    empresaSelecionada !== 'all'
      ? (empresas || []).find((e) => e.id === empresaSelecionada)?.nome_fantasia ||
        (empresas || []).find((e) => e.id === empresaSelecionada)?.razao_social ||
        'Empresa'
      : 'Todas as Empresas';

  return (
    <div className="relative min-h-screen">
      <PageBackground />
      <div className="container mx-auto p-4 sm:p-8 space-y-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
        >
          <div>
            <h1 className="text-4xl font-black tracking-tight text-foreground mb-2">
              Relatórios & BI
            </h1>
            <p className="text-foreground/60 font-medium">
              Ecossistema Central de Inteligência e Exportação Avançada
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button disabled={isGenerating || exportacaoIndisponivel}>
                  {isGenerating ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  Exportar
                  <ChevronDown className="h-4 w-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover">
                <DropdownMenuItem
                  onClick={() => handleExport('pdf')}
                  className="cursor-pointer gap-2"
                >
                  <FileText className="h-4 w-4 text-destructive" />
                  Exportar PDF
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleExport('excel')}
                  className="cursor-pointer gap-2"
                >
                  <FileSpreadsheet className="h-4 w-4 text-success" />
                  Exportar Excel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <ExportRelatorioAvancadoPDF
              tipo="fluxo"
              empresa={empresaNome}
              periodo={`${periodoInicio} a ${periodoFim}`}
              fluxoCaixa={(fluxoMensal || []).map((f) => ({
                data: f.mes,
                receitas: f.receitas,
                despesas: f.despesas,
                saldo: f.saldo,
              }))}
            />
            <ExportRelatorioAvancadoPDF
              tipo="dre"
              empresa={empresaNome}
              periodo={`${periodoInicio} a ${periodoFim}`}
            />
            <Button variant="outline" onClick={handlePrint}>
              <Printer className="h-4 w-4 mr-2" />
              Imprimir
            </Button>
            <Button
              variant="outline"
              onClick={handleEmail}
              className="h-11 rounded-xl bg-background/40"
            >
              <Mail className="h-4 w-4 mr-2" />
              Enviar
            </Button>
          </div>
        </motion.div>

        <RelatoriosFilters
          periodoInicio={periodoInicio}
          periodoFim={periodoFim}
          empresaSelecionada={empresaSelecionada}
          contaSelecionada={contaSelecionada}
          empresas={empresas || []}
          contasBancarias={contasBancariasOptions}
          isLoading={isLoading}
          onPeriodoInicioChange={setPeriodoInicio}
          onPeriodoFimChange={setPeriodoFim}
          onEmpresaChange={setEmpresaSelecionada}
          onContaChange={setContaSelecionada}
          onRefresh={handleRefresh}
        />

        <QueryBoundary
          queries={[empresasQuery, kpisQuery, comparativoQuery]}
          renderWhileLoading
          errorTitle="Não foi possível carregar os totais do período"
        >
          <RelatoriosKpiCards
            totalReceitas={totalReceitas}
            totalDespesas={totalDespesas}
            saldoPeriodo={saldoPeriodo}
            crescimento={crescimento}
            loadingKpis={loadingKpis}
            loadingComparativo={loadingComparativo}
          />
        </QueryBoundary>

        <Tabs value={tab} onValueChange={setTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="visao-geral" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="drill-down" className="gap-2">
              <Filter className="h-4 w-4" />
              Drill-Down
            </TabsTrigger>
            <TabsTrigger value="comparativo" className="gap-2">
              <ArrowUpDown className="h-4 w-4" />
              Comparativo
            </TabsTrigger>
            <TabsTrigger value="detalhado" className="gap-2">
              <FileText className="h-4 w-4" />
              Detalhado
            </TabsTrigger>
            <TabsTrigger value="modelos" className="gap-2">
              <FileSpreadsheet className="h-4 w-4" />
              Modelos
            </TabsTrigger>
            <TabsTrigger value="agendados" className="gap-2">
              <Clock className="h-4 w-4" />
              Agendados
            </TabsTrigger>
            <TabsTrigger value="resumos" className="gap-2">
              <Sparkles className="h-4 w-4" />
              Resumos Semanais
            </TabsTrigger>
          </TabsList>

          <TabsContent value="drill-down">
            <RelatorioDrillDown />
          </TabsContent>

          <TabsContent value="visao-geral">
            <QueryBoundary
              queries={[
                empresasQuery,
                fluxoQuery,
                despesasQuery,
                receitasQuery,
                inadimplenciaQuery,
              ]}
              renderWhileLoading
              errorTitle="Não foi possível carregar os gráficos"
            >
              <RelatoriosVisaoGeral
                fluxoMensal={fluxoMensal}
                despesasPorCategoria={despesasPorCategoria}
                receitasPorCliente={receitasPorCliente}
                inadimplenciaPorMes={inadimplenciaPorMes}
                loadingFluxo={loadingFluxo}
                loadingDespesas={loadingDespesas}
              />
            </QueryBoundary>
          </TabsContent>

          <TabsContent value="comparativo">
            <QueryBoundary
              queries={[empresasQuery, comparativoQuery]}
              renderWhileLoading
              errorTitle="Não foi possível carregar o comparativo"
            >
              <RelatoriosComparativo data={comparativoPeriodos} />
            </QueryBoundary>
          </TabsContent>

          <TabsContent value="detalhado">
            <QueryBoundary
              queries={[empresasQuery, detalhadoQuery]}
              renderWhileLoading
              errorTitle="Não foi possível carregar o relatório detalhado"
            >
              <RelatoriosDetalhado
                transacoes={transacoesDetalhadasNormalizadas}
                isLoading={loadingDetalhado}
              />
            </QueryBoundary>
          </TabsContent>

          <TabsContent value="modelos">
            <RelatoriosModelos
              modelos={relatoriosDisponiveis}
              onVisualizar={abrirModelo}
              onGerar={gerarModelo}
              exportaveis={MODELOS_EXPORTAVEIS}
            />
          </TabsContent>

          <TabsContent value="agendados">
            <RelatoriosAgendados />
          </TabsContent>

          <TabsContent value="resumos">
            <RelatoriosResumosSemanais />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
