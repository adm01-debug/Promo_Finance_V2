/**
 * N-168 - contrato rotas declaradas ↔ ROUTE_META ↔ paleta.
 *
 * Rota nova sem metadado nasce sem título, breadcrumb, recentes e paleta;
 * meta sem rota é lixo que aparece em busca e leva a 404; requiredRoles
 * divergente do ProtectedRoute faz menu/recentes/paleta oferecerem tela
 * que a autorização nega. Este teste lê os arquivos de rota e falha em
 * qualquer um dos três casos.
 */
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROUTE_META, getRouteMeta } from '@/lib/navigation';
import {
  buildNavigationCommandGroups,
  destinosDosComandos,
} from '@/components/command-palette/commandPaletteNavigation';
import { buildManagementCommandGroups } from '@/components/command-palette/commandPaletteManagement';

const RAIZ = process.cwd();

/** Rotas declaradas que ficam sem ROUTE_META de propósito (públicas, dev, curinga). */
const SEM_META_PERMITIDO = new Set([
  '/auth',
  '/auth/corporate',
  '/reset-password',
  '/contador/:token',
  '/portal/:token',
  '/convite/:token',
  '/design-system-debug',
  '/__especimes',
  '/theme-diagnostics',
  '*',
]);

/**
 * Patamar de rotas (com metadado) alcançáveis pela paleta. Abaixo disso o
 * teste avisa sem falhar; suba o número quando a cobertura crescer.
 */
const PATAMAR_COBERTURA_PALETA = 119;

type Rotas = Map<string, string | null>;

function rotasDeclaradas(): Rotas {
  const arquivos = [
    join(RAIZ, 'src', 'App.tsx'),
    ...readdirSync(join(RAIZ, 'src', 'routes'))
      .filter((f) => /Routes\.tsx$/.test(f))
      .map((f) => join(RAIZ, 'src', 'routes', f)),
  ];
  const rotas: Rotas = new Map();
  for (const arquivo of arquivos) {
    const fonte = readFileSync(arquivo, 'utf8');
    for (const bloco of fonte.split('<Route').slice(1)) {
      const path = /^[^>]*?path="([^"]+)"/.exec(bloco)?.[1];
      if (!path) continue;
      const roles = /requiredRoles=\{\[([^\]]*)\]\}/.exec(bloco)?.[1];
      const papeis =
        roles === undefined
          ? null
          : [...roles.matchAll(/'([^']+)'/g)]
              .map((m) => m[1])
              .sort()
              .join(',');
      rotas.set(path, papeis);
    }
  }
  return rotas;
}

function hrefsDaPaleta(): string[] {
  const navigate = vi.fn();
  const gestao = buildManagementCommandGroups(navigate, vi.fn());
  const grupos = [
    ...buildNavigationCommandGroups(navigate, {
      hasRole: () => true,
      excluir: destinosDosComandos(gestao),
    }),
    ...gestao,
  ];
  for (const item of grupos.flatMap((g) => g.items)) item.action();
  return navigate.mock.calls
    .map(([to]) => to)
    .filter((to): to is string => typeof to === 'string')
    .map((to) => to.split(/[?#]/)[0] || '/');
}

describe('contrato rotas ↔ ROUTE_META ↔ paleta (N-168)', () => {
  const rotas = rotasDeclaradas();

  it('o parser enxerga as rotas do App e de src/routes', () => {
    expect(rotas.size).toBeGreaterThanOrEqual(130);
    expect(rotas.has('/auth')).toBe(true);
    expect(rotas.get('/tesouraria')).toBe('admin,financeiro');
  });

  it('toda rota declarada tem ROUTE_META, salvo a allowlist', () => {
    const semMeta = [...rotas.keys()].filter(
      (p) => !SEM_META_PERMITIDO.has(p) && getRouteMeta(p) === undefined
    );
    expect(semMeta).toEqual([]);
  });

  it('a allowlist não guarda rota removida nem rota que já ganhou metadado', () => {
    for (const p of SEM_META_PERMITIDO) {
      expect(rotas.has(p), `${p} não é mais declarada`).toBe(true);
      expect(getRouteMeta(p), `${p} já tem meta — tire da allowlist`).toBeUndefined();
    }
  });

  it('nenhum ROUTE_META órfão (sem rota declarada)', () => {
    const orfaos = Object.keys(ROUTE_META).filter((p) => !rotas.has(p));
    expect(orfaos).toEqual([]);
  });

  it('requiredRoles do ROUTE_META espelha o ProtectedRoute da rota', () => {
    const divergentes = [...rotas]
      .filter(([p]) => getRouteMeta(p))
      .flatMap(([p, papeisRota]) => {
        const papeisMeta = getRouteMeta(p)?.requiredRoles;
        const meta = papeisMeta ? [...papeisMeta].sort().join(',') : null;
        return meta === papeisRota ? [] : [`${p}: rota=${papeisRota} meta=${meta}`];
      });
    expect(divergentes).toEqual([]);
  });

  it('a paleta só leva a rotas declaradas', () => {
    const quebrados = hrefsDaPaleta().filter((href) => !rotas.has(href) && !getRouteMeta(href));
    expect(quebrados).toEqual([]);
  });

  it('avisa (sem falhar) quando a cobertura da paleta cai abaixo do patamar', () => {
    const alcancadas = new Set(hrefsDaPaleta().filter((href) => ROUTE_META[href]));
    const comMeta = Object.keys(ROUTE_META);
    if (alcancadas.size < PATAMAR_COBERTURA_PALETA) {
      const fora = comMeta.filter((p) => !alcancadas.has(p));
      console.warn(
        `[N-168] paleta cobre ${alcancadas.size}/${comMeta.length} rotas com metadado ` +
          `(patamar ${PATAMAR_COBERTURA_PALETA}). Fora da paleta: ${fora.join(', ')}`
      );
    }
    expect(alcancadas.size).toBeGreaterThan(0);
  });
});
