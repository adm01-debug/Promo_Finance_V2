import { describe, it, expect } from 'vitest';
import type { NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';
import {
  arquivoLink,
  formDaNota,
  impostosNota,
  normalizarItens,
  resumoNota,
  statusLabel,
  validarForm,
} from '../nfOcr.utils';

const base: NotaFiscalOCR = {
  id: '1',
  empresa_id: 'e1',
  chave_acesso: null,
  numero: null,
  serie: null,
  cnpj_emitente: null,
  nome_emitente: null,
  emitente_cnpj: null,
  emitente_nome: null,
  cnpj_destinatario: null,
  nome_destinatario: null,
  valor_total: null,
  valor_icms: null,
  valor_pis: null,
  valor_cofins: null,
  valor_ipi: null,
  data_emissao: null,
  itens: null,
  status: 'processada',
  arquivo_nome: null,
  arquivo_url: null,
  dados_extraidos: {},
  erro_mensagem: null,
  created_at: '2026-06-01T00:00:00Z',
  updated_at: '2026-06-01T00:00:00Z',
};

describe('resumoNota', () => {
  it('usa as colunas e cai para o JSON extraído pela IA', () => {
    const r = resumoNota({
      ...base,
      emitente_nome: 'Legado Ltda',
      dados_extraidos: { numero_nf: '77', valor_total: 10, data_emissao: '2026-05-02T10:00:00Z' },
    });
    expect(r).toMatchObject({
      numero: '77',
      emitenteNome: 'Legado Ltda',
      valorTotal: 10,
      dataEmissao: '2026-05-02',
    });
  });

  it('ignora data fora do formato ISO', () => {
    expect(
      resumoNota({ ...base, dados_extraidos: { data_emissao: '15/06/2026' } }).dataEmissao
    ).toBe(null);
  });
});

describe('statusLabel', () => {
  it('traduz status e aceita o legado "sucesso"', () => {
    expect(statusLabel('erro')).toBe('Erro');
    expect(statusLabel('sucesso')).toBe('Processada');
    expect(statusLabel(null)).toBe('—');
  });
});

describe('normalizarItens / impostosNota / arquivoLink', () => {
  it('normaliza itens heterogêneos e tolera jsonb inválido', () => {
    expect(normalizarItens(null)).toEqual([]);
    expect(normalizarItens({ a: 1 })).toEqual([]);
    expect(normalizarItens([{ descricao: 'Chapa', quantidade: 2, valor_total: 30 }, {}])).toEqual([
      { descricao: 'Chapa', quantidade: 2, valorUnitario: null, valorTotal: 30 },
      { descricao: 'Item 2', quantidade: null, valorUnitario: null, valorTotal: null },
    ]);
  });

  it('une colunas de imposto com o JSON extraído sem duplicar', () => {
    const r = impostosNota({
      ...base,
      valor_icms: 5,
      dados_extraidos: { impostos: { icms: 9, iss: 3 } },
    });
    expect(r).toEqual([
      { nome: 'ICMS', valor: 5 },
      { nome: 'ISS', valor: 3 },
    ]);
  });

  it('só expõe link http(s)', () => {
    expect(arquivoLink({ ...base, arquivo_url: 'https://x.com/a.pdf' })).toBe(
      'https://x.com/a.pdf'
    );
    expect(arquivoLink({ ...base, arquivo_url: 'inline:nf.pdf' })).toBeNull();
    expect(arquivoLink({ ...base, arquivo_url: '' })).toBeNull();
  });
});

describe('validarForm', () => {
  const ok = () => formDaNota({ ...base, numero: '10', valor_total: 1234.5 });

  it('normaliza vazio para null, vírgula decimal e dígitos', () => {
    const r = validarForm({
      ...ok(),
      cnpj_emitente: '12.345.678/0001-90',
      valor_icms: '1.234,56',
      valor_pis: '',
    });
    expect(r).toEqual({
      ok: true,
      dados: expect.objectContaining({
        numero: '10',
        serie: null,
        cnpj_emitente: '12345678000190',
        valor_total: 1234.5,
        valor_icms: 1234.56,
        valor_pis: null,
      }),
    });
  });

  it('rejeita CNPJ, chave, data e valor inválidos', () => {
    const r = validarForm({
      ...ok(),
      cnpj_emitente: '123',
      chave_acesso: '1'.repeat(10),
      data_emissao: '15/06/2026',
      valor_total: 'abc',
    });
    expect(r.ok).toBe(false);
    if ('erros' in r) {
      expect(Object.keys(r.erros).sort()).toEqual(
        ['chave_acesso', 'cnpj_emitente', 'data_emissao', 'valor_total'].sort()
      );
    }
  });

  it('rejeita valor negativo', () => {
    expect(validarForm({ ...ok(), valor_ipi: '-1' }).ok).toBe(false);
  });
});
