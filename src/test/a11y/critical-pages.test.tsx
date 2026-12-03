import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SkipLinks } from '@/components/accessibility/SkipLinks';

expect.extend(axeMatchers as never);

// N-081: páginas renderizadas com os painéis filhos mockados (o alvo é o
// cabeçalho, não os dados).
const nulo = () => null;
vi.mock('@/hooks/useAuth', () => ({
  // E-032: SSOAdmin (/admin/*) avalia o papel global.
  useAuth: () => ({ isAdmin: true, isAdminGlobal: true, isLoading: false }),
}));
vi.mock('@/hooks/useSavedFilterAlerts', () => ({ useSavedFilterAlerts: nulo }));
vi.mock('@/hooks/useRealtimeAuditToasts', () => ({ useRealtimeAuditToasts: nulo }));
vi.mock('@/components/insights-ia/InsightsIAKpis', () => ({ InsightsIAKpis: nulo }));
vi.mock('@/components/admin/AnomaliasDetectadasPanel', () => ({ AnomaliasDetectadasPanel: nulo }));
vi.mock('@/components/insights-ia/ConciliacaoHistoricoTab', () => ({
  ConciliacaoHistoricoTab: nulo,
}));
vi.mock('@/components/insights-ia/AprendizadoMetricasTab', () => ({
  AprendizadoMetricasTab: nulo,
}));
vi.mock('@/components/insights-ia/AuditoriaDecisoesTab', () => ({ AuditoriaDecisoesTab: nulo }));
vi.mock('@/components/compliance/ComplianceKpis', () => ({ ComplianceKpis: nulo }));
vi.mock('@/components/compliance/TrilhaFinanceiraTab', () => ({ TrilhaFinanceiraTab: nulo }));
vi.mock('@/components/compliance/TrilhaTributariaTab', () => ({ TrilhaTributariaTab: nulo }));
vi.mock('@/components/compliance/TrilhaSistemaTab', () => ({ TrilhaSistemaTab: nulo }));
vi.mock('@/components/compliance/ConformidadeFiscalTab', () => ({ ConformidadeFiscalTab: nulo }));
vi.mock('@/components/compliance/EvidenciasTab', () => ({ EvidenciasTab: nulo }));
vi.mock('@/components/compliance/VerificarIntegridadeTab', () => ({
  VerificarIntegridadeTab: nulo,
}));
vi.mock('@/components/admin/sso/SSOProvidersList', () => ({ SSOProvidersList: nulo }));
vi.mock('@/components/admin/sso/SSOWizardDialog', () => ({ SSOWizardDialog: nulo }));
vi.mock('@/components/admin/sso/SSOMetricsPanel', () => ({ SSOMetricsPanel: nulo }));
vi.mock('@/components/admin/sso/SSODocumentacao', () => ({ SSODocumentacao: nulo }));
vi.mock('@/components/admin/sso/ScimTokensTab', () => ({ ScimTokensTab: nulo }));
vi.mock('@/components/admin/sso/SSOSandboxPanel', () => ({ SSOSandboxPanel: nulo }));

const axeConfig = {
  rules: {
    // jsdom não calcula contraste — validado em e2e/Lighthouse
    'color-contrast': { enabled: false },
    region: { enabled: false },
  },
};

describe('A11y — componentes críticos WCAG 2.1 AA', () => {
  it('SkipLinks não possui violações', async () => {
    const { container } = render(<SkipLinks />);
    const results = await axe(container, axeConfig);
    expect(results).toHaveNoViolations();
  });

  it('Formulário básico (Label + Input + Button) não possui violações', async () => {
    const { container } = render(
      <form>
        <Label htmlFor="email-test">E-mail</Label>
        <Input id="email-test" type="email" placeholder="voce@empresa.com" />
        <Button type="submit">Enviar</Button>
      </form>
    );
    const results = await axe(container, axeConfig);
    expect(results).toHaveNoViolations();
  });

  it('Botão com aria-label não possui violações', async () => {
    const { container } = render(
      <Button aria-label="Fechar modal" type="button">
        ×
      </Button>
    );
    const results = await axe(container, axeConfig);
    expect(results).toHaveNoViolations();
  });
});

describe('N-081 — exatamente um h1 por página, vindo do PageHeader', () => {
  const paginas = {
    'admin/InsightsIA': () => import('@/pages/admin/InsightsIA'),
    'admin/ComplianceAuditoria': () => import('@/pages/admin/ComplianceAuditoria'),
    'admin/SSOAdmin': () => import('@/pages/admin/SSOAdmin'),
  } as const;

  it.each([
    ['admin/InsightsIA', 'Insights de IA'],
    ['admin/ComplianceAuditoria', 'Compliance & Auditoria'],
    ['admin/SSOAdmin', 'SSO Empresarial'],
  ] as const)('%s renderiza um único h1 com o título da tela', async (pagina, titulo) => {
    const { default: Pagina } = await paginas[pagina]();
    render(
      <MemoryRouter>
        <Pagina />
      </MemoryRouter>
    );
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(titulo);
  });

  // Catraca estática: página que usa PageHeader não monta um h1 próprio (dois
  // h1), e as já migradas não voltam a ter <h1 manual.
  it('nenhuma página combina <PageHeader> com <h1> próprio; migradas sem <h1>', () => {
    const dir = join(process.cwd(), 'src/pages');
    const arquivos = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
      (f) => f.endsWith('.tsx') && !f.includes('__tests__')
    );
    const duplicados = arquivos.filter((f) => {
      const src = readFileSync(join(dir, f), 'utf8');
      return src.includes('<PageHeader') && /<h1[\s>]/.test(src);
    });
    expect(duplicados).toEqual([]);
    for (const migrada of [
      'admin/InsightsIA.tsx',
      'admin/ComplianceAuditoria.tsx',
      'admin/SSOAdmin.tsx',
    ]) {
      const src = readFileSync(join(dir, migrada), 'utf8');
      expect(src, migrada).toContain('<PageHeader');
      expect(src, migrada).not.toMatch(/<h1[\s>]/);
    }
  });
});
