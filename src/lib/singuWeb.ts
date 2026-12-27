/**
 * Links para o Singu V2, dono do cadastro de empresas e fornecedores.
 *
 * O Finance não cadastra fornecedor: quando ele ainda não existe, a pessoa abre o
 * formulário de empresa nova do Singu (`/empresas?novo=1`, src/pages/Empresas.tsx de lá).
 * `papel`, `nome` e `cnpj` vão junto para o Singu preencher o formulário.
 */

/** Endereço do Singu em produção. */
const SINGU_URL = 'https://singu-v2.vercel.app';

export function buildSinguNovoFornecedorUrl(
  opcoes: { nome?: string | null; documento?: string | null } = {}
): string {
  const params = new URLSearchParams({ novo: '1', papel: 'fornecedor' });
  const nome = opcoes.nome?.trim();
  if (nome) params.set('nome', nome);
  // Só CNPJ: CPF é dado de pessoa e não vai em endereço de página.
  const digitos = (opcoes.documento ?? '').replace(/\D/g, '');
  if (digitos.length === 14) params.set('cnpj', digitos);
  return `${SINGU_URL}/empresas?${params.toString()}`;
}
