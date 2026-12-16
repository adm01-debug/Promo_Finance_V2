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

  it('neutraliza fórmulas vindas de texto (CSV injection)', async () => {
    await exportToCSV(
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

  it('mantém números negativos como número, sem apóstrofo', async () => {
    await exportToCSV([{ valor: -150.5 }], [{ key: 'valor', header: 'Valor' }], 'teste');
    expect(conteudo).toContain('"-150,5"');
  });
});

describe('exportToPDF', () => {
  function janelaFalsa(readyState: DocumentReadyState = 'complete') {
    const doc = document.implementation.createHTMLDocument('');
    Object.defineProperty(doc, 'readyState', { value: readyState });
    const win = {
      document: doc,
      opener: {} as unknown,
      print: vi.fn(),
      addEventListener: vi.fn(),
    };
    vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window);
    return { win, doc };
  }

  afterEach(() => vi.restoreAllMocks());

  it('escapa valores e cabeçalhos injetados no HTML da janela', async () => {
    const { win, doc } = janelaFalsa();

    await exportToPDF(
      [{ descricao: '<script>alert(1)</script>' }],
      [{ key: 'descricao', header: '<b>Desc</b>' }],
      '<img src=x onerror=alert(1)>'
    );

    const html = doc.body.innerHTML;
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;Desc&lt;/b&gt;');
    expect(html).not.toContain('<img src=x');
    expect(doc.querySelector('img, script')).toBeNull();
    expect(doc.title).toBe('<img src=x onerror=alert(1)>');
    expect(win.opener).toBeNull();
  });

  it('não usa document.write nem <script> inline; imprime sem script na janela', async () => {
    const { win, doc } = janelaFalsa();
    const write = vi.spyOn(doc, 'write');

    await exportToPDF(
      [{ descricao: 'ok', obs: '<img src=x onerror=alert(1)>' }],
      [
        { key: 'descricao', header: 'Desc' },
        // formatter que devolve HTML cru: sai como texto, nunca como elemento
        { key: 'obs', header: 'Obs', formatter: () => '<img src=x onerror=alert(1)>' },
      ],
      'Relatório'
    );

    expect(write).not.toHaveBeenCalled();
    expect(doc.querySelector('script')).toBeNull();
    expect(doc.querySelector('img, [onerror]')).toBeNull();
    expect(doc.head.querySelector('style')).not.toBeNull();
    expect(win.print).toHaveBeenCalledTimes(1);
  });

  it('com a janela ainda carregando, imprime no evento load (sem script inline)', async () => {
    const { win } = janelaFalsa('loading');

    await exportToPDF([{ a: 1 }], [{ key: 'a', header: 'A' }], 'Relatório');

    expect(win.print).not.toHaveBeenCalled();
    expect(win.addEventListener).toHaveBeenCalledWith('load', expect.any(Function), {
      once: true,
    });
    const onLoad = win.addEventListener.mock.calls[0][1] as () => void;
    onLoad();
    expect(win.print).toHaveBeenCalledTimes(1);
  });
});
