import { describe, it, expect } from 'vitest';
import {
  calcularTaxas,
  csvTemLinhas,
  dataParaArquivo,
  escaparLike,
  formatarPercentual,
  faixaDaPagina,
  limitesDoPeriodo,
  nomeArquivoAuditoria,
  parseEstatisticas,
  periodoValido,
  prepararCsvParaDownload,
  slugEmpresa,
  totalDePaginas,
} from '../estatisticas';

const bruto = {
  empresa_id: 'e1',
  total_pagamentos: 10,
  total_pago: 700,
  total_pendente: 200,
  total_vencido: 100,
  total_cancelado: 50,
  total_reembolsado: 0,
  valor_liquido_recebido: 690.5,
  qtd_pago: 6,
  qtd_pendente: 2,
  qtd_vencido: 1,
  qtd_cancelado: 1,
  ticket_medio_pago: 116.67,
  proximo_vencimento: '2026-12-20',
  ultimo_recebimento: '2026-12-01',
  gerado_em: '2026-12-09T10:00:00Z',
};

describe('parseEstatisticas', () => {
  it('converte o jsonb da RPC', () => {
    const e = parseEstatisticas(bruto);
    expect(e).toMatchObject({
      totalPagamentos: 10,
      totalPago: 700,
      qtdPago: 6,
      proximoVencimento: '2026-12-20',
      ultimoRecebimento: '2026-12-01',
    });
  });

  it('aceita números como texto e trata ausentes como 0/null', () => {
    const e = parseEstatisticas({ total_pagamentos: '3', total_pago: null });
    expect(e?.totalPagamentos).toBe(3);
    expect(e?.totalPago).toBe(0);
    expect(e?.proximoVencimento).toBeNull();
  });

  it('rejeita o que não é objeto', () => {
    expect(parseEstatisticas(null)).toBeNull();
    expect(parseEstatisticas('x')).toBeNull();
    expect(parseEstatisticas([1])).toBeNull();
  });
});

describe('calcularTaxas', () => {
  it('calcula taxas por quantidade e por valor, sem contar canceladas', () => {
    const t = calcularTaxas(parseEstatisticas(bruto)!);
    expect(t.baseCobrancas).toBe(9);
    expect(t.taxaPagamento).toBe(66.7); // 6/9
    expect(t.taxaInadimplencia).toBe(11.1); // 1/9
    expect(t.taxaPagamentoValor).toBe(70); // 700/1000
    expect(t.tarifasRetidas).toBe(9.5);
  });

  it('empresa sem cobranças não divide por zero', () => {
    const t = calcularTaxas(parseEstatisticas({ total_pagamentos: 0 })!);
    expect(t).toEqual({
      baseCobrancas: 0,
      taxaPagamento: 0,
      taxaInadimplencia: 0,
      taxaPagamentoValor: 0,
      tarifasRetidas: 0,
    });
  });

  it('tarifa nunca é negativa', () => {
    const t = calcularTaxas(
      parseEstatisticas({ total_pago: 100, valor_liquido_recebido: 120, total_pagamentos: 1 })!
    );
    expect(t.tarifasRetidas).toBe(0);
  });
});

describe('nome do arquivo', () => {
  it('formata a data no fuso local', () => {
    expect(dataParaArquivo(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09');
  });

  it('tira acento, símbolos e limita o tamanho', () => {
    expect(slugEmpresa('Promo Brindes Ltda.')).toBe('promo-brindes-ltda');
    expect(slugEmpresa('Açaí & Cia / Matriz')).toBe('acai-cia-matriz');
    expect(slugEmpresa('x'.repeat(100)).length).toBe(40);
  });

  it('usa "empresa" quando não há nome', () => {
    expect(slugEmpresa(null)).toBe('empresa');
    expect(slugEmpresa('***')).toBe('empresa');
  });

  it('monta empresa + data', () => {
    expect(nomeArquivoAuditoria('Promo Brindes', new Date(2026, 0, 5))).toBe(
      'auditoria-asaas_promo-brindes_2026-01-05.csv'
    );
  });
});

describe('csv', () => {
  it('BOM é idempotente', () => {
    const a = prepararCsvParaDownload('a,b');
    expect(a).toBe('﻿a,b');
    expect(prepararCsvParaDownload(a)).toBe(a);
  });

  it('só cabeçalho = sem linhas', () => {
    expect(csvTemLinhas('a,b')).toBe(false);
    expect(csvTemLinhas('a,b\n')).toBe(false);
    expect(csvTemLinhas('a,b\n1,2')).toBe(true);
  });
});

describe('paginação e período', () => {
  it('faixa por página (1-based)', () => {
    expect(faixaDaPagina(1)).toEqual([0, 24]);
    expect(faixaDaPagina(3, 10)).toEqual([20, 29]);
    expect(faixaDaPagina(0)).toEqual([0, 24]);
  });

  it('total de páginas', () => {
    expect(totalDePaginas(0)).toBe(1);
    expect(totalDePaginas(25)).toBe(1);
    expect(totalDePaginas(26)).toBe(2);
  });

  it('limites do período cobrem o dia inteiro', () => {
    const { inicio, fim } = limitesDoPeriodo('2026-12-01', '2026-12-02');
    expect(new Date(inicio!).getTime()).toBe(new Date('2026-12-01T00:00:00.000').getTime());
    expect(new Date(fim!).getTime()).toBe(new Date('2026-12-02T23:59:59.999').getTime());
  });

  it('vazio ou inválido = sem limite', () => {
    expect(limitesDoPeriodo('', 'abc')).toEqual({ inicio: null, fim: null });
  });

  it('valida período invertido', () => {
    expect(periodoValido('2026-12-05', '2026-12-01')).toBe(false);
    expect(periodoValido('2026-12-01', '2026-12-01')).toBe(true);
    expect(periodoValido('', '2026-12-01')).toBe(true);
  });

  it('escapa curingas do ilike', () => {
    expect(escaparLike('50%_a\\')).toBe('50\\%\\_a\\\\');
  });
});

describe('formatarPercentual', () => {
  it('usa vírgula e não põe sinal', () => {
    expect(formatarPercentual(66.7)).toBe('66,7%');
    expect(formatarPercentual(0)).toBe('0,0%');
  });
});
