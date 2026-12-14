import {
  FileText,
  Calendar,
  TrendingUp,
  TrendingDown,
  BarChart3,
  PieChart as PieChartIcon,
  CreditCard,
  Users,
  Sparkles,
  ShieldCheck,
  Brain,
} from 'lucide-react';
import type { ModeloRelatorio } from '@/components/relatorios/RelatoriosModelos';

// Catalogo dos modelos oferecidos na aba "Modelos". A rota de cada um e a tela
// que realmente produz o relatorio; sem rota, o card avisa em vez de prometer.
export const relatoriosDisponiveis: ModeloRelatorio[] = [
  {
    id: '1',
    rota: '/demonstrativos',
    nome: 'DRE - Demonstrativo de Resultados',
    categoria: 'Contábil',
    icon: FileText,
  },
  {
    id: '2',
    rota: '/fluxo-caixa',
    nome: 'Fluxo de Caixa Realizado',
    categoria: 'Financeiro',
    icon: TrendingUp,
  },
  {
    id: '3',
    rota: '/contas-receber',
    nome: 'Contas a Receber por Vencimento',
    categoria: 'Financeiro',
    icon: Calendar,
  },
  {
    id: '4',
    rota: '/contas-pagar',
    nome: 'Contas a Pagar por Fornecedor',
    categoria: 'Financeiro',
    icon: Users,
  },
  {
    id: '5',
    rota: '/cobrancas',
    nome: 'Análise de Inadimplência',
    categoria: 'Cobrança',
    icon: TrendingDown,
  },
  {
    id: '6',
    rota: '/centro-custos',
    nome: 'Centro de Custos Detalhado',
    categoria: 'Gerencial',
    icon: PieChartIcon,
  },
  {
    id: '7',
    rota: '/relatorios?tab=comparativo',
    nome: 'Comparativo de Períodos',
    categoria: 'Gerencial',
    icon: BarChart3,
  },
  {
    id: '8',
    rota: '/conciliacao',
    nome: 'Conciliação Bancária',
    categoria: 'Financeiro',
    icon: CreditCard,
  },
  {
    id: '9',
    rota: '/reforma-tributaria',
    nome: 'Relatório Tributário Anual (Quantum)',
    categoria: 'Fiscal',
    icon: Sparkles,
  },
  {
    id: '10',
    rota: '/tributario/auditoria',
    nome: 'Auditoria de Compliance IA',
    categoria: 'Fiscal',
    icon: ShieldCheck,
  },
  {
    id: '11',
    rota: '/inteligencia',
    nome: 'Mapa de Riscos Quantum-Sentinel',
    categoria: 'Inteligência',
    icon: Brain,
  },
];
