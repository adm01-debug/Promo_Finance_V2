import { motion } from 'framer-motion';
import {
  Plus,
  ShoppingCart,
  Search,
  Filter,
  ArrowRight,
  Package,
  FileText,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/formatters';
import { calcularMetricasPedidosCompra } from '@/lib/compras/pedidos';
import { useState } from 'react';
import { PedidoCompraForm } from '@/components/compras/PedidoCompraForm';
import { PedidoCompraDetailDialog } from '@/components/compras/PedidoCompraDetailDialog';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
} as const;

type PedidoCompraComRelacoes = Tables<'pedidos_compra'> & {
  fornecedores: Pick<Tables<'fornecedores'>, 'nome_fantasia' | 'razao_social'> | null;
  itens_pedido_compra: Array<
    Pick<
      Tables<'itens_pedido_compra'>,
      'id' | 'descricao' | 'quantidade' | 'valor_unitario' | 'valor_total'
    >
  >;
};

export default function Compras() {
  const [searchTerm, setSearchTerm] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [pedidoSelecionado, setPedidoSelecionado] = useState<PedidoCompraComRelacoes | null>(null);

  const {
    data: pedidos = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['pedidos-compra'],
    queryFn: async (): Promise<PedidoCompraComRelacoes[]> => {
      const { data, error } = await supabase
        .from('pedidos_compra')
        .select(
          'id, data_emissao, previsao_entrega, valor_total, status, observacoes, empresa_id, user_id, centro_custo_id, fornecedor_id, created_at, fornecedores(nome_fantasia, razao_social), itens_pedido_compra(id, descricao, quantidade, valor_unitario, valor_total)'
        )
        .order('data_emissao', { ascending: false });

      if (error) throw error;
      return (data ?? []) as unknown as PedidoCompraComRelacoes[];
    },
  });

  const pedidosFiltrados = pedidos.filter((pedido) => {
    const fornecedor =
      pedido.fornecedores?.nome_fantasia ?? pedido.fornecedores?.razao_social ?? '';
    return (
      fornecedor.toLowerCase().includes(searchTerm.toLowerCase()) || pedido.id.includes(searchTerm)
    );
  });
  const metricas = calcularMetricasPedidosCompra(
    pedidos.map((pedido) => ({
      dataEmissao: pedido.data_emissao,
      status: pedido.status,
      valorTotal: Number(pedido.valor_total),
    }))
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pendente_aprovacao':
        return (
          <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">Pendente</Badge>
        );
      case 'aprovado':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
            Aprovado
          </Badge>
        );
      case 'recebido':
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Recebido</Badge>;
      case 'cancelado':
        return (
          <Badge className="bg-destructive/10 text-destructive border-destructive/20">
            Cancelado
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="relative min-h-screen pb-20">
      {/* Decorative background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-[120px] animate-pulse" />
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative z-10 space-y-8 pt-4"
      >
        <motion.div
          variants={itemVariants}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-[0.2em]">
              <ShoppingCart className="h-3 w-3" />
              Procurement & Supply Chain
            </div>
            <h1 className="text-5xl font-black tracking-tighter md:text-6xl">
              Gestão de{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">
                Compras
              </span>
            </h1>
            <p className="text-lg text-muted-foreground/70 max-w-2xl font-medium">
              Controle o ciclo completo de aquisição, desde a requisição até a entrada de
              mercadorias.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="lg"
              className="h-12 px-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black gap-2 shadow-xl shadow-primary/20 transition-all hover:translate-y-[-2px]"
              onClick={() => setFormOpen(true)}
            >
              <Plus className="h-5 w-5" /> Novo Pedido
            </Button>
          </div>
        </motion.div>

        {/* Stats Bar */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              label: 'Pedidos este mês',
              value: String(metricas.pedidosNoMes),
              icon: <FileText className="h-4 w-4" />,
              color: 'text-primary',
            },
            {
              label: 'Aguardando aprovação',
              value: String(metricas.pendentesAprovacao),
              icon: <Clock className="h-4 w-4" />,
              color: 'text-amber-500',
            },
            {
              label: 'Valor no período',
              value: formatCurrency(metricas.valorNoMes),
              icon: <CheckCircle2 className="h-4 w-4" />,
              color: 'text-emerald-500',
            },
            {
              label: 'Lead time médio',
              value: 'Não disponível',
              icon: <Package className="h-4 w-4" />,
              color: 'text-blue-500',
            },
          ].map((stat, i) => (
            <Card
              key={i}
              className="p-6 border-none bg-background/40 backdrop-blur-xl ring-1 ring-line-2 shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                  {stat.label}
                </span>
                <div className={stat.color}>{stat.icon}</div>
              </div>
              <div className="text-2xl font-black tracking-tight">{stat.value}</div>
            </Card>
          ))}
        </motion.div>

        {/* Filters & Search */}
        <motion.div variants={itemVariants} className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por fornecedor ou ID do pedido..."
              className="pl-10 h-12 bg-background/40 border-line-2 rounded-xl focus:ring-primary/20"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            className="h-12 px-4 rounded-xl border-line-2 bg-background/40 gap-2 font-bold"
            disabled
            title="Os filtros avançados de compras ainda não foram implantados; use a busca por fornecedor ou ID."
          >
            <Filter className="h-4 w-4" /> Filtros Avançados
          </Button>
        </motion.div>

        {/* Orders Table */}
        <motion.div variants={itemVariants}>
          <Card className="border-none bg-background/20 backdrop-blur-3xl shadow-2xl rounded-[2rem] overflow-hidden ring-1 ring-line-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-card/[0.02] border-b border-line">
                    <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                      ID / Data
                    </th>
                    <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                      Fornecedor
                    </th>
                    <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                      Itens
                    </th>
                    <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                      Valor Total
                    </th>
                    <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                      Status
                    </th>
                    <th className="p-6"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        Carregando pedidos…
                      </td>
                    </tr>
                  )}
                  {isError && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-destructive">
                        Não foi possível carregar os pedidos de compra.
                      </td>
                    </tr>
                  )}
                  {!isLoading && !isError && pedidosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        Nenhum pedido de compra encontrado.
                      </td>
                    </tr>
                  )}
                  {pedidosFiltrados.map((pedido) => (
                    <tr
                      key={pedido.id}
                      className="hover:bg-card/[0.02] transition-colors group cursor-pointer"
                      onClick={() => setPedidoSelecionado(pedido)}
                    >
                      <td className="p-6">
                        <div className="font-black text-sm">#{pedido.id.slice(0, 8)}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {pedido.data_emissao
                            ? format(parseISO(pedido.data_emissao), 'dd/MM/yyyy', {
                                locale: ptBR,
                              })
                            : 'Sem data'}
                        </div>
                      </td>
                      <td className="p-6">
                        <div className="font-bold">
                          {pedido.fornecedores?.nome_fantasia ??
                            pedido.fornecedores?.razao_social ??
                            'Fornecedor não informado'}
                        </div>
                      </td>
                      <td className="p-6 text-sm text-muted-foreground font-medium">
                        {pedido.itens_pedido_compra.length} itens
                      </td>
                      <td className="p-6 font-black text-primary">
                        {formatCurrency(Number(pedido.valor_total))}
                      </td>
                      <td className="p-6">{getStatusBadge(pedido.status)}</td>
                      <td className="p-6 text-right">
                        <Button
                          aria-label="Ver pedido"
                          variant="ghost"
                          size="icon"
                          className="rounded-full hover:bg-primary/10 hover:text-primary opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPedidoSelecionado(pedido);
                          }}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      </motion.div>

      <PedidoCompraForm open={formOpen} onOpenChange={setFormOpen} />
      <PedidoCompraDetailDialog
        pedido={pedidoSelecionado}
        onOpenChange={(open) => !open && setPedidoSelecionado(null)}
      />
    </div>
  );
}
