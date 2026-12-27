import { format, parseISO } from 'date-fns';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useAvisosExternos, useTestarAvisoExterno } from '@/hooks/useAvisosExternos';

/** Os avisos de falha não estão saindo do sistema. Só o administrador vê. */
export function AvisoAlertasSemSair() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return null;
  return <Aviso />;
}

function Aviso() {
  const { data } = useAvisosExternos();
  const testar = useTestarAvisoExterno();
  if (!data || data.saindo) return null;
  return (
    <Alert variant="error">
      <AlertTitle>Os avisos de falha não estão saindo do sistema</AlertTitle>
      <AlertDescription>
        {data.sem_sair_desde && `Desde ${format(parseISO(data.sem_sair_desde), 'dd/MM/yyyy')}, `}
        {data.tentativas.toLocaleString('pt-BR')} avisos foram recusados pelo serviço de e-mail.
        Troque a chave do Resend nos segredos do servidor e teste.
        <Button
          variant="outline"
          size="sm"
          className="mt-2 block"
          disabled={testar.isPending}
          onClick={() => testar.mutate()}
        >
          {testar.isPending ? 'Testando...' : 'Testar agora'}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
