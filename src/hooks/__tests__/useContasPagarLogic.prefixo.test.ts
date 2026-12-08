/**
 * Etapa 161 (ACH-HK-04) — a query das solicitações de aprovação nasce sob a raiz
 * ['solicitacoes-aprovacao'], que as mutations de useAprovacoes já invalidam.
 * O React Query invalida por PREFIXO, então a chave filha também é alcançada.
 */
import { describe, it, expect } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('useContasPagarLogic — invalidação por prefixo (etapa 161)', () => {
  it('a chave usada pelo hook é alcançada por invalidateQueries(["solicitacoes-aprovacao"])', () => {
    const fonte = readFileSync(resolve(__dirname, '../useContasPagarLogic.ts'), 'utf8');
    expect(fonte).toContain("queryKey: ['solicitacoes-aprovacao', 'detalhes']");
    expect(fonte).not.toContain("'solicitacoes-aprovacao-detalhes'");
  });

  it('invalidar a raiz marca a chave filha como invalidada', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['solicitacoes-aprovacao', 'detalhes'], [{ id: 'x' }]);

    await queryClient.invalidateQueries({ queryKey: ['solicitacoes-aprovacao'] });

    expect(queryClient.getQueryState(['solicitacoes-aprovacao', 'detalhes'])?.isInvalidated).toBe(
      true
    );
  });

  it('a chave antiga NÃO era alcançada pela raiz (por isso a mudança)', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['solicitacoes-aprovacao-detalhes'], [{ id: 'x' }]);

    await queryClient.invalidateQueries({ queryKey: ['solicitacoes-aprovacao'] });

    expect(queryClient.getQueryState(['solicitacoes-aprovacao-detalhes'])?.isInvalidated).toBe(
      false
    );
  });
});
