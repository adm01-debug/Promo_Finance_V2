import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HistoricoSimulacoesRegimePanel } from '@/components/tributario/simulacoes-historico/HistoricoSimulacoesRegimePanel';

export default function HistoricoSimulacoesRegime() {
  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <History className="h-6 w-6 text-primary" /> Histórico de Simulações de Regime
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Todas as simulações salvas com inputs, resultado por regime e versão do motor. Abra,
            compare duas execuções lado a lado ou reexecute com os mesmos inputs.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/tributario/simulacao-regimes">Nova simulação</Link>
        </Button>
      </div>
      <HistoricoSimulacoesRegimePanel />
    </div>
  );
}
