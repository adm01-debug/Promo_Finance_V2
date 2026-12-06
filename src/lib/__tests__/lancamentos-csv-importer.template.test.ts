import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseLancamentosCsv, downloadLancamentosCsvTemplate } from '../lancamentos-csv-importer';
import type { PlanoContaRow } from '@/hooks/usePlanoContas';

const HEADER = 'lancamento_ref;data;historico;conta_codigo;tipo;valor;historico_complementar';

function conta(over: Partial<PlanoContaRow> & { codigo: string }): PlanoContaRow {
  return {
    id: `id-${over.codigo}`,
    empresa_id: 'emp-1',
    nome: null,
    descricao: `Conta ${over.codigo}`,
    natureza: 'devedora',
    tipo: 'analitica',
    parent_id: null,
    centro_resultado: null,
    codigo_referencial: null,
    ativo: true,
    ...over,
  };
}

const PLANO: PlanoContaRow[] = [
  conta({ codigo: '1.1.01' }),
  conta({ codigo: '2.1.01' }),
  conta({ codigo: '3.1.01' }),
  conta({ codigo: '4', tipo: 'sintetica' }),
  conta({ codigo: '5.1.01', ativo: false }),
];

/**
 * `File` do jsdom não implementa `arrayBuffer()` em toda versão; o importer só
 * usa `arrayBuffer()` e o `TextDecoder`, então um duplo mínimo basta e evita
 * depender do polyfill do ambiente.
 */
function arquivo(texto: string, encoding: 'utf-8' | 'iso-8859-1' = 'utf-8'): File {
  let bytes: Uint8Array;
  if (encoding === 'utf-8') {
    bytes = new TextEncoder().encode(texto);
  } else {
    // Latin-1: um byte por code point (o texto do teste fica no intervalo 0-255).
    bytes = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i) & 0xff;
  }
  return {
    name: 'lancamentos.csv',
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as File;
}

function linhasOk(valor = '100,00') {
  return [
    `A;2026-01-15;Compra de material;2.1.01;D;${valor};`,
    `A;2026-01-15;Compra de material;1.1.01;C;${valor};`,
  ];
}

describe('parseLancamentosCsv — plano de contas', () => {
  it('recusa conta inexistente, conta sintética e código vazio; avisa sobre conta inativa', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;9.9.99;D;10;',
          'A;2026-01-15;Compra;4;C;10;',
          'A;2026-01-15;Compra;;D;10;',
          'B;2026-01-15;Compra;5.1.01;D;10;',
          'B;2026-01-15;Compra;1.1.01;C;10;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.errors.some((e) => /não existe no plano/.test(e.message))).toBe(true);
    expect(r.errors.some((e) => /é sintética/.test(e.message))).toBe(true);
    expect(r.errors.some((e) => /Código da conta vazio/.test(e.message))).toBe(true);
    expect(r.warnings.some((w) => /está inativa/.test(w.message))).toBe(true);
    // A conta inativa é só aviso: o lançamento B continua válido e balanceado.
    const b = r.lancamentos.find((l) => l.ref === 'B')!;
    expect(b.balanceado).toBe(true);
    expect(b.partidas).toHaveLength(2);
  });

  it('ignora conta do plano sem código e casa o código com espaços em volta', async () => {
    const plano = [...PLANO, conta({ codigo: '' }), conta({ codigo: ' 6.1.01 ' })];
    const r = await parseLancamentosCsv(
      arquivo(
        [HEADER, 'A;2026-01-15;Compra;6.1.01;D;10;', 'A;2026-01-15;Compra;1.1.01;C;10;'].join('\n')
      ),
      plano
    );
    expect(r.errors).toHaveLength(0);
    expect(r.lancamentos[0].partidas[0].conta_id).toBe('id- 6.1.01 ');
  });
});

describe('parseLancamentosCsv — agrupamento e balanceamento', () => {
  it('agrupa por ref, soma débito e crédito e marca balanceado', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Rateio;2.1.01;D;60,00;',
          'A;2026-01-15;Rateio;3.1.01;D;40,00;',
          'A;2026-01-15;Rateio;1.1.01;C;100,00;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.errors).toHaveLength(0);
    const a = r.lancamentos[0];
    expect(a.partidas).toHaveLength(3);
    expect(a.total_debito).toBe(100);
    expect(a.total_credito).toBe(100);
    expect(a.balanceado).toBe(true);
    expect(a.partidas.map((p) => p.linha)).toEqual([2, 3, 4]);
  });

  it('acusa lançamento com menos de 2 partidas', async () => {
    const r = await parseLancamentosCsv(
      arquivo([HEADER, 'A;2026-01-15;Compra;2.1.01;D;10;'].join('\n')),
      PLANO
    );
    expect(r.errors.some((e) => /menos de 2 partidas/.test(e.message))).toBe(true);
    expect(r.lancamentos[0].balanceado).toBe(false);
  });

  it('acusa lançamento que não balanceia, com os dois totais na mensagem', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;100,00;',
          'A;2026-01-15;Compra;1.1.01;C;90,00;',
        ].join('\n')
      ),
      PLANO
    );
    const erro = r.errors.find((e) => /não balanceia/.test(e.message))!;
    expect(erro.ref).toBe('A');
    expect(erro.message).toContain('D=100.00');
    expect(erro.message).toContain('C=90.00');
    expect(r.lancamentos[0].balanceado).toBe(false);
  });

  it('tolera diferença de arredondamento abaixo de um centavo', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;100,001;',
          'A;2026-01-15;Compra;1.1.01;C;100,00;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.lancamentos[0].balanceado).toBe(true);
    expect(r.errors.filter((e) => /não balanceia/.test(e.message))).toHaveLength(0);
  });

  it('não acusa desbalanceamento quando o grupo já tem linha inválida', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [HEADER, 'A;2026-01-15;Compra;2.1.01;D;100,00;', 'A;data-ruim;Compra;1.1.01;C;90,00;'].join(
          '\n'
        )
      ),
      PLANO
    );
    expect(
      r.errors.filter((e) => /não balanceia|menos de 2 partidas/.test(e.message))
    ).toHaveLength(0);
  });

  it('avisa sobre datas e históricos divergentes e usa os primeiros válidos', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Primeiro histórico;2.1.01;D;10;',
          'A;2026-01-16;Segundo histórico;1.1.01;C;10;',
        ].join('\n')
      ),
      PLANO
    );
    const a = r.lancamentos[0];
    expect(a.data).toBe('2026-01-15');
    expect(a.historico).toBe('Primeiro histórico');
    expect(a.warnings).toEqual(['datas divergentes', 'históricos divergentes']);
    expect(r.warnings.some((w) => /Datas divergentes/.test(w.message))).toBe(true);
    expect(r.warnings.some((w) => /Históricos divergentes/.test(w.message))).toBe(true);
  });

  it('devolve data e histórico vazios quando nenhuma linha do grupo é válida', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [HEADER, 'A;data-ruim;Compra;2.1.01;D;10;', 'A;outra-ruim;Compra;1.1.01;C;10;'].join('\n')
      ),
      PLANO
    );
    expect(r.lancamentos[0].data).toBe('');
    expect(r.lancamentos[0].historico).toBe('');
    expect(r.lancamentos[0].warnings).toEqual([]);
  });

  it('conta totalLines e totalPartidas sobre as linhas de dados', async () => {
    const r = await parseLancamentosCsv(
      arquivo([HEADER, ...linhasOk(), ...linhasOk(), ''].join('\n')),
      PLANO
    );
    expect(r.totalLines).toBe(4);
    expect(r.totalPartidas).toBe(4);
  });
});

describe('downloadLancamentosCsvTemplate', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gera o CSV modelo com cabeçalho, BOM e dois lançamentos balanceados', () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:modelo');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const click = vi.fn();
    const anchor = { href: '', download: '', click } as unknown as HTMLAnchorElement;
    const createElement = vi.spyOn(document, 'createElement').mockReturnValue(anchor);

    downloadLancamentosCsvTemplate();

    expect(createElement).toHaveBeenCalledWith('a');
    expect(anchor.download).toBe('template-lancamentos-contabeis.csv');
    expect(anchor.href).toBe('blob:modelo');
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:modelo');

    const blob = createObjectURL.mock.calls[0][0] as unknown as Blob;
    expect(blob.type).toContain('text/csv');
  });

  it('o modelo gerado é aceito de volta pelo próprio parser, com os dois lançamentos balanceados', async () => {
    // O Blob do jsdom não expõe text()/arrayBuffer(); capturamos as partes.
    let partes: string[] = [];
    const BlobReal = globalThis.Blob;
    vi.stubGlobal(
      'Blob',
      class FakeBlob {
        type: string;
        constructor(p: string[], opts?: BlobPropertyBag) {
          partes = p;
          this.type = opts?.type ?? '';
        }
      }
    );
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: () => 'blob:modelo',
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(document, 'createElement').mockReturnValue({
      href: '',
      download: '',
      click: vi.fn(),
    } as unknown as HTMLAnchorElement);

    downloadLancamentosCsvTemplate();

    expect(partes[0]).toBe('\uFEFF');
    const texto = partes.join('');
    expect(globalThis.Blob).not.toBe(BlobReal);

    const r = await parseLancamentosCsv(arquivo(texto.replace(/^\uFEFF/, '')), PLANO);
    expect(r.errors).toEqual([]);
    expect(r.lancamentos).toHaveLength(2);
    expect(r.lancamentos.every((l) => l.balanceado)).toBe(true);
    expect(r.lancamentos.map((l) => l.ref)).toEqual(['1', '2']);
    expect(r.lancamentos[0].total_debito).toBe(1500);
    expect(r.lancamentos[1].total_debito).toBe(800);
  });
});
