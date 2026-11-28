import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { exportToCSV, exportToPDF, escapeHtml } from '../export-utils';

describe('escapeHtml', () => {
  it('escapa caracteres que abrem HTML', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
    );
    expect(escapeHtml(null)).toBe('');
  });
});

describe('exportToCSV', () => {
  let conteudo = '';

  beforeEach(() => {
    conteudo = '';
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const OriginalBlob = globalThis.Blob;
    vi.spyOn(globalThis, 'Blob').mockImplementation(
      class extends OriginalBlob {
        constructor(parts: BlobPart[], options?: BlobPropertyBag) {
          conteudo = parts.join('');
          super(parts, options);
        }
      } as unknown as typeof Blob
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it('neutraliza fórmulas vindas de texto (CSV injection)', () => {
    exportToCSV(
      [
        { nome: '=HYPERLINK("http://evil","clique")', obs: '+1' },
        { nome: 'Normal', obs: '-3' },
      ],
      [
        { key: 'nome', header: 'Nome' },
        { key: 'obs', header: 'Obs' },
      ],
      'teste'
    );

    expect(conteudo).toContain(`"'=HYPERLINK(""http://evil"",""clique"")"`);
    expect(conteudo).toContain('"\'+1"');
    expect(conteudo).toContain('"Normal"');
    expect(conteudo).toContain('"\'-3"');
    expect(conteudo).not.toMatch(/(^|;)"=/m);
  });

  it('mantém números negativos como número, sem apóstrofo', () => {
    exportToCSV([{ valor: -150.5 }], [{ key: 'valor', header: 'Valor' }], 'teste');
    expect(conteudo).toContain('"-150,5"');
  });
});

describe('exportToPDF', () => {
  it('escapa valores e cabeçalhos injetados no HTML da janela', () => {
    const written: string[] = [];
    const win = {
      document: { write: (html: string) => written.push(html), close: vi.fn() },
      opener: {},
      print: vi.fn(),
    };
    vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window);

    exportToPDF(
      [{ descricao: '<script>alert(1)</script>' }],
      [{ key: 'descricao', header: '<b>Desc</b>' }],
      '<img src=x onerror=alert(1)>'
    );

    const html = written.join('');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;Desc&lt;/b&gt;');
    expect(html).not.toContain('<img src=x');
    expect(win.opener).toBeNull();
    vi.restoreAllMocks();
  });
});
