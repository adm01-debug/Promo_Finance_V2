/**
 * Conta Asaas de cada empresa.
 *
 * Cada empresa recebe na própria conta, com a própria chave, guardada como segredo do servidor:
 * `ASAAS_API_KEY_<ID_DA_EMPRESA>`, com o id em maiúsculas e `_` no lugar de `-`. A chave antiga,
 * `ASAAS_API_KEY`, só vale para a empresa declarada em `ASAAS_EMPRESA_ID`. Sem conta
 * configurada não há chave: nenhuma empresa cobra ou paga pela conta de outra.
 */
type LerEnv = (nome: string) => string | undefined;

export const segredoAsaasDaEmpresa = (empresaId: string): string =>
  `ASAAS_API_KEY_${empresaId.trim().toUpperCase().replaceAll('-', '_')}`;

export function chaveAsaasDaEmpresa(
  empresaId: string | null | undefined,
  env: LerEnv
): string | null {
  const id = empresaId?.trim().toLowerCase();
  if (!id) return null;
  const propria = env(segredoAsaasDaEmpresa(id))?.trim();
  if (propria) return propria;
  if (env('ASAAS_EMPRESA_ID')?.trim().toLowerCase() !== id) return null;
  return env('ASAAS_API_KEY')?.trim() || null;
}

export const MENSAGEM_SEM_CONTA_ASAAS =
  'Esta empresa ainda não tem conta Asaas configurada. Nada foi enviado. Peça ao administrador para configurar a conta dela.';

export const MENSAGEM_EMPRESA_INATIVA =
  'Esta empresa está desligada no cadastro. Nada foi enviado ao Asaas.';
