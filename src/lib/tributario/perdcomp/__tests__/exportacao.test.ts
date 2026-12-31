import { describe, expect, it } from 'vitest';
import {
  competenciaPerDcomp,
  gerarArquivoPerDcomp,
  gerarLinhasPerDcomp,
  nomeArquivoPerDcomp,
  valorPerDcomp,
  type PerDcompParaExportar,
} from '../exportacao';

const EMPRESA = { cnpj: '12.345.678/0001-95', razao_social: 'Promo Brindes' };

function pedido(over: Partial<PerDcompParaExportar> = {}): PerDcompParaExportar {
  return {
    id: 'p1',
    tipo: 'per',
    tributo_origem: 'irpj',
    competencia_origem: '01/2026',
    valor_original: 1234.56,
    tipo_credito_origem: 'saldo_negativo',
    ...over,
  };
}

describe('exportacao PER/DCOMP', () => {
  it('valor sai com 13 inteiros e 2 decimais, sem separador', () => {
    expect(valorPerDcomp(1234.56)).toBe('000000000123456');
    expect(valorPerDcomp(0.1 + 0.2)).toBe('000000000000030');
    expect(valorPerDcomp(null)).toBe('000000000000000');
  });

  it('competencia aceita MM/AAAA, AAAA-MM e AAAAMM', () => {
    expect(competenciaPerDcomp('01/2026')).toBe('202601');
    expect(competenciaPerDcomp('2026-07')).toBe('202607');
    expect(competenciaPerDcomp('202612')).toBe('202612');
  });

  it('escreve o registro do declarante com o CNPJ so em digitos', () => {
    const linhas = gerarLinhasPerDcomp(EMPRESA, []);
    expect(linhas).toEqual(['0000|12345678000195|PERDCOMP']);
  });

  it('PER nao leva destino; DCOMP leva tributo, competencia e valor compensado', () => {
    const per = gerarLinhasPerDcomp(EMPRESA, [pedido()]);
    expect(per).toHaveLength(2);
    expect(per[1]).toBe('1000|1|0001|202601|000000000123456|01');

    const dcomp = gerarLinhasPerDcomp(EMPRESA, [
      pedido({
        tipo: 'dcomp',
        tributo_destino: 'cofins',
        competencia_destino: '02/2026',
        valor_compensado: 1000,
      }),
    ]);
    expect(dcomp[1]).toBe('1000|2|0001|202601|000000000123456|01|0004|202602|000000000100000');
  });

  it('recusa tributo sem codigo em vez de gravar campo vazio', () => {
    expect(() => gerarLinhasPerDcomp(EMPRESA, [pedido({ tributo_origem: 'iss' })])).toThrow(
      /tributo de origem "iss" sem codigo/,
    );
  });

  it('recusa DCOMP sem destino', () => {
    expect(() => gerarLinhasPerDcomp(EMPRESA, [pedido({ tipo: 'dcomp' })])).toThrow(
      /DCOMP exige tributo e competencia de destino/,
    );
  });

  it('arquivo usa CRLF e termina com quebra de linha', () => {
    const texto = gerarArquivoPerDcomp(EMPRESA, [pedido()]);
    expect(texto.split('\r\n')).toHaveLength(3);
    expect(texto.endsWith('\r\n')).toBe(true);
  });

  it('nome do arquivo traz CNPJ e data', () => {
    expect(nomeArquivoPerDcomp(EMPRESA, new Date(2026, 11, 30))).toBe(
      'PERDCOMP_12345678000195_20261230.txt',
    );
  });
});
