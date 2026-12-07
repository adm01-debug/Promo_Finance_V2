/** Rótulos compartilhados entre a aba de roteamento e o diálogo da regra. */

export interface EmpresaOpcao {
  id: string;
  razao_social: string | null;
  nome_fantasia?: string | null;
  cnpj?: string | null;
}

export interface ContaOpcao {
  id: string;
  banco: string | null;
  agencia?: string | null;
  conta?: string | null;
  empresa_id?: string | null;
}

export function rotuloConta(conta: ContaOpcao): string {
  const sufixo = [conta.agencia, conta.conta].filter(Boolean).join('-');
  return sufixo ? `${conta.banco ?? 'Banco'} — ${sufixo}` : (conta.banco ?? 'Banco');
}

export function rotuloEmpresa(empresa: EmpresaOpcao): string {
  const nome = empresa.nome_fantasia || empresa.razao_social || 'Empresa';
  return empresa.cnpj ? `${nome} · ${empresa.cnpj}` : nome;
}
