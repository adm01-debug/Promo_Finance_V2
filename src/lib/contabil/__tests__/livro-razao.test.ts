import { describe, expect, it } from 'vitest';
import {
  calcularLivroRazao,
  formatarSaldoDC,
  montarCsvLivroRazao,
  montarHtmlImpressaoLivroRazao,
  naturezaSaldo,
  nomeArquivoLivroRazao,
  periodoRazaoValido,
} from '../livro-razao';

const mov = (data: string, tipo: string, valor: number | string | null, descricao = 'Hist') => ({
  data_lancamento: data,
  descricao,
  tipo,
  valor,
});

describe('calcularLivroRazao', () => {
  it('acumula saldo a partir do saldo anterior (débito soma, crédito subtrai)', () => {
    const r = calcularLivroRazao(100, [
      mov('2026-01-05', 'debito', 50),
      mov('2026-01-10', 'credito', 200),
      mov('2026-01-12', 'debito', '30.50'),
    ]);
    expect(r.linhas.map((l) => l.saldo)).toEqual([150, -50, -19.5]);
    expect(r.totais).toMatchObject({
      saldoAnterior: 100,
      debitos: 80.5,
      creditos: 200,
      saldoFinal: -19.5,
      movimentos: 3,
      linhasInvalidas: 0,
    });
  });

  it('saldo final = saldo anterior + débitos - créditos, sem deriva de ponto flutuante', () => {
    const movs = Array.from({ length: 50 }, (_, i) =>
      mov('2026-02-01', i % 2 ? 'credito' : 'debito', 0.1 + i * 0.01)
    );
    const r = calcularLivroRazao(0, movs);
    expect(r.totais.saldoFinal).toBe(
      Math.round((r.totais.saldoAnterior + r.totais.debitos - r.totais.creditos) * 100) / 100
    );
  });

  it('período sem movimento mantém o saldo anterior', () => {
    const r = calcularLivroRazao(-42.1, []);
    expect(r.linhas).toEqual([]);
    expect(r.totais.saldoFinal).toBe(-42.1);
  });

  it('descarta valor não finito, negativo ou tipo desconhecido e conta como inválida', () => {
    const r = calcularLivroRazao(0, [
      mov('2026-01-01', 'debito', 10),
      mov('2026-01-02', 'debito', null),
      mov('2026-01-03', 'estorno', 5),
      mov('2026-01-04', 'credito', -3),
      mov('2026-01-05', 'credito', 'abc'),
    ]);
    expect(r.linhas).toHaveLength(1);
    expect(r.totais.linhasInvalidas).toBe(4);
    expect(r.totais.saldoFinal).toBe(10);
  });

  it('saldo anterior inválido vira zero', () => {
    expect(calcularLivroRazao(Number.NaN, []).totais.saldoAnterior).toBe(0);
  });
});

describe('naturezaSaldo / formatarSaldoDC', () => {
  it('classifica D, C e zerado', () => {
    expect(naturezaSaldo(10)).toBe('D');
    expect(naturezaSaldo(-10)).toBe('C');
    expect(naturezaSaldo(0.004)).toBe('');
  });
  it('formata em módulo com a natureza', () => {
    expect(formatarSaldoDC(1234.5)).toBe('1.234,50 D');
    expect(formatarSaldoDC(-1234.5)).toBe('1.234,50 C');
    expect(formatarSaldoDC(0)).toBe('0,00');
  });
});

describe('montarCsvLivroRazao', () => {
  it('gera cabeçalho, saldo anterior, linhas e totais com vírgula decimal e aspas escapadas', () => {
    const calc = calcularLivroRazao(100, [
      mov('2026-01-05', 'debito', 50, 'Pgto "NF" 1'),
      mov('2026-01-10', 'credito', 200),
    ]);
    const csv = montarCsvLivroRazao(
      {
        empresa: 'Promo',
        cnpj: '00.000.000/0001-00',
        conta: '1.01.02 - Bancos',
        dataInicio: '2026-01-01',
        dataFim: '2026-01-31',
      },
      calc
    );
    const linhas = csv.split('\n');
    expect(linhas[0]).toBe('"LIVRO RAZÃO"');
    expect(linhas[4]).toBe('"Período: 01/01/2026 a 31/01/2026"');
    expect(linhas[7]).toBe('"";"Saldo anterior";"";"";"100,00";"D"');
    expect(linhas[8]).toBe('"05/01/2026";"Pgto ""NF"" 1";"50,00";"0,00";"150,00";"D"');
    expect(linhas[9]).toBe('"10/01/2026";"Hist";"0,00";"200,00";"50,00";"C"');
    expect(linhas[linhas.length - 1]).toBe('"";"TOTAIS DO PERÍODO";"50,00";"200,00";"50,00";"C"');
  });
});

describe('nomeArquivoLivroRazao / periodoRazaoValido', () => {
  it('sanitiza o código da conta', () => {
    expect(nomeArquivoLivroRazao('1.01.02', '2026-01-01', '2026-12-31')).toBe(
      'livro-razao_1-01-02_2026-01-01_a_2026-12-31.csv'
    );
  });
  it('valida período', () => {
    expect(periodoRazaoValido('2026-01-01', '2026-01-31')).toBe(true);
    expect(periodoRazaoValido('2026-02-01', '2026-01-31')).toBe(false);
    expect(periodoRazaoValido('', '2026-01-31')).toBe(false);
  });
});

describe('montarHtmlImpressaoLivroRazao', () => {
  it('escapa HTML do histórico e inclui saldo anterior e totais', () => {
    const calc = calcularLivroRazao(10, [
      mov('2026-03-01', 'debito', 5, '<script>x</script> & cia'),
    ]);
    const html = montarHtmlImpressaoLivroRazao(
      {
        empresa: 'A & B',
        cnpj: '',
        conta: '1.01 - Caixa',
        dataInicio: '2026-03-01',
        dataFim: '2026-03-31',
      },
      calc
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt; &amp; cia');
    expect(html).toContain('A &amp; B');
    expect(html).toContain('Saldo anterior');
    expect(html).toContain('15,00 D');
  });
});
