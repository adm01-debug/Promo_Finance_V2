import { ShoppingCart, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

/**
 * RB-017: esta tela foi desligada. A criação de pedido de compra passou
 * para o Supply (RB-008) — o Finance só recebe o pedido de pagamento
 * (`pagamento.solicitado`) já com conta a pagar. Nada de `pedidos_compra`
 * foi apagado: a tabela e o histórico continuam no banco, só a tela de
 * criação/edição aqui no Finance foi desativada (e saiu do menu).
 */
export default function Compras() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen pb-20">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-[120px] animate-pulse" />
      </div>

      <div className="relative z-10 space-y-8 pt-4">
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
        </div>

        <Card className="p-10 border-none bg-background/20 backdrop-blur-3xl shadow-2xl rounded-[2rem] ring-1 ring-line-2 max-w-2xl">
          <h2 className="text-xl font-black mb-3">Esta tela foi desligada (RB-017)</h2>
          <p className="text-muted-foreground font-medium mb-2">
            O pedido de compra deixou de ser criado aqui no Finance. Agora ele nasce no Supply: a
            solicitação de compra vira pedido de pagamento e chega aqui já como conta a pagar,
            pronta para a tarefa "Pagar fornecedor".
          </p>
          <p className="text-muted-foreground font-medium mb-6">
            Nenhum pedido de compra anterior foi apagado — os dados continuam no banco. Para
            acompanhar pagamentos, use Contas a Pagar.
          </p>
          <Button
            size="lg"
            className="h-12 px-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black gap-2"
            onClick={() => navigate('/contas-pagar')}
          >
            Ir para Contas a Pagar <ArrowRight className="h-4 w-4" />
          </Button>
        </Card>
      </div>
    </div>
  );
}
