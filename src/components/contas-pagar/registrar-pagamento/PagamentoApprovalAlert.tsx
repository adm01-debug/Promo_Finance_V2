import { ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { formatCurrency } from '@/lib/formatters';

import type { SituacaoCadastro } from '@/hooks/useSituacaoAprovacaoConta';

interface PagamentoApprovalAlertProps {
  estaAprovado: boolean;
  /** Liberado por dois substitutos, à espera do prazo para sair. */
  esperandoPrazo?: boolean;
  /** Aprovada antes, mas a soma do dia passou do limite de quem assinou. */
  aprovacaoVencida?: boolean;
  temSolicitacaoPendente: boolean;
  solicitacaoRejeitada: boolean;
  motivoRejeicao?: string | null;
  valorMinimoAprovacao?: number;
  aFornecedor?: boolean;
  cadastro?: SituacaoCadastro;
  /** Maior entre a conta, a ordem de compra e a soma do dia para quem recebe. */
  somaDoDia?: number;
  limiteAnalista?: number;
}

export function PagamentoApprovalAlert({
  estaAprovado,
  esperandoPrazo,
  aprovacaoVencida,
  temSolicitacaoPendente,
  solicitacaoRejeitada,
  motivoRejeicao,
  valorMinimoAprovacao,
  aFornecedor,
  cadastro,
  somaDoDia,
  limiteAnalista,
}: PagamentoApprovalAlertProps) {
  if (estaAprovado) {
    return (
      <Alert className="border-success/50 bg-success/10">
        <ShieldCheck className="h-4 w-4 text-success" />
        <AlertTitle className="text-success">Pagamento Aprovado</AlertTitle>
        <AlertDescription>Este pagamento foi aprovado e pode ser efetuado.</AlertDescription>
      </Alert>
    );
  }

  if (esperandoPrazo) {
    return (
      <Alert className="border-warning/50 bg-warning/10">
        <AlertTitle className="text-warning">Liberado, à espera do prazo</AlertTitle>
        <AlertDescription>
          Dois substitutos assinaram. Pelo valor, o pagamento só sai algumas horas depois.
        </AlertDescription>
      </Alert>
    );
  }

  if (aprovacaoVencida) {
    return (
      <Alert variant="error">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>A aprovação não cobre mais este pagamento</AlertTitle>
        <AlertDescription>
          O valor ou a soma para quem recebe mudou depois da assinatura. Peça nova aprovação: acima
          de R$ 5.000 quem assina é a Diretora Financeira ou um sócio.
        </AlertDescription>
      </Alert>
    );
  }

  if (temSolicitacaoPendente) {
    return (
      <Alert className="border-warning/50 bg-warning/10">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <AlertTitle className="text-warning">Aguardando Aprovação</AlertTitle>
        <AlertDescription>
          Uma solicitação de aprovação foi enviada e está pendente de análise.
        </AlertDescription>
      </Alert>
    );
  }

  if (solicitacaoRejeitada) {
    return (
      <Alert variant="error">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>Aprovação Rejeitada</AlertTitle>
        <AlertDescription>
          A solicitação anterior foi rejeitada: {motivoRejeicao || 'Sem motivo informado'}
        </AlertDescription>
      </Alert>
    );
  }

  const passouNaSoma =
    !aFornecedor &&
    somaDoDia !== undefined &&
    limiteAnalista !== undefined &&
    somaDoDia > limiteAnalista;

  let motivo = `Pagamentos acima de ${formatCurrency(valorMinimoAprovacao || 0)} requerem aprovação prévia.`;
  if (passouNaSoma) {
    motivo = `Com as outras contas para quem recebe, no dia e em sete dias, são ${formatCurrency(somaDoDia)}: acima de ${formatCurrency(limiteAnalista)} aprova a Diretora Financeira ou um sócio.`;
  } else if (aFornecedor || cadastro) {
    // Sem fornecedor cadastrado: `ok` é devolução ao cliente e `isento`, tributo, salário ou tarifa.
    const quem = aFornecedor || (cadastro !== 'ok' && cadastro !== 'isento') ? ' a fornecedor' : '';
    motivo = `Pagamento${quem} sempre passa pela alçada: até R$ 5.000 aprova o analista financeiro; acima, a Diretora Financeira.`;
  }

  return (
    <Alert variant="error">
      <ShieldAlert className="h-4 w-4" />
      <AlertTitle>Aprovação Necessária</AlertTitle>
      <AlertDescription>{motivo}</AlertDescription>
    </Alert>
  );
}
