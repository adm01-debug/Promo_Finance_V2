/**
 * Etapa 162 (ACH-HK-06) — as mutations da conciliação invalidam a raiz real
 * ['conciliacao'], que é a raiz de ['conciliacao','transacoes-banco', banco]
 * (useConciliacaoPageState.ts:78). Antes apontavam para ['transacoes-bancarias'],
 * chave que não sobrou em nenhum useQuery.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient } from '@tanstack/react-query';

const arquivos = [
  resolve(__dirname, '../useConciliacao.ts'),
  resolve(__dirname, '../../components/conciliacao/ConciliacaoSplitDialog.tsx'),
  resolve(__dirname, '../../pages/ContasBancarias.tsx'),
];

describe('conciliação — invalidação por prefixo (etapa 162)', () => {
  it('nenhuma invalidação aponta para a chave morta transacoes-bancarias', () => {
    for (const arquivo of arquivos) {
      const fonte = readFileSync(arquivo, 'utf8');
      expect(fonte, arquivo).not.toContain("queryKey: ['transacoes-bancarias']");
    }
  });

  it('invalidar ["conciliacao"] alcança a chave por banco da tela', async () => {
    const queryClient = new QueryClient();
    const chave = ['conciliacao', 'transacoes-banco', 'banco-1'];
    queryClient.setQueryData(chave, [{ id: 'tx' }]);

    await queryClient.invalidateQueries({ queryKey: ['conciliacao'] });

    expect(queryClient.getQueryState(chave)?.isInvalidated).toBe(true);
  });
});
