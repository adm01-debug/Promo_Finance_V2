/**
 * E-072 - jspdf, jspdf-autotable, xlsx, jszip e canvas-confetti só entram por
 * import() dinâmico. Import estático de valor no código de produção coloca a lib
 * no grafo estático da página (ou do entry) que mostra o botão de exportar.
 */
import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(__dirname, '..', '..');
const LIBS = ['jspdf', 'jspdf-autotable', 'xlsx', 'jszip', 'canvas-confetti'];
const importEstatico = new RegExp(
  `^import\\s+(?!type\\b)[^;]*?from\\s+['"](${LIBS.join('|')})['"]`,
  'm'
);

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return nome === '__tests__' ? [] : arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome) ? [caminho] : [];
  });
}

describe('libs de exportação sob demanda (E-072)', () => {
  it('nenhum módulo de produção importa estaticamente as libs pesadas', () => {
    const violacoes = arquivos(RAIZ)
      .filter((f) => importEstatico.test(readFileSync(f, 'utf8')))
      .map((f) => relative(RAIZ, f));
    expect(violacoes).toEqual([]);
  });

  it('confetti-lazy carrega a lib no primeiro disparo e repassa as opções', async () => {
    const disparar = vi.fn();
    vi.doMock('canvas-confetti', () => ({ default: disparar }));
    vi.resetModules();
    const { confetti } = await import('@/lib/confetti-lazy');
    confetti({ particleCount: 7 });
    await vi.waitFor(() => expect(disparar).toHaveBeenCalledWith({ particleCount: 7 }));
    vi.doUnmock('canvas-confetti');
  });

  it('carregarJsPDF devolve o construtor e o autoTable', async () => {
    const { carregarJsPDF } = await import('@/lib/jspdf-lazy');
    const { jsPDF, autoTable } = await carregarJsPDF();
    expect(typeof jsPDF).toBe('function');
    expect(typeof autoTable).toBe('function');
  });
});
