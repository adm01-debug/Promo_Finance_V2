// Sem certificado A1 ativo a manifestação é recusada antes de sair do sistema;
// o aviso troca o erro técnico por uma instrução acionável.
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { useCertificadoAtivo } from '@/hooks/useCertificadoAtivo';

export function CertificadoAusenteAlert() {
  const { temCertificadoAtivo, verificado } = useCertificadoAtivo();
  if (!verificado || temCertificadoAtivo) return null;

  return (
    <Alert variant="error" title="Sem certificado digital ativo">
      A manifestação do destinatário na SEFAZ exige um certificado A1 válido cadastrado para a
      empresa. Cadastre em{' '}
      <Link to="/tributario/certificados-digitais" className="font-medium underline">
        Tributário › Certificados digitais
      </Link>{' '}
      para liberar ciência, confirmação, desconhecimento e operação não realizada.
    </Alert>
  );
}
