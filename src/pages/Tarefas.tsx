import { registrarTarefasDoFinance } from '@/lib/tarefas/registrarTarefas';
import { TasksModule } from '@/vendor/promo-tarefas';

registrarTarefasDoFinance();

/**
 * RB-024 — quadro de tarefas do Financeiro (módulo promo-tarefas): lista,
 * quadro e agenda das tarefas do sistema `finance`. É onde cai "Pagar
 * fornecedor" (quadro Contas a Pagar) quando o Supply pede um pagamento.
 */
export default function Tarefas() {
  return <TasksModule />;
}
