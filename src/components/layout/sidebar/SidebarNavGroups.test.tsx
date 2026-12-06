/**
 * N-051 - o item da rota ativa recebe destaque visível (fundo + barra à
 * esquerda), não só a cor do ícone; os demais itens ficam sem destaque.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useAprovacoesPendentesCount', () => ({
  useAprovacoesPendentesCount: () => ({ count: 0 }),
}));
vi.mock('@/hooks/useAlertas', () => ({ useAlertasNaoLidos: () => ({ data: 0 }) }));
vi.mock('@/hooks/useAlertasTributariosCount', () => ({
  useAlertasTributariosCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useWhatsAppUnreadCount', () => ({
  useWhatsAppUnreadCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useRealtimeAlertas', () => ({ useRealtimeAlertas: () => undefined }));
vi.mock('@/hooks/useRealtimeAnomalias', () => ({ useRealtimeAnomalias: () => undefined }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, fallback: string) => fallback }),
}));

import { SidebarNavGroups } from './SidebarNavGroups';
import { navGroups } from './sidebarNavGroupsData';
import { bottomNavItems } from './mobileBottomNavItems';
import { ROUTE_META, getRouteMeta, getRouteMenuLabel } from '@/lib/navigation';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function renderEm(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <SidebarNavGroups collapsed={false} />
    </MemoryRouter>
  );
}

describe('SidebarNavGroups - destaque do item ativo (N-051)', () => {
  it('aplica fundo e barra à esquerda no item da rota ativa', () => {
    renderEm('/contas-pagar');
    const ativo = screen.getByRole('link', { name: /Contas a Pagar/ });
    expect(ativo).toHaveAttribute('aria-current', 'page');
    expect(ativo).toHaveClass('bg-accent', 'text-accent-foreground', 'border-primary');
    expect(ativo).not.toHaveClass('text-muted-foreground');
  });

  it('item inativo do mesmo grupo não recebe o destaque', () => {
    renderEm('/contas-pagar');
    const inativo = screen.getByRole('link', { name: /Contas a Receber/ });
    expect(inativo).not.toHaveAttribute('aria-current');
    expect(inativo).toHaveClass('text-muted-foreground', 'border-transparent');
    expect(inativo).not.toHaveClass('bg-accent');
    expect(inativo).not.toHaveClass('border-primary');
  });
});

/**
 * N-082 - o nome que o usuário clica no menu é o nome da rota em
 * ROUTE_META (título da aba, breadcrumb e recentes saem dali).
 */
describe('rótulos do menu × ROUTE_META (N-082)', () => {
  const itens = navGroups.flatMap((g) => g.items);

  it('todo item que aponta para uma tela tem metadado e usa o nome dele', () => {
    const divergentes = itens
      .filter((item) => !item.href.includes('#'))
      .flatMap((item) => {
        const meta = getRouteMeta(item.href);
        if (!meta) return [`${item.href}: sem ROUTE_META`];
        if (item.label !== undefined) return [`${item.href}: rótulo próprio "${item.label}"`];
        return getRouteMenuLabel(item.href) === meta.label ? [] : [item.href];
      });
    expect(divergentes).toEqual([]);
  });

  it('rótulo explícito só em âncora (#seção), que nomeia um trecho e não a tela', () => {
    const explicitos = itens.filter((item) => item.label !== undefined);
    expect(explicitos.length).toBeGreaterThan(0);
    for (const item of explicitos) expect(item.href).toContain('#');
  });

  it('bottom nav: rótulo explícito é abreviação contida no nome canônico', () => {
    for (const item of bottomNavItems) {
      const canonico = getRouteMeta(item.href)?.label;
      expect(canonico, item.href).toBeDefined();
      if (item.label === undefined) continue;
      expect(` ${canonico} `.toLowerCase()).toContain(` ${item.label.toLowerCase()} `);
    }
    expect(bottomNavItems.find((i) => i.href === '/')?.label).toBeUndefined();
  });

  it('o link renderizado mostra o mesmo nome do título da rota', () => {
    renderEm('/financeiro');
    expect(screen.getByRole('link', { name: 'Visão Geral Financeira' })).toHaveAttribute(
      'href',
      '/financeiro'
    );
    renderEm('/bi');
    expect(screen.getByRole('link', { name: 'BI Analytics' })).toHaveAttribute('href', '/bi');
    expect(screen.queryByText('BI Gestão Estratégica')).not.toBeInTheDocument();
    // Renderiza a sidebar inteira duas vezes: sob coverage em máquina carregada passa de 10 s.
  }, 30_000);
});

/**
 * N-082 - o menu lê o nome do ROUTE_META, então o metadado tem de ser o
 * nome com que a tela se apresenta (h1/PageHeader). Nas telas em que o
 * rótulo antigo do menu já era o título, o ROUTE_META guarda esse nome
 * longo; senão o usuário clica num nome e chega numa página com outro.
 */
describe('ROUTE_META × título da página (N-082)', () => {
  const PAGINA_DA_ROTA: Record<string, string> = {
    '/contas-pagar/bloqueios': 'src/pages/BloqueiosDuplicidade.tsx',
    '/relatorios': 'src/pages/Relatorios.tsx',
    '/clientes': 'src/pages/Clientes.tsx',
    '/contas-bancarias': 'src/pages/ContasBancarias.tsx',
    '/tesouraria': 'src/pages/Tesouraria.tsx',
    '/orcamento-evento': 'src/pages/OrcamentoEvento.tsx',
    '/compras': 'src/pages/Compras.tsx',
    '/benchmarking': 'src/pages/BenchmarkingSetorial.tsx',
    '/inteligencia': 'src/pages/InteligenciaOperacional.tsx',
    '/asaas': 'src/pages/Asaas.parts.tsx',
    '/admin/api': 'src/pages/admin/ApiManagement.tsx',
    '/tributario/arquitetura': 'src/pages/tributario/ArquiteturaModular.tsx',
    '/tributario/auditoria': 'src/pages/tributario/AuditoriaCompliance.tsx',
    '/tributario/darf': 'src/pages/tributario/DarfConsolidado.tsx',
    '/tributario/importacao-xml': 'src/pages/tributario/ImportacaoXML.tsx',
    '/tributario/ipi-iss': 'src/pages/tributario/IpiIss.tsx',
    '/tributario/sped': 'src/pages/tributario/SpedExport.tsx',
  };

  /** Títulos literais da página: `title="..."` do PageHeader e texto dos <h1>. */
  function titulosDaPagina(arquivo: string): string[] {
    const fonte = readFileSync(join(process.cwd(), arquivo), 'utf8');
    const doHeader = [...fonte.matchAll(/<PageHeader[^>]*?\btitle="([^"]+)"/g)].map((m) => m[1]);
    // Remove tags até estabilizar (tags aninhadas/quebradas não sobram no texto).
    const semTags = (texto: string) => {
      let atual = texto;
      for (let antes = ''; antes !== atual;) {
        antes = atual;
        atual = atual.replace(/<[^>]*>/g, '');
      }
      return atual;
    };
    const dosH1 = [...fonte.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) =>
      semTags(m[1].replace(/\{' '\}/g, ' '))
        .replace(/\s+/g, ' ')
        .trim()
    );
    return [...doHeader, ...dosH1].filter(Boolean);
  }

  it.each(Object.entries(PAGINA_DA_ROTA))('%s: metadado = título da tela', (rota, arquivo) => {
    const titulos = titulosDaPagina(arquivo);
    expect(titulos.length, arquivo).toBeGreaterThan(0);
    for (const titulo of titulos) expect(titulo, arquivo).toBe(getRouteMeta(rota)?.label);
  });

  it('o menu mostra para /contas-pagar/bloqueios o mesmo nome do título', () => {
    expect(getRouteMenuLabel('/contas-pagar/bloqueios')).toBe('Cofre de Integridade');
  });
});

/**
 * Trava de descoberta: tela com metadado de rota tem de estar alcançável pelo
 * menu. Sem isso, painel pronto só é acessado digitando a URL.
 */
describe('cobertura do menu', () => {
  // Backlog, não decisão de produto: `/tributario/*` e `/reforma-tributaria`
  // ficam em sidebarFiscalNavGroup.ts (arquivo com PR aberta); `/dashboard` é
  // apelido de `/` e `/status` é a página pública de status.
  const SEM_MENU_PENDENTE = [
    '/dashboard',
    '/status',
    '/reforma-tributaria',
    '/tributario',
    '/tributario/auditoria-overlay',
    '/tributario/calculadora',
    '/tributario/catalogos-fiscais',
    '/tributario/glossario',
    '/tributario/onboarding',
    '/tributario/pf-vinculada',
    '/tributario/recomendacao',
  ];

  function hrefsDoMenu(): Set<string> {
    const hrefs = new Set<string>();
    for (const grupo of navGroups)
      for (const item of grupo.items) hrefs.add(item.href.split('#')[0]);
    for (const item of bottomNavItems) hrefs.add(item.href.split('#')[0]);
    return hrefs;
  }

  it('toda rota com metadado aparece no menu (salvo o backlog declarado)', () => {
    const hrefs = hrefsDoMenu();
    const invisiveis = Object.keys(ROUTE_META)
      .filter((rota) => !rota.includes(':'))
      .filter((rota) => !hrefs.has(rota))
      .filter((rota) => !SEM_MENU_PENDENTE.includes(rota));
    expect(invisiveis).toEqual([]);
  });

  it('o backlog não guarda rota que já está no menu', () => {
    const hrefs = hrefsDoMenu();
    expect(SEM_MENU_PENDENTE.filter((rota) => hrefs.has(rota))).toEqual([]);
  });
});
