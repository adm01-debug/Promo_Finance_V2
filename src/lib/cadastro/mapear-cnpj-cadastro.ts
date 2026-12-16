import type { CnpjaData } from '@/hooks/useCnpjaLookup';

/**
 * Campos de cadastro (cliente/fornecedor) que a consulta de CNPJ consegue preencher.
 * As chaves seguem o schema dos formulários (snake_case).
 */
export type CamposPreenchiveisPorCnpj = {
  razao_social: string;
  nome_fantasia: string;
  endereco: string;
  cidade: string;
  estado: string;
  ramo_atividade: string;
};

function comporEndereco(endereco: CnpjaData['endereco'] | null | undefined): string {
  if (!endereco) return '';
  const linha = [endereco.logradouro, endereco.numero].filter(Boolean).join(', ');
  const partes = [linha, endereco.complemento, endereco.bairro, endereco.cep].filter(Boolean);
  return partes.join(' - ');
}

/**
 * Traduz a resposta do CNPJá para os campos dos cadastros.
 * Só devolve chave com conteúdo: campo em branco na Receita não apaga o que o usuário digitou.
 */
export function mapearCnpjParaCadastro(
  data: CnpjaData | null | undefined
): Partial<CamposPreenchiveisPorCnpj> {
  if (!data) return {};
  const campos: Partial<CamposPreenchiveisPorCnpj> = {};
  if (data.razaoSocial) campos.razao_social = data.razaoSocial;
  if (data.nomeFantasia) campos.nome_fantasia = data.nomeFantasia;
  const endereco = comporEndereco(data.endereco);
  if (endereco) campos.endereco = endereco;
  if (data.endereco?.cidade) campos.cidade = data.endereco.cidade;
  if (data.endereco?.uf && data.endereco.uf.length === 2) {
    campos.estado = data.endereco.uf.toUpperCase();
  }
  if (data.cnaePrincipal?.descricao) campos.ramo_atividade = data.cnaePrincipal.descricao;
  return campos;
}
