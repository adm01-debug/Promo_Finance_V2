// Pré-requisito da manifestação SEFAZ: `sefaz-manifestar` recusa com
// `certificado_ativo_ausente` quando a empresa não tem certificado A1 ativo
// (supabase/functions/sefaz-manifestar/index.ts:143).
import { useCertificadosDigitais } from './useCertificadosDigitais';
import { useUserEmpresas } from './useUserEmpresas';
import { todayISOLocal } from '@/lib/formatters';

export interface CertificadoAtivoStatus {
  /** Há certificado ativo e dentro da validade em alguma empresa do usuário. */
  temCertificadoAtivo: boolean;
  /** Só fica true quando as duas consultas responderam — evita aviso em falso. */
  verificado: boolean;
}

export function useCertificadoAtivo(): CertificadoAtivoStatus {
  const vinculos = useUserEmpresas();
  const empresaIds = (vinculos.data ?? []).map((vinculo) => vinculo.empresa_id);
  const certificados = useCertificadosDigitais(empresaIds);

  const hoje = todayISOLocal();
  const temCertificadoAtivo = (certificados.data ?? []).some(
    (cert) => cert.ativo && cert.valido_ate >= hoje
  );

  return {
    temCertificadoAtivo,
    verificado: vinculos.isSuccess && empresaIds.length > 0 && certificados.isSuccess,
  };
}
