// COMPONENTE: OBRIGAÇÕES ACESSÓRIAS
// Dashboard de compliance tributário

import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar, FileText, Send, Download, Bell, Info } from 'lucide-react';
import { toast } from 'sonner';
import {
  chaveItem,
  exportarCalendarioCsv,
  gerarCalendario,
  type ItemCalendario,
  type SituacaoObrigacao,
} from '@/lib/tributario/obrigacoes';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { useEntregasObrigacoes, useRegistrarEntregaObrigacao } from '@/hooks/useEntregasObrigacoes';
import { todayISOLocal } from '@/lib/formatters';
import {
  EsferaBadge,
  ObrigacoesStatusCards,
  StatusObrigacaoBadge,
} from './ObrigacoesAcessorias.presenter';
import { esferaDoOrgao, type Esfera } from './ObrigacoesAcessorias.esfera';

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const dataBR = (iso: string) => (iso.length === 10 ? iso.split('-').reverse().join('/') : iso);

export function ObrigacoesAcessorias() {
  const hoje = useMemo(() => todayISOLocal(), []);
  const [anoSelecionado, setAnoSelecionado] = useState(Number(hoje.slice(0, 4)));
  const [mesSelecionado, setMesSelecionado] = useState(Number(hoje.slice(5, 7)));
  const [filtroEsfera, setFiltroEsfera] = useState<'todas' | Esfera>('todas');

  const { currentEmpresaId } = useEmpresaScope();

  const referencia = `${anoSelecionado}-${String(mesSelecionado).padStart(2, '0')}`;
  const competencias = useMemo(() => [referencia], [referencia]);

  const { data: entregas = [] } = useEntregasObrigacoes(competencias);
  const registrar = useRegistrarEntregaObrigacao();

  /** Chaves "obrigacaoId:competencia" com entrega registrada (mesmo formato do motor). */
  const entregues = useMemo(() => {
    const set = new Set<string>();
    for (const e of entregas) {
      if (e.status === 'entregue' || e.status === 'dispensada') {
        set.add(chaveItem(e.obrigacao_id, e.competencia));
      }
    }
    return set;
  }, [entregas]);

  /** Calendário real: prazos do catálogo canônico, não mais dia fixo genérico. */
  const itens = useMemo<ItemCalendario[]>(() => {
    return gerarCalendario({
      competencias,
      regime: 'todos',
      hoje,
      entregues,
    }).sort((a, b) => a.prazo.localeCompare(b.prazo));
  }, [competencias, hoje, entregues]);

  const itensFiltrados = useMemo(() => {
    if (filtroEsfera === 'todas') return itens;
    return itens.filter((i) => esferaDoOrgao(i.orgao) === filtroEsfera);
  }, [itens, filtroEsfera]);

  const stats = useMemo(() => {
    const contar = (s: SituacaoObrigacao) => itensFiltrados.filter((i) => i.situacao === s).length;
    const total = itensFiltrados.length;
    const transmitidas = contar('entregue');
    return {
      total,
      pendentes: contar('futura'),
      emAndamento: contar('proxima') + contar('vence_hoje'),
      atrasadas: contar('vencida'),
      transmitidas,
      percentualConcluido: total > 0 ? (transmitidas / total) * 100 : 0,
    };
  }, [itensFiltrados]);

  /** Marca a entrega no banco; o mesmo botão volta para pendente se o registro estiver errado. */
  const handleRegistrar = (item: ItemCalendario) => {
    if (!currentEmpresaId) {
      toast.error('Selecione uma empresa para registrar a entrega.');
      return;
    }
    const marcando = item.situacao !== 'entregue';
    registrar.mutate(
      {
        obrigacaoId: item.obrigacaoId,
        competencia: item.competencia,
        prazo: item.prazo,
        status: marcando ? 'entregue' : 'pendente',
        dataEntrega: marcando ? hoje : null,
      },
      {
        onSuccess: () =>
          toast.success(
            marcando
              ? `${item.nome} ${item.competencia} registrada como entregue.`
              : `${item.nome} ${item.competencia} voltou para pendente.`
          ),
      }
    );
  };

  const handleExportar = () => {
    if (itensFiltrados.length === 0) {
      toast.error('Nenhuma obrigação para exportar neste período.');
      return;
    }
    const csv = exportarCalendarioCsv(itensFiltrados);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `obrigacoes-${referencia}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Obrigações Acessórias
          </h3>
          <p className="text-sm text-muted-foreground">Calendário de compliance tributário</p>
        </div>
        <div className="flex gap-2">
          <Select value={filtroEsfera} onValueChange={(v: 'todas' | Esfera) => setFiltroEsfera(v)}>
            <SelectTrigger aria-label="Filtro: Todas" className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="federal">Federal</SelectItem>
              <SelectItem value="estadual">Estadual</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={String(mesSelecionado)}
            onValueChange={(v) => setMesSelecionado(Number(v))}
          >
            <SelectTrigger aria-label="Mês" className="w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MESES.map((m, i) => (
                <SelectItem key={m} value={String(i + 1)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(anoSelecionado)}
            onValueChange={(v) => setAnoSelecionado(Number(v))}
          >
            <SelectTrigger aria-label="Ano" className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026, 2027].map((a) => (
                <SelectItem key={a} value={String(a)}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!currentEmpresaId && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Selecione uma empresa no seletor superior para registrar e consultar entregas.
          </AlertDescription>
        </Alert>
      )}

      <ObrigacoesStatusCards resumo={stats} />

      {/* Tabela de Obrigações */}
      <Card>
        <CardHeader>
          <CardTitle>
            Calendário de Entregas - {MESES[mesSelecionado - 1]}/{anoSelecionado}
          </CardTitle>
          <CardDescription>Obrigações ordenadas por data de vencimento</CardDescription>
        </CardHeader>
        <CardContent>
          {itensFiltrados.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Obrigação</TableHead>
                  <TableHead>Esfera</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itensFiltrados.map((item) => (
                  <TableRow
                    key={chaveItem(item.obrigacaoId, item.competencia)}
                    className={item.situacao === 'vencida' ? 'bg-destructive/5' : ''}
                  >
                    <TableCell>
                      <div>
                        <span className="font-medium">{item.nome}</span>
                        <span className="text-xs text-muted-foreground ml-2">
                          ({item.baseLegal})
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <EsferaBadge orgao={item.orgao} />
                    </TableCell>
                    <TableCell>{item.competencia}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        {dataBR(item.prazo)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusObrigacaoBadge item={item} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleExportar}
                          title="Exportar o calendário do período em CSV"
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant={item.situacao === 'vencida' ? 'destructive' : 'default'}
                          onClick={() => handleRegistrar(item)}
                          disabled={registrar.isPending}
                          title={
                            item.situacao === 'entregue'
                              ? 'Voltar para pendente'
                              : 'Registrar entrega'
                          }
                        >
                          <Send className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nenhuma obrigação para o período selecionado</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Alerta sobre Reforma Tributária */}
      {anoSelecionado >= 2026 && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              Novas Obrigações - Reforma Tributária
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="p-4 bg-background rounded-lg">
                <h4 className="font-medium mb-2">EFD-IBS/CBS</h4>
                <p className="text-sm text-muted-foreground">
                  Nova escrituração digital unificada para IBS e CBS, substituindo parte das
                  obrigações anteriores. Entrega mensal até o dia 20.
                </p>
              </div>
              <div className="p-4 bg-background rounded-lg">
                <h4 className="font-medium mb-2">Split Payment</h4>
                <p className="text-sm text-muted-foreground">
                  Recolhimento automático no momento do pagamento. Controle através do DARF
                  unificado mensal.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default ObrigacoesAcessorias;
