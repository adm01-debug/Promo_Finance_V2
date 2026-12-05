import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * E-030: docs/MATRIZ_PAPEIS.md é a fonte de consulta de rotas × papéis.
 * Este contrato lê `requiredRoles` direto de src/routes/*Routes.tsx e exige
 * que a tabela do documento liste exatamente as mesmas rotas e papéis.
 */

const RAIZ = process.cwd();
const ROTAS_DIR = join(RAIZ, 'src', 'routes');
const DOC = join(RAIZ, 'docs', 'MATRIZ_PAPEIS.md');

type Matriz = Map<string, { papeis: string; arquivo: string }>;

function normalizarPapeis(lista: string[]): string {
  return [...lista].sort().join(',');
}

function rotasDoCodigo(): Matriz {
  const matriz: Matriz = new Map();
  const arquivos = readdirSync(ROTAS_DIR).filter((f) => /Routes\.tsx$/.test(f));
  for (const arquivo of arquivos) {
    const fonte = readFileSync(join(ROTAS_DIR, arquivo), 'utf8');
    for (const bloco of fonte.split('<Route').slice(1)) {
      const path = /path="([^"]+)"/.exec(bloco)?.[1];
      const roles = /requiredRoles=\{\[([^\]]*)\]\}/.exec(bloco)?.[1];
      if (!path || roles === undefined) continue;
      const papeis = [...roles.matchAll(/'([^']+)'/g)].map((m) => m[1]);
      matriz.set(path, { papeis: normalizarPapeis(papeis), arquivo });
    }
  }
  return matriz;
}

function rotasDoDocumento(): Matriz {
  const doc = readFileSync(DOC, 'utf8');
  const matriz: Matriz = new Map();
  const linha = /^\|\s*`(\/[^`]*)`\s*\|\s*([^|]+?)\s*\|\s*`([^`]+)`\s*\|$/gm;
  for (const m of doc.matchAll(linha)) {
    const papeis = [...m[2].matchAll(/`([^`]+)`/g)].map((p) => p[1]);
    matriz.set(m[1], { papeis: normalizarPapeis(papeis), arquivo: m[3] });
  }
  return matriz;
}

describe('MATRIZ_PAPEIS.md × requiredRoles das rotas (E-030)', () => {
  const codigo = rotasDoCodigo();
  const documento = rotasDoDocumento();

  it('o parser encontra as rotas protegidas por papel no código', () => {
    expect(codigo.size).toBeGreaterThanOrEqual(29);
    expect(codigo.get('/tesouraria')?.papeis).toBe('admin,financeiro');
    expect(codigo.get('/usuarios')?.papeis).toBe('admin');
  });

  it('o documento lista exatamente as rotas com requiredRoles, com os mesmos papéis', () => {
    expect(Object.fromEntries(documento)).toEqual(Object.fromEntries(codigo));
  });

  it('as 9 rotas do E-030 aparecem no documento', () => {
    for (const rota of ['/usuarios', '/audit-logs', '/seguranca', '/integracoes']) {
      expect(documento.get(rota)?.papeis).toBe('admin');
    }
    for (const rota of [
      '/aprovacoes',
      '/pagamentos-recorrentes',
      '/asaas',
      '/bling',
      '/tesouraria',
    ]) {
      expect(documento.get(rota)?.papeis).toBe('admin,financeiro');
    }
  });

  it('ROUTE_META espelha os requiredRoles de toda rota protegida (etapa 191)', async () => {
    const { ROUTE_META } = await import('@/lib/navigation');
    const divergentes: string[] = [];
    for (const [path, { papeis }] of codigo) {
      if (path.includes(':')) continue;
      const meta = ROUTE_META[path]?.requiredRoles;
      if (!meta || normalizarPapeis(meta) !== papeis) {
        divergentes.push(`${path} (rota: ${papeis}; menu: ${meta?.join(',') ?? 'ausente'})`);
      }
    }
    expect(divergentes).toEqual([]);
  });

  it('o documento só omite o aviso "não roda no CI" quando o CI passa E2E_NONADMIN_*', () => {
    const ci = readFileSync(join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8');
    const doc = readFileSync(DOC, 'utf8');
    const ciPassaNonAdmin = /E2E_NONADMIN_EMAIL:\s*\$\{\{\s*secrets\.E2E_NONADMIN_EMAIL/.test(ci);
    expect(doc.includes('Não roda no CI hoje')).toBe(!ciPassaNonAdmin);
  });
});
