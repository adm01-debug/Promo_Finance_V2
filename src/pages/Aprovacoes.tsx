import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { AprovacoesPendentes } from '@/components/aprovacoes/AprovacoesPendentes';
import { ComprasEncerradasCard } from '@/components/aprovacoes/ComprasEncerradasCard';
import { AusenciasDaAlcadaCard } from '@/components/aprovacoes/AusenciasDaAlcadaCard';
import { LiberadosPelaDuplaCard } from '@/components/aprovacoes/LiberadosPelaDuplaCard';
import { PedidosDesfazerPagamento } from '@/components/aprovacoes/PedidosDesfazerPagamento';
import { PedidosCancelarTransferencia } from '@/components/aprovacoes/PedidosCancelarTransferencia';
import { ConfiguracaoAprovacaoCard } from '@/components/aprovacoes/ConfiguracaoAprovacaoCard';
import { HistoricoAprovacoes } from '@/components/aprovacoes/HistoricoAprovacoes';
import { PasswordResetApprovals } from '@/components/aprovacoes/PasswordResetApprovals';
import { AuditoriaResetSenha } from '@/components/aprovacoes/AuditoriaResetSenha';
import { useAuth } from '@/hooks/useAuth';
import { useSolicitacoesPendentes } from '@/hooks/useAprovacoes';
import { QueryBoundary } from '@/components/ui/query-boundary';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const Aprovacoes = () => {
  const { isAdmin } = useAuth();
  const pendentesQuery = useSolicitacoesPendentes();

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Aprovações</h1>
            <p className="text-muted-foreground">Workflow de aprovação de pagamentos</p>
          </div>
        </div>
      </motion.div>

      {/* Configurações e Reset de Senha - apenas admin */}
      {isAdmin && (
        <>
          <motion.div variants={itemVariants}>
            <ConfiguracaoAprovacaoCard />
          </motion.div>
          <motion.div variants={itemVariants}>
            <PasswordResetApprovals />
          </motion.div>
          <motion.div variants={itemVariants}>
            <AuditoriaResetSenha />
          </motion.div>
        </>
      )}

      <LiberadosPelaDuplaCard />
      <PedidosDesfazerPagamento />
      <PedidosCancelarTransferencia />
      <ComprasEncerradasCard />
      <AusenciasDaAlcadaCard />

      {/* Grid Principal */}
      <div className="grid gap-6 lg:grid-cols-2">
        <motion.div variants={itemVariants}>
          <QueryBoundary
            queries={pendentesQuery}
            renderWhileLoading
            errorTitle="Não foi possível carregar as aprovações pendentes"
          >
            <AprovacoesPendentes />
          </QueryBoundary>
        </motion.div>
        <motion.div variants={itemVariants}>
          <HistoricoAprovacoes />
        </motion.div>
      </div>
    </motion.div>
  );
};

export default Aprovacoes;
