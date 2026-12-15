import { Calculator } from 'lucide-react';
import { CalculoIvaPanel } from '@/components/reforma-tributaria/CalculoIvaPanel';
import { PageHeader, PageBackground } from '@/components/layout/PageHeader';

export default function CalculoIvaPage() {
  return (
    <div className="relative min-h-screen">
      <PageBackground />

      <div className="container mx-auto p-6 relative z-10">
        <PageHeader
          title="Calculadora de IVA"
          subtitle="CBS e IBS sobre o faturamento anual, ano a ano do cronograma da LC 214/2025."
          badge="Reforma Tributária"
          icon={Calculator}
          gradientFrom="from-blue-600"
          gradientVia="via-primary"
          gradientTo="to-emerald-500"
        />

        <CalculoIvaPanel />
      </div>
    </div>
  );
}
