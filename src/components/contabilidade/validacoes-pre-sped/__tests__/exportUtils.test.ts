import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { exportarJson, exportarPdf } from '../exportUtils';
import type { ValidacoesPreSpedArquivo } from '../types';

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
  },
}));

/** Dublê de jsPDF: só registra as chamadas que o exportador faz. */
const autoTable = vi.fn();
const save = vi.fn();
let docAtual: Record<string, unknown>;

class FakeJsPDF {
  internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
  lastAutoTable = { finalY: 100 };
  save = save;
  setDrawColor = vi.fn();
  setFillColor = vi.fn();
  setTextColor = vi.fn();
  setFont = vi.fn();
  setFontSize = vi.fn();
  roundedRect = vi.fn();
  text = vi.fn();
  constructor(public opts?: unknown) {
    docAtual = this as unknown as Record<string, unknown>;
  }
}

const carregarJsPDF = vi.fn(async () => ({
  jsPDF: FakeJsPDF as unknown as typeof import('jspdf').default,
  autoTable,
}));
vi.mock('@/lib/jspdf-lazy', () => ({ carregarJsPDF: () => carregarJsPDF() }));

const applyPdfLayout = vi.fn();
vi.mock('@/lib/pdf-layout', () => ({
  applyPdfLayout: (...a: unknown[]) => applyPdfLayout(...a),
  getAutoTableMargins: () => ({ left: 10, right: 10, top: 20, bottom: 20 }),
  getContentStartY: () => 30,
  PDF_BRAND: {
    border: [1, 2, 3],
    surface: [4, 5, 6],
    muted: [7, 8, 9],
    foreground: [10, 11, 12],
    destructive: [200, 0, 0],
    warning: [200, 150, 0],
  },
}));

const arquivo: ValidacoesPreSpedArquivo = {
  tipo: 'ECD',
  ano_calendario: 2026,
  hash_sha256: 'abcdef0123456789abcdef',
  status: 'validado',
  validacoes: { erros: [], avisos: [] },
  cnpj: '12.345.678/0001-99',
  razao_social: 'Promo Brindes',
  periodo_inicio: '2026-01-01',
  periodo_fim: '2026-12-31',
  gerado_por: 'ana',
  created_at: '2026-03-01T12:00:00.000Z',
  total_lancamentos: 1200,
  total_linhas: 4500,
};

const args = {
  arquivo,
  erros: ['Erro A', 'Erro B'],
  avisos: ['Aviso C'],
  errosFiltrados: ['Erro A'],
  avisosFiltrados: [],
  busca: ' conta ',
  baseFilename: 'sped-ecd-2026',
};

let criados: { href: string; download: string; click: ReturnType<typeof vi.fn> }[] = [];
let blobs: { partes: unknown[]; type: string }[] = [];

beforeEach(() => {
  toastSuccess.mockClear();
  toastError.mockClear();
  autoTable.mockClear();
  save.mockClear();
  applyPdfLayout.mockClear();
  carregarJsPDF.mockClear();
  criados = [];
  blobs = [];

  vi.stubGlobal(
    'Blob',
    class FakeBlob {
      type: string;
      constructor(partes: unknown[], opts?: { type?: string }) {
        this.type = opts?.type ?? '';
        blobs.push({ partes, type: this.type });
      }
    }
  );
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:x'),
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
    if (tag !== 'a') throw new Error(`tag inesperada: ${tag}`);
    const a = { href: '', download: '', click: vi.fn() };
    criados.push(a);
    return a as unknown as HTMLElement;
  }) as typeof document.createElement);
  vi.spyOn(document.body, 'appendChild').mockImplementation(((n: Node) => n) as never);
  vi.spyOn(document.body, 'removeChild').mockImplementation(((n: Node) => n) as never);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function payloadDoUltimoBlob() {
  const partes = blobs.at(-1)!.partes as string[];
  return JSON.parse(partes.join('')) as Record<string, never>;
}

describe('exportarJson', () => {
  it('baixa o arquivo completo com metadados, totais e listas', () => {
    exportarJson(args);

    expect(blobs).toHaveLength(1);
    expect(blobs[0].type).toBe('application/json');
    expect(criados[0].download).toBe('sped-ecd-2026.json');
    expect(criados[0].href).toBe('blob:x');
    expect(criados[0].click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');

    const p = payloadDoUltimoBlob() as unknown as {
      arquivo: Record<string, unknown>;
      filtro: unknown;
      totais: Record<string, number>;
      erros: string[];
      avisos: string[];
    };
    expect(p.arquivo).toMatchObject({
      tipo: 'ECD',
      ano_calendario: 2026,
      status: 'validado',
      hash_sha256: 'abcdef0123456789abcdef',
      cnpj: '12.345.678/0001-99',
      razao_social: 'Promo Brindes',
      gerado_por: 'ana',
      total_lancamentos: 1200,
      total_linhas: 4500,
    });
    expect(p.arquivo.periodo).toEqual({ inicio: '2026-01-01', fim: '2026-12-31' });
    expect(p.filtro).toBeNull();
    expect(p.totais).toEqual({ erros: 2, avisos: 1, erros_total: 2, avisos_total: 1 });
    expect(p.erros).toEqual(['Erro A', 'Erro B']);
    expect(p.avisos).toEqual(['Aviso C']);
    expect(toastSuccess).toHaveBeenCalledWith('Validações exportadas em JSON');
  });

  it('no modo filtrado exporta só o recorte, marca o termo e muda o nome do arquivo', () => {
    exportarJson({ ...args, apenasFiltrados: true });

    const p = payloadDoUltimoBlob() as unknown as {
      filtro: { termo: string };
      totais: Record<string, number>;
      erros: string[];
      avisos: string[];
    };
    expect(criados[0].download).toBe('sped-ecd-2026-filtrado.json');
    expect(p.filtro).toEqual({ termo: 'conta' });
    expect(p.erros).toEqual(['Erro A']);
    expect(p.avisos).toEqual([]);
    expect(p.totais).toEqual({ erros: 1, avisos: 0, erros_total: 2, avisos_total: 1 });
    expect(toastSuccess).toHaveBeenCalledWith(
      'JSON exportado com 1 erro(s) e 0 aviso(s) filtrados'
    );
  });

  it('completa o período e os opcionais ausentes a partir do ano-calendário', () => {
    exportarJson({
      ...args,
      arquivo: {
        tipo: 'ECF',
        ano_calendario: 2025,
        hash_sha256: null,
        status: 'pendente',
        validacoes: { erros: [], avisos: [] },
      },
    });
    const p = payloadDoUltimoBlob() as unknown as { arquivo: Record<string, unknown> };
    expect(p.arquivo.periodo).toEqual({ inicio: '2025-01-01', fim: '2025-12-31' });
    expect(p.arquivo.cnpj).toBeNull();
    expect(p.arquivo.razao_social).toBeNull();
    expect(p.arquivo.gerado_por).toBeNull();
    expect(p.arquivo.total_lancamentos).toBeNull();
    expect(p.arquivo.total_linhas).toBeNull();
    expect(typeof p.arquivo.gerado_em).toBe('string');
  });

  it('avisa no toast de erro quando a geração falha, sem lançar', () => {
    (URL.createObjectURL as unknown as ReturnType<typeof vi.fn>).mockImplementation(() => {
      throw new Error('sem blob');
    });
    expect(() => exportarJson(args)).not.toThrow();
    expect(toastError).toHaveBeenCalledWith('Erro ao exportar JSON');
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});

describe('exportarPdf', () => {
  it('monta cartões, tabela de metadados, grupos e salva com o nome base', async () => {
    await exportarPdf(args);

    expect(carregarJsPDF).toHaveBeenCalledTimes(1);
    // 4 cartões de resumo desenhados
    expect((docAtual.roundedRect as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(4);
    // 1 tabela de metadados + 1 por grupo de categoria
    expect(autoTable.mock.calls.length).toBeGreaterThanOrEqual(2);

    const corpoMeta = autoTable.mock.calls[0][1].body as [string, string][];
    const mapa = Object.fromEntries(corpoMeta);
    expect(mapa.Empresa).toBe('Promo Brindes');
    expect(mapa.CNPJ).toBe('12.345.678/0001-99');
    expect(mapa.Tipo).toBe('SPED ECD');
    expect(mapa['Ano-calendário']).toBe('2026');
    expect(mapa['Gerado por']).toBe('ana');
    expect(mapa['Total lançamentos']).toBe('1200');
    expect(mapa['Total linhas']).toBe('4500');
    expect(mapa['Hash SHA-256']).toBe('abcdef0123456789abcdef');
    expect(mapa['Período']).toContain('2026-01-01');

    expect(applyPdfLayout).toHaveBeenCalledWith(
      docAtual,
      expect.objectContaining({
        titulo: 'Validações SPED ECD',
        subtitulo: 'Ano-calendário 2026',
        rodapeInfo: 'SHA-256 abcdef0123456789…',
      })
    );
    expect(save).toHaveBeenCalledWith('sped-ecd-2026.pdf');
    expect(toastSuccess).toHaveBeenCalledWith('Validações exportadas em PDF');
  });

  it('cada erro e aviso aparece no corpo de algum grupo, com o prefixo certo', async () => {
    await exportarPdf(args);
    const conteudos = autoTable.mock.calls
      .slice(1)
      .flatMap((c) => (c[1].body as { content: string }[][]).map((l) => l[0].content));
    expect(conteudos).toContain('• ERROR: Erro A');
    expect(conteudos).toContain('• ERROR: Erro B');
    expect(conteudos).toContain('• WARN: Aviso C');
  });

  it('no modo filtrado escreve o termo, muda o subtítulo e o nome do arquivo', async () => {
    await exportarPdf({ ...args, apenasFiltrados: true });
    const textos = (docAtual.text as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(textos).toContain('Filtro aplicado: "conta"');
    expect(applyPdfLayout).toHaveBeenCalledWith(
      docAtual,
      expect.objectContaining({ subtitulo: 'Ano-calendário 2026 · filtrado' })
    );
    expect(save).toHaveBeenCalledWith('sped-ecd-2026-filtrado.pdf');
    expect(toastSuccess).toHaveBeenCalledWith('PDF exportado com 1 erro(s) e 0 aviso(s) filtrados');
  });

  it('sem nenhum item escreve a mensagem de vazio, sem tabela de grupo', async () => {
    await exportarPdf({
      ...args,
      erros: [],
      avisos: [],
      errosFiltrados: [],
      avisosFiltrados: [],
    });
    const textos = (docAtual.text as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(textos).toContain('Nenhum erro ou aviso encontrado.');
    expect(autoTable).toHaveBeenCalledTimes(1);
  });

  it('vazio no modo filtrado cita o termo da busca', async () => {
    await exportarPdf({
      ...args,
      errosFiltrados: [],
      avisosFiltrados: [],
      apenasFiltrados: true,
    });
    const textos = (docAtual.text as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(textos).toContain('Nenhum item corresponde ao filtro "conta".');
  });

  it('sem hash o rodapé fica de fora e o cartão mostra travessão', async () => {
    await exportarPdf({ ...args, arquivo: { ...arquivo, hash_sha256: null } });
    expect(applyPdfLayout).toHaveBeenCalledWith(
      docAtual,
      expect.objectContaining({ rodapeInfo: undefined })
    );
    const corpoMeta = Object.fromEntries(autoTable.mock.calls[0][1].body as [string, string][]);
    expect(corpoMeta['Hash SHA-256']).toBe('—');
  });

  it('completa empresa, CNPJ, período e totais ausentes com travessão', async () => {
    await exportarPdf({
      ...args,
      arquivo: {
        tipo: 'ECF',
        ano_calendario: 2024,
        hash_sha256: null,
        status: 'pendente',
        validacoes: { erros: [], avisos: [] },
      },
    });
    const mapa = Object.fromEntries(autoTable.mock.calls[0][1].body as [string, string][]);
    expect(mapa.Empresa).toBe('—');
    expect(mapa.CNPJ).toBe('—');
    expect(mapa['Gerado por']).toBe('—');
    expect(mapa['Total lançamentos']).toBe('—');
    expect(mapa['Total linhas']).toBe('—');
    expect(mapa['Período']).toBe('2024-01-01  →  2024-12-31');
    expect(mapa.Tipo).toBe('SPED ECF');
  });

  it('avisa no toast de erro quando o PDF falha, sem lançar', async () => {
    carregarJsPDF.mockRejectedValueOnce(new Error('bundle não carregou'));
    await expect(exportarPdf(args)).resolves.toBeUndefined();
    expect(toastError).toHaveBeenCalledWith('Erro ao exportar PDF');
    expect(save).not.toHaveBeenCalled();
  });
});
