/**
 * N-024 — a aba ativa de Demonstrativos ficava em `localStorage`
 * (`'demonstrativos_active_tab'`): a tela reabria sempre na última aba usada,
 * um link enviado para o Balanço abria no DRE do destinatário e o Voltar do
 * navegador não desfazia a troca de aba.
 *
 * Gate de código-fonte, no estilo de
 * src/pages/__tests__/voltar-configuracoes.test.ts. O comportamento do
 * `?tab=` (back/forward, valor inválido caindo no padrão, sem empilhar duas
 * entradas por clique) é coberto por src/hooks/__tests__/useUrlTab.test.tsx;
 * aqui só se verifica que a tela passou a usá-lo — renderizar a página
 * inteira traria os ramos não cobertos dela para a catraca de cobertura.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TELA = 'src/pages/Demonstrativos.tsx';
const fonte = readFileSync(resolve(process.cwd(), TELA), 'utf8');

describe('aba de Demonstrativos na URL (N-024)', () => {
  it('usa useUrlTab com as três abas da tela', () => {
    expect(fonte).toContain("from '@/hooks/useUrlTab'");
    expect(fonte).toContain("const DEMONSTRATIVOS_TABS = ['dre', 'balanco', 'fluxo'] as const;");
    expect(fonte).toContain("useUrlTab('dre', DEMONSTRATIVOS_TABS)");
  });

  it('não guarda mais a aba ativa em localStorage', () => {
    expect(fonte).not.toContain('demonstrativos_active_tab');
  });

  it('as abas declaradas são exatamente as renderizadas', () => {
    const renderizadas = [...fonte.matchAll(/<TabsContent value="([^"]+)"/g)].map((m) => m[1]);
    expect(renderizadas).toEqual(['dre', 'balanco', 'fluxo']);
  });
});
