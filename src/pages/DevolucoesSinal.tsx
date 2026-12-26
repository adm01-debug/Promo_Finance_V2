import { Undo2 } from 'lucide-react';
import { DevolucoesSinalPanel } from '@/components/devolucoes/DevolucoesSinalPanel';
import { PageBackground, PageHeader } from '@/components/layout/PageHeader';

export default function DevolucoesSinalPage() {
  return (
    <div className="relative min-h-screen">
      <PageBackground />
      <div className="container mx-auto p-6 relative z-10">
        <PageHeader
          title="Devoluções de Sinal"
          subtitle="Pedido cancelado com sinal pago: o cliente recebe tudo de volta, sem desconto e sem virar crédito."
          icon={Undo2}
        />
        <DevolucoesSinalPanel />
      </div>
    </div>
  );
}
