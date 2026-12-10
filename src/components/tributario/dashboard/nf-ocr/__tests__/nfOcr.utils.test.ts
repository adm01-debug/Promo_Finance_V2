/**
 * Testes — nfOcr.utils depois da migration A7
 *
 * `20261209160000_a7_colunas_inexistentes` (PR #843) dropou as 16 colunas do
 * esquema antigo da NF dizendo que nenhum codigo as lia. Liam: esta tela e o
 * formulario de correcao. Estes testes fixam o contrato novo — tudo vem de
 * `dados_extraidos` — e guardam o que o drop quebrou, para que uma proxima
 * limpeza de colunas nao passe em silencio.
 */
import { describe, it, expect } from 'vitest';
import type { NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';
import {
  arquivoLink,
  atualizacaoDaNota,
  formDaNota,
  impostosNota,
  itensDaNota,
  mensagemDeErro,
  normalizarItens,
  resumoNota,
  statusLabel,
  validarForm,
} from '../nfOcr.utils';

const base: NotaFiscalOCR = {
  id: '1',
  empresa_id: 'e1',
  status: 'processada',
  arquivo_nome: null,
  arquivo_tipo: null,
  arquivo_url: null,
  conta_pagar_id: null,
  criado_por: null,
  dados_extraidos: {},
  erro_mensagem: null,
  mensagem_erro: null,
  created_at: '2026-06-01T00:00:00Z',
  updated_at: '2026-06-01T00:00:00Z',
};

const comDx = (dx: Record<string, unknown>): NotaFiscalOCR =>
  ({ ...base, dados_extraidos: dx }) as NotaFiscalOCR;

describe('resumoNota', () => {
  it('lê todos os campos das chaves canônicas da Edge Function', () => {
    const r = resumoNota(
      comDx({
        numero_nf: '77',
        serie: '3',
        chave_acesso: '9'.repeat(44),
        razao_social_emissor: 'Fornece Ltda',
        cnpj_emissor: '12345678000190',
        razao_social_tomador: 'Promo',
        cnpj_tomador: '98765432000110',
        valor_total: 1250.5,
        data_emissao: '2026-05-02T10:00:00Z',
      })
    );
    expect(r).toEqual({
      numero: '77',
      serie: '3',
      chaveAcesso: '9'.repeat(44),
      emitenteNome: 'Fornece Ltda',
      emitenteCnpj: '12345678000190',
      destinatarioNome: 'Promo',
      destinatarioCnpj: '98765432000110',
      valorTotal: 1250.5,
      dataEmissao: '2026-05-02',
    });
  });

  it('aceita as variantes antigas das colunas dropadas, para não perder o gravado', () => {
    const r = resumoNota(
      comDx({
        numero: '10',
        emitente_nome: 'Legado Ltda',
        emitente_cnpj: '11222333000144',
        nome_destinatario: 'Dest Legado',
        cnpj_destinatario: '55666777000188',
      })
    );
    expect(r).toMatchObject({
      numero: '10',
      emitenteNome: 'Legado Ltda',
      emitenteCnpj: '11222333000144',
      destinatarioNome: 'Dest Legado',
      destinatarioCnpj: '55666777000188',
    });
  });

  it('a chave canônica vence a variante antiga', () => {
    const r = resumoNota(comDx({ numero_nf: 'novo', numero: 'antigo' }));
    expect(r.numero).toBe('novo');
  });

  it('tolera número vindo como number e valor vindo como string', () => {
    const r = resumoNota(comDx({ numero_nf: 1234, valor_total: '1250.50' }));
    expect(r.numero).toBe('1234');
    expect(r.valorTotal).toBe(1250.5);
  });

  it('ignora data fora do formato ISO', () => {
    expect(resumoNota(comDx({ data_emissao: '15/06/2026' })).dataEmissao).toBe(null);
  });

  it('nota sem dados extraídos não explode', () => {
    expect(resumoNota(base).numero).toBe(null);
  });
});

describe('mensagemDeErro', () => {
  it('prefere mensagem_erro e cai para erro_mensagem (as duas colunas coexistem)', () => {
    expect(mensagemDeErro({ ...base, mensagem_erro: 'novo', erro_mensagem: 'velho' })).toBe('novo');
    expect(mensagemDeErro({ ...base, mensagem_erro: null, erro_mensagem: 'velho' })).toBe('velho');
    expect(mensagemDeErro({ ...base, mensagem_erro: '   ' })).toBe(null);
    expect(mensagemDeErro(base)).toBe(null);
  });
});

describe('statusLabel', () => {
  it('traduz status e aceita o legado "sucesso"', () => {
    expect(statusLabel('erro')).toBe('Erro');
    expect(statusLabel('sucesso')).toBe('Processada');
    expect(statusLabel(null)).toBe('—');
  });
});

describe('itens, impostos e arquivo', () => {
  it('normaliza itens heterogêneos e tolera jsonb inválido', () => {
    expect(normalizarItens(null)).toEqual([]);
    expect(normalizarItens({ a: 1 })).toEqual([]);
    expect(normalizarItens([{ descricao: 'Chapa', quantidade: 2, valor_total: 30 }, {}])).toEqual([
      { descricao: 'Chapa', quantidade: 2, valorUnitario: null, valorTotal: 30 },
      { descricao: 'Item 2', quantidade: null, valorUnitario: null, valorTotal: null },
    ]);
  });

  it('itensDaNota lê do jsonb, não da coluna dropada', () => {
    expect(itensDaNota(comDx({ itens: [{ descricao: 'Caneta' }] }))[0].descricao).toBe('Caneta');
    expect(itensDaNota(base)).toEqual([]);
  });

  it('põe os quatro principais na ordem fixa e os extras depois, sem duplicar grafia', () => {
    const r = impostosNota(comDx({ impostos: { iss: 3, ipi: 1, ICMS: 9, pis: 2 } }));
    expect(r).toEqual([
      { nome: 'ICMS', valor: 9 },
      { nome: 'PIS', valor: 2 },
      { nome: 'IPI', valor: 1 },
      { nome: 'ISS', valor: 3 },
    ]);
  });

  it('ignora imposto não numérico', () => {
    expect(impostosNota(comDx({ impostos: { icms: 'n/d', pis: 2 } }))).toEqual([
      { nome: 'PIS', valor: 2 },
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

describe('formDaNota', () => {
  it('preenche o formulário a partir do jsonb, impostos incluídos', () => {
    const f = formDaNota(
      comDx({
        numero_nf: '5',
        serie: '1',
        valor_total: 100,
        impostos: { icms: 18.5, ipi: 0 },
      })
    );
    expect(f).toMatchObject({
      numero: '5',
      serie: '1',
      valor_total: '100',
      valor_icms: '18,5',
      valor_ipi: '0',
      valor_pis: '',
      chave_acesso: '',
    });
  });
});

describe('validarForm', () => {
  const ok = () => formDaNota(comDx({ numero_nf: '10', valor_total: 1234.5 }));

  it('normaliza vazio para null, vírgula decimal e dígitos', () => {
    const r = validarForm({ ...ok(), cnpj_emitente: '12.345.678/0001-90', valor_icms: '1.234,56' });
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

describe('atualizacaoDaNota', () => {
  const valores = (over: Record<string, unknown> = {}) => {
    const r = validarForm({ ...formDaNota(base), ...over } as never);
    if (!r.ok) throw new Error(`formulário inválido no teste: ${JSON.stringify(r.erros)}`);
    return r.dados;
  };

  it('grava tudo em dados_extraidos e nada em coluna por campo', () => {
    const p = atualizacaoDaNota(base, valores({ numero: '9', valor_total: '10,5' }));
    expect(Object.keys(p)).toEqual(['dados_extraidos']);
    expect(p.dados_extraidos).toMatchObject({ numero_nf: '9', valor_total: 10.5 });
  });

  it('preserva o que o formulário não edita', () => {
    const nf = comDx({ descricao: 'servico', cfop: '5102', itens: [{ descricao: 'x' }] });
    const p = atualizacaoDaNota(nf, valores({ numero: '9' }));
    expect(p.dados_extraidos).toMatchObject({
      descricao: 'servico',
      cfop: '5102',
      itens: [{ descricao: 'x' }],
      numero_nf: '9',
    });
  });

  it('apaga a chave quando o campo é esvaziado', () => {
    const nf = comDx({ numero_nf: '9', serie: '2' });
    const p = atualizacaoDaNota(nf, valores({ numero: '', serie: '' }));
    expect(p.dados_extraidos).not.toHaveProperty('numero_nf');
    expect(p.dados_extraidos).not.toHaveProperty('serie');
  });

  it('remove a variante antiga, senão ela voltaria a vencer a correção', () => {
    const nf = comDx({ numero: 'antigo', emitente_nome: 'Antiga Ltda' });
    const p = atualizacaoDaNota(nf, valores({ numero: 'novo', nome_emitente: '' }));
    expect(p.dados_extraidos).not.toHaveProperty('numero');
    expect(p.dados_extraidos).not.toHaveProperty('emitente_nome');
    expect(p.dados_extraidos).toMatchObject({ numero_nf: 'novo' });
    // e a leitura do payload gravado confirma o resultado
    expect(resumoNota(comDx(p.dados_extraidos as Record<string, unknown>))).toMatchObject({
      numero: 'novo',
      emitenteNome: null,
    });
  });

  it('impostos: grava minúsculo, apaga a grafia antiga e preserva os extras', () => {
    const nf = comDx({ impostos: { ICMS: 9, iss: 3 } });
    const p = atualizacaoDaNota(nf, valores({ valor_icms: '5', valor_pis: '1' }));
    expect(p.dados_extraidos.impostos).toEqual({ iss: 3, icms: 5, pis: 1 });
  });

  it('zerar os quatro impostos não ressuscita o valor antigo', () => {
    const nf = comDx({ impostos: { ICMS: 9, IPI: 2 } });
    const p = atualizacaoDaNota(nf, valores());
    expect(p.dados_extraidos).not.toHaveProperty('impostos');
  });

  it('imposto zero é valor, não ausência', () => {
    const p = atualizacaoDaNota(base, valores({ valor_icms: '0' }));
    expect(p.dados_extraidos.impostos).toEqual({ icms: 0 });
  });
});
