import { describe, expect, it } from 'vitest';
import {
  montarAtualizacaoErro,
  montarAtualizacaoSucesso,
  montarRegistroInicial,
} from '../../../supabase/functions/processar-nf-ocr/payload.ts';

// Colunas reais de public.notas_fiscais_ocr (information_schema) usadas na escrita.
const COLUNAS_REAIS = new Set([
  'empresa_id',
  'arquivo_url',
  'arquivo_nome',
  'status',
  'dados_extraidos',
  'erro_mensagem',
]);
const STATUS_VALIDOS = ['pendente', 'processando', 'processada', 'erro'];
const EMPRESA = '11111111-2222-3333-4444-555555555555';

describe('payload gravado por processar-nf-ocr', () => {
  it('registro inicial usa só colunas reais e status processando', () => {
    const p = montarRegistroInicial({ empresa_id: EMPRESA, arquivo_nome: 'nf.pdf' });
    expect(p).toEqual({
      empresa_id: EMPRESA,
      arquivo_url: 'inline:nf.pdf',
      arquivo_nome: 'nf.pdf',
      status: 'processando',
    });
    expect(Object.keys(p).every((c) => COLUNAS_REAIS.has(c))).toBe(true);
    expect(p).not.toHaveProperty('arquivo_tipo');
    expect(p).not.toHaveProperty('criado_por');
  });

  it('mantém arquivo_url informado', () => {
    const p = montarRegistroInicial({ empresa_id: EMPRESA, arquivo_url: 'https://x/y.pdf' });
    expect(p.arquivo_url).toBe('https://x/y.pdf');
  });

  it('erro grava erro_mensagem (não mensagem_erro) com status válido', () => {
    const p = montarAtualizacaoErro('Rate limit excedido: x');
    expect(p).toEqual({ status: 'erro', erro_mensagem: 'Rate limit excedido: x' });
    expect(p).not.toHaveProperty('mensagem_erro');
    expect(STATUS_VALIDOS).toContain(p.status);
  });

  it('sucesso grava status processada (não sucesso) e dados_extraidos', () => {
    const p = montarAtualizacaoSucesso({ valor_total: 10 });
    expect(p).toEqual({ status: 'processada', dados_extraidos: { valor_total: 10 } });
    expect(STATUS_VALIDOS).toContain(p.status);
    expect(Object.keys(p).every((c) => COLUNAS_REAIS.has(c))).toBe(true);
  });
});
