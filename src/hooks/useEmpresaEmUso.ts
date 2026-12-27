import { useMemo } from 'react';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

export interface EmpresaEmUso {
  id: string;
  nome: string;
  /** Para documento (boleto): o nome legal, não o fantasia. */
  razaoSocial: string;
  cnpj: string;
}

/**
 * Empresa que a pessoa escolheu para trabalhar, a mesma da barra do topo. Nenhuma tela
 * escolhe "a primeira da lista": com uma empresa só ela é a resposta; com mais de uma e sem
 * escolha válida, `empresa` é nula e a tela pede a escolha.
 */
export function useEmpresaEmUso() {
  const { currentEmpresaId, availableEmpresas, focusEmpresa, isLoading } = useEmpresaScope();

  const opcoes = useMemo<EmpresaEmUso[]>(
    () =>
      availableEmpresas
        .filter((v) => v.empresa.ativo !== false)
        .map((v) => ({
          id: v.empresa_id,
          nome: v.empresa.nome_fantasia || v.empresa.razao_social || 'Empresa sem nome visível',
          razaoSocial: v.empresa.razao_social,
          cnpj: v.empresa.cnpj,
        })),
    [availableEmpresas]
  );

  return {
    empresa:
      opcoes.find((o) => o.id === currentEmpresaId) ?? (opcoes.length === 1 ? opcoes[0] : null),
    opcoes,
    /** Só com mais de uma empresa a escolha aparece na tela. */
    temEscolha: opcoes.length > 1,
    escolher: focusEmpresa,
    isLoading,
  };
}
