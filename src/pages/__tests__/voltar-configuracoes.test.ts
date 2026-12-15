/**
 * N-014/N-058 — as três telas de filtros usavam `<Link to="/configuracoes">`
 * rotulado Voltar: destino fixo, sem passar pelo useSmartBack nem pela guarda
 * de alterações não salvas. Gate de código-fonte, no mesmo estilo de
 * src/lib/arquitetura/__tests__/edge-functions-imports.test.ts.
 *
 * O comportamento do botão (histórico in-app, guarda de não salvos, rótulo do
 * destino, Alt+←) é coberto por
 * src/components/navigation/__tests__/BackButton.test.tsx; aqui só se verifica
 * que estas telas passaram a usá-lo — renderizar as três páginas inteiras só
 * para isso traz os ramos não cobertos delas para a catraca de cobertura.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TELAS = [
  'src/pages/admin/SharedFiltersAdmin.tsx',
  'src/pages/configuracoes/MinhasPreferencias.tsx',
  'src/pages/configuracoes/FiltrosSalvos.tsx',
];

const fonte = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('Voltar das telas de filtros (N-014/N-058)', () => {
  for (const tela of TELAS) {
    describe(tela, () => {
      it('usa o BackButton do design system', () => {
        const s = fonte(tela);
        expect(s).toContain("from '@/components/navigation/BackButton'");
        expect(s).toContain('<BackButton placement="page" />');
      });

      it('não tem Voltar artesanal com destino fixo', () => {
        const s = fonte(tela);
        // Link rotulado Voltar (aria-label ou texto) — o padrão que havia antes.
        expect(s).not.toMatch(/<Link[^>]*aria-label="Voltar/);
        // Nenhum Link para /configuracoes carregando o ícone de voltar.
        expect(s).not.toMatch(/<Link to="\/configuracoes">\s*<ArrowLeft/);
      });
    });
  }

  it('o BackButton usado é o que passa pelo Voltar semântico', () => {
    const s = fonte('src/components/navigation/BackButton.tsx');
    expect(s).toContain('useSmartBack');
    expect(s).toContain('navigateWithUnsavedGuard');
  });
});
