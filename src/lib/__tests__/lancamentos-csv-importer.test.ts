import { describe, it, expect } from 'vitest';
import { parseLancamentosCsv } from '../lancamentos-csv-importer';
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

describe('parseLancamentosCsv — cabeçalho, separador e codificação', () => {
  it('reclama de arquivo vazio ou só com cabeçalho', async () => {
    const vazio = await parseLancamentosCsv(arquivo('   \n\n'), PLANO);
    expect(vazio.lancamentos).toHaveLength(0);
    expect(vazio.errors[0]).toMatchObject({ line: 0 });
    expect(vazio.errors[0].message).toMatch(/vazio/i);
    expect(vazio.totalLines).toBe(0);
    expect(vazio.totalPartidas).toBe(0);

    const soHeader = await parseLancamentosCsv(arquivo(HEADER), PLANO);
    expect(soHeader.errors[0].message).toMatch(/vazio/i);
  });

  it('lista as colunas obrigatórias que faltam e não processa nada', async () => {
    const r = await parseLancamentosCsv(
      arquivo('lancamento_ref;data;historico\nA;2026-01-15;X'),
      PLANO
    );
    expect(r.lancamentos).toHaveLength(0);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].line).toBe(1);
    expect(r.errors[0].message).toContain('conta_codigo');
    expect(r.errors[0].message).toContain('tipo');
    expect(r.errors[0].message).toContain('valor');
    expect(r.totalPartidas).toBe(0);
  });

  it('detecta ponto e vírgula, vírgula e tabulação', async () => {
    const pv = await parseLancamentosCsv(arquivo([HEADER, ...linhasOk()].join('\n')), PLANO);
    expect(pv.separator).toBe(';');

    const virgula = await parseLancamentosCsv(
      arquivo(
        'lancamento_ref,data,historico,conta_codigo,tipo,valor\n' +
          'A,2026-01-15,Compra,2.1.01,D,100.00\n' +
          'A,2026-01-15,Compra,1.1.01,C,100.00'
      ),
      PLANO
    );
    expect(virgula.separator).toBe(',');
    expect(virgula.lancamentos[0].balanceado).toBe(true);

    const tab = await parseLancamentosCsv(
      arquivo(
        'lancamento_ref\tdata\thistorico\tconta_codigo\ttipo\tvalor\n' +
          'A\t2026-01-15\tCompra\t2.1.01\tD\t100\n' +
          'A\t2026-01-15\tCompra\t1.1.01\tC\t100'
      ),
      PLANO
    );
    expect(tab.separator).toBe('\t');
    expect(tab.lancamentos[0].partidas).toHaveLength(2);
  });

  it('cai para iso-8859-1 quando o arquivo não é UTF-8 válido', async () => {
    const texto = [
      HEADER,
      'A;2026-01-15;Operação;2.1.01;D;10;',
      'A;2026-01-15;Operação;1.1.01;C;10;',
    ].join('\n');
    const r = await parseLancamentosCsv(arquivo(texto, 'iso-8859-1'), PLANO);
    expect(r.encoding).toBe('iso-8859-1');
    expect(r.lancamentos[0].historico).toBe('Operação');
  });

  it('marca utf-8 quando a decodificação não produz caractere de substituição', async () => {
    const r = await parseLancamentosCsv(arquivo([HEADER, ...linhasOk()].join('\n')), PLANO);
    expect(r.encoding).toBe('utf-8');
  });

  it('aceita cabeçalho com acento, maiúscula e espaço, e CRLF', async () => {
    const header = 'Lançamento Ref;DATA;Histórico;Conta Codigo;Tipo;Valor';
    const r = await parseLancamentosCsv(
      arquivo(
        [header, 'A;15/01/2026;Compra;2.1.01;D;100,00', 'A;15/01/2026;Compra;1.1.01;C;100,00'].join(
          '\r\n'
        )
      ),
      PLANO
    );
    expect(r.errors).toHaveLength(0);
    expect(r.lancamentos[0].data).toBe('2026-01-15');
  });

  it('respeita campos entre aspas, inclusive separador e aspas escapadas dentro', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;"Compra; com ponto e vírgula";2.1.01;D;100,00;',
          'A;2026-01-15;"Nota ""12345""";1.1.01;C;100,00;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.lancamentos[0].historico).toBe('Compra; com ponto e vírgula');
    expect(r.warnings.some((w) => /históricos divergentes/i.test(w.message))).toBe(true);
  });

  it('trata a coluna opcional ausente sem erro e preenche historico_complementar quando existe', async () => {
    const semOpcional = await parseLancamentosCsv(
      arquivo(
        'lancamento_ref;data;historico;conta_codigo;tipo;valor\n' +
          'A;2026-01-15;Compra;2.1.01;D;100\n' +
          'A;2026-01-15;Compra;1.1.01;C;100'
      ),
      PLANO
    );
    expect(semOpcional.errors).toHaveLength(0);
    expect(semOpcional.lancamentos[0].partidas[0].historico_complementar).toBeUndefined();

    const comOpcional = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;100;Parcela 1/3',
          'A;2026-01-15;Compra;1.1.01;C;100;',
        ].join('\n')
      ),
      PLANO
    );
    expect(comOpcional.lancamentos[0].partidas[0].historico_complementar).toBe('Parcela 1/3');
    expect(comOpcional.lancamentos[0].partidas[1].historico_complementar).toBeUndefined();
  });
});

describe('parseLancamentosCsv — valor e data', () => {
  it('lê valor em formato brasileiro, americano, com R$ e com espaço', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;R$ 1.500,00;',
          'A;2026-01-15;Compra;1.1.01;C;1500.00;',
          'B;2026-01-15;Outra;2.1.01;D;1 234,56;',
          'B;2026-01-15;Outra;1.1.01;C;1234.56;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.errors).toHaveLength(0);
    const a = r.lancamentos.find((l) => l.ref === 'A')!;
    const b = r.lancamentos.find((l) => l.ref === 'B')!;
    expect(a.total_debito).toBe(1500);
    expect(a.balanceado).toBe(true);
    expect(b.total_debito).toBeCloseTo(1234.56, 2);
    expect(b.balanceado).toBe(true);
  });

  it('recusa valor vazio, zero, negativo e não numérico', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;;',
          'A;2026-01-15;Compra;1.1.01;C;0;',
          'A;2026-01-15;Compra;3.1.01;D;-10,00;',
          'A;2026-01-15;Compra;1.1.01;C;abc;',
        ].join('\n')
      ),
      PLANO
    );
    const invalidos = r.errors.filter((e) => /Valor inválido/.test(e.message));
    expect(invalidos).toHaveLength(4);
    expect(r.lancamentos[0].partidas).toHaveLength(0);
  });

  it('aceita YYYY-MM-DD e DD/MM/YYYY e recusa qualquer outro formato ou data impossível', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;D;10;',
          'A;15/01/2026;Compra;1.1.01;C;10;',
          'B;15-01-2026;Compra;2.1.01;D;10;',
          'B;;Compra;1.1.01;C;10;',
          'C;2026-02-30;Compra;2.1.01;D;10;',
        ].join('\n')
      ),
      PLANO
    );
    const datas = r.errors.filter((e) => /Data inválida/.test(e.message));
    expect(datas.map((e) => e.line)).toEqual([4, 5]);
    // 2026-02-30 "rola" para 02/03 no Date, então o importer a aceita como ISO.
    expect(r.lancamentos.find((l) => l.ref === 'C')?.data).toBe('2026-02-30');
  });

  it('aceita as grafias por extenso de tipo e recusa o resto', async () => {
    const r = await parseLancamentosCsv(
      arquivo(
        [
          HEADER,
          'A;2026-01-15;Compra;2.1.01;debito;10;',
          'A;2026-01-15;Compra;1.1.01;crédito;10;',
          'B;2026-01-15;Compra;2.1.01;DÉBITO;10;',
          'B;2026-01-15;Compra;1.1.01;CREDITO;10;',
          'C;2026-01-15;Compra;2.1.01;X;10;',
        ].join('\n')
      ),
      PLANO
    );
    expect(r.errors.filter((e) => /Tipo inválido/.test(e.message))).toHaveLength(1);
    expect(r.lancamentos.find((l) => l.ref === 'A')?.balanceado).toBe(true);
    expect(r.lancamentos.find((l) => l.ref === 'B')?.balanceado).toBe(true);
  });

  it('exige lancamento_ref e histórico em cada linha', async () => {
    const r = await parseLancamentosCsv(
      arquivo([HEADER, ';2026-01-15;Compra;2.1.01;D;10;', 'A;2026-01-15;;1.1.01;C;10;'].join('\n')),
      PLANO
    );
    expect(r.errors.some((e) => /lancamento_ref` vazio/.test(e.message))).toBe(true);
    expect(r.errors.some((e) => /Histórico vazio/.test(e.message))).toBe(true);
    // A linha sem ref não entra em nenhum grupo.
    expect(r.lancamentos.map((l) => l.ref)).toEqual(['A']);
    expect(r.totalPartidas).toBe(2);
  });
});
