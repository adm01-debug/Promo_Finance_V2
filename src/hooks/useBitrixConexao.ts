import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { invokeEdge } from '@/lib/edge-function-error';
import {
  classificarConexaoBitrix,
  type MetaConexaoBitrix,
  type StatusConexaoBitrix,
} from '@/lib/bitrix/conexao';

/**
 * Estado real da conexão Bitrix24 da empresa. `bitrix_oauth_tokens` é só de
 * service_role, então a leitura passa pela edge `bitrix24-sync`
 * (action `connection_status`), que devolve metadados — nunca o token.
 */
export function useBitrixConexao() {
  const { currentEmpresaId } = useAuth();

  const query = useQuery({
    queryKey: ['bitrix-conexao', currentEmpresaId],
    queryFn: () =>
      invokeEdge<MetaConexaoBitrix>(
        'bitrix24-sync',
        { action: 'connection_status' },
        { silent: true }
      ),
    enabled: !!currentEmpresaId,
    staleTime: 60_000,
    retry: false,
  });

  const status: StatusConexaoBitrix | null = query.data
    ? classificarConexaoBitrix(query.data)
    : null;

  return { ...query, meta: query.data ?? null, status };
}
