/**
 * N-178 - paleta gerada do ROUTE_META e filtrada pelo papel do usuário.
 */
import { describe, expect, it, vi } from 'vitest';
import type { AppRole } from '@/hooks/useAuth';
import { ROUTE_META } from '@/lib/navigation';
import { buildManagementCommandGroups } from './commandPaletteManagement';
import {
  buildNavigationCommandGroups,
  destinosDosComandos,
  filtrarComandosPorPapel,
} from './commandPaletteNavigation';

function paletaDo(papeis: AppRole[]) {
  const navigate = vi.fn();
  const hasRole = (exigidos: AppRole[]) => exigidos.some((p) => papeis.includes(p));
  const gestao = filtrarComandosPorPapel(buildManagementCommandGroups(navigate, vi.fn()), hasRole);
  const navegacao = buildNavigationCommandGroups(navigate, {
    hasRole,
    excluir: destinosDosComandos(gestao),
  });
  const comandos = [...navegacao, ...gestao].flatMap((g) => g.items);
  const destinos = comandos.flatMap((c) => (c.href ? [c.href.split('#')[0]] : []));
  const hrefs = comandos.flatMap((c) => (c.href ? [c.href] : []));
  return { navigate, navegacao, gestao, comandos, destinos: new Set(destinos), hrefs };
}

describe('paleta gerada do ROUTE_META (N-178)', () => {
  it('admin alcança todas as rotas com metadado (exceto o alias /dashboard)', () => {
    const { destinos } = paletaDo(['admin']);
    const fora = Object.keys(ROUTE_META).filter((p) => p !== '/dashboard' && !destinos.has(p));
    expect(fora).toEqual([]);
    expect(destinos.has('/admin/scim-audit')).toBe(true);
    expect(destinos.has('/tributario/calculadora')).toBe(true);
  });

  it('comando de rota usa o nome do ROUTE_META e navega para ela', () => {
    const { navegacao, navigate } = paletaDo(['admin']);
    const itens = navegacao.flatMap((g) => g.items).filter((i) => i.id.startsWith('rota:'));
    for (const item of itens) expect(item.title).toBe(ROUTE_META[item.href as string].label);
    itens.find((i) => i.href === '/tributario/calculadora')?.action();
    expect(navigate).toHaveBeenCalledWith('/tributario/calculadora');
  });

  it('agrupa pela rota raiz: subtelas de /tributario e /admin ficam juntas', () => {
    const { navegacao } = paletaDo(['admin']);
    const grupo = (href: string) => navegacao.find((g) => g.items.some((i) => i.href === href));
    expect(grupo('/tributario/sped')?.heading).toBe('Tributário');
    expect(grupo('/admin/sre')?.heading).toBe('Configurações');
    expect(grupo('/tributario/sped')).toBe(grupo('/tributario/darf'));
  });

  it('não repete destino já oferecido pelos comandos de gestão', () => {
    const { hrefs } = paletaDo(['admin']);
    // Âncora (#seção) é outro destino: /clientes e /clientes#scoring convivem.
    expect(hrefs.filter((href, i) => hrefs.indexOf(href) !== i)).toEqual([]);
  });

  it('visualizador não vê comando que leva a tela que o ProtectedRoute nega', () => {
    const { destinos } = paletaDo(['visualizador']);
    const negadas = Object.entries(ROUTE_META)
      .filter(([, meta]) => meta.requiredRoles?.length)
      .map(([p]) => p);
    expect(negadas.length).toBeGreaterThan(20);
    for (const p of negadas) expect(destinos.has(p), p).toBe(false);
    expect(destinos.has('/audit-logs')).toBe(false); // comando de gestão filtrado
    expect(destinos.has('/contas-pagar')).toBe(true);
  });

  it('financeiro vê telas de admin+financeiro, mas não as só de admin', () => {
    const { destinos } = paletaDo(['financeiro']);
    expect(destinos.has('/admin/insights-ia')).toBe(true);
    expect(destinos.has('/tesouraria')).toBe(true);
    expect(destinos.has('/admin/scim-audit')).toBe(false);
    expect(destinos.has('/usuarios')).toBe(false);
  });
});
