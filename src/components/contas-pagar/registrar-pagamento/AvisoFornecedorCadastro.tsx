import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { SituacaoCadastro } from '@/hooks/useSituacaoAprovacaoConta';

interface AvisoFornecedorCadastroProps {
  cadastro: SituacaoCadastro | undefined;
  onEscolher: () => void;
}

/** Conta sem fornecedor cadastrado: avisa ou, com o bloqueio ligado, explica por que não paga. */
export function AvisoFornecedorCadastro({ cadastro, onEscolher }: AvisoFornecedorCadastroProps) {
  if (cadastro !== 'avisar' && cadastro !== 'bloquear') return null;
  const bloqueia = cadastro === 'bloquear';
  const Icone = bloqueia ? ShieldAlert : AlertTriangle;
  return (
    <Alert variant={bloqueia ? 'error' : 'warning'}>
      <Icone className="h-4 w-4" />
      <AlertTitle>Fornecedor sem cadastro</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          {bloqueia
            ? 'O pagamento só sai para fornecedor cadastrado. Escolha quem recebe ou peça o cadastro no Singu.'
            : 'O pagamento pode ser feito, mas fica registrado como feito sem cadastro. Prefira escolher quem recebe.'}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={onEscolher}>
          Escolher fornecedor
        </Button>
      </AlertDescription>
    </Alert>
  );
}
