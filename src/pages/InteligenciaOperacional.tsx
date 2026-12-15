import { HealthScoreCard } from '@/components/dashboard/HealthScoreCard';
import { CentroAcoesInteligentes } from '@/components/dashboard/CentroAcoesInteligentes';
import { AlertasPreditivosPanel } from '@/components/dashboard/AlertasPreditivosPanel';
import { MetasFinanceirasPanel } from '@/components/dashboard/MetasFinanceirasPanel';
import { PlanosAcaoPanel } from '@/components/dashboard/PlanosAcaoPanel';
import { BrainCircuit } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useDadosAlertasPreditivos } from '@/hooks/useDadosAlertasPreditivos';

import { motion } from 'framer-motion';

export default function InteligenciaOperacionalPage() {
  const { hash } = useLocation();
  // E-051: a página não tem seletor; mostra a empresa ativa.
  const { currentEmpresaId } = useAuth();
  // #052 da auditoria do PLANO_100: o atalho da command palette e da sidebar
  // apontam para /inteligencia#alertas-preditivos, mas só '#action-matrix' era
  // tratado — o usuário caía no topo da página. A lista abaixo é o que a
  // navegação realmente publica (commandPaletteNavigation.ts:242, sidebarNavGroupsData.ts:99).
  const { data: dadosAlertas } = useDadosAlertasPreditivos();

  useEffect(() => {
    if (hash !== '#action-matrix' && hash !== '#alertas-preditivos') return;
    const alvo = hash.slice(1);
    const tryScroll = () => {
      const el = document.getElementById(alvo);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      return false;
    };
    if (!tryScroll()) {
      const t1 = window.setTimeout(tryScroll, 250);
      const t2 = window.setTimeout(tryScroll, 800);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [hash]);

  return (
    <div className="container mx-auto p-6 space-y-8">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-xl">
            <BrainCircuit className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Inteligência Operacional 360°</h1>
        </div>
        <p className="text-muted-foreground">
          Monitoramento neural, Health Score e ações automáticas baseadas em IA
        </p>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-1"
        >
          <HealthScoreCard empresaId={currentEmpresaId} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-2"
        >
          <CentroAcoesInteligentes empresaId={currentEmpresaId} />
        </motion.div>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        <motion.div
          id="alertas-preditivos"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="scroll-mt-24"
        >
          <AlertasPreditivosPanel
            saldoAtual={dadosAlertas?.saldoAtual ?? 0}
            receitasPrevistas={dadosAlertas?.receitasPrevistas ?? []}
            despesasPrevistas={dadosAlertas?.despesasPrevistas ?? []}
            historicoInadimplencia={dadosAlertas?.historicoInadimplencia ?? []}
            defaultExpanded={true}
          />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <PlanosAcaoPanel />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <MetasFinanceirasPanel defaultExpanded={true} />
      </motion.div>
    </div>
  );
}
