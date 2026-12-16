import { describe, expect, it } from 'vitest';
import { mapearCnpjParaCadastro } from '../mapear-cnpj-cadastro';
import type { CnpjaData } from '@/hooks/useCnpjaLookup';

function dados(over: Partial<CnpjaData> = {}): CnpjaData {
  return {
    cnpj: '12345678000199',
    razaoSocial: 'ACME COMERCIO LTDA',
    nomeFantasia: 'ACME',
    situacaoCadastral: 'Ativa',
    dataAbertura: '2001-03-12',
    capitalSocial: 100000,
    naturezaJuridica: 'Sociedade Empresária Limitada',
    porte: 'DEMAIS',
    regimeAtual: 'presumido_real',
    simplesOptante: false,
    meiOptante: false,
    cnaePrincipal: {
      codigo: '4744099',
      descricao: 'Comércio varejista de materiais de construção',
    },
    cnaesSecundarios: [],
    endereco: {
      logradouro: 'RUA DAS FLORES',
      numero: '100',
      complemento: 'SALA 2',
      bairro: 'CENTRO',
      cidade: 'SAO PAULO',
      uf: 'sp',
      cep: '01001000',
    },
    raw: {},
    ...over,
  };
}

describe('mapearCnpjParaCadastro', () => {
  it('traduz razão social, nome fantasia, endereço, cidade, UF e ramo', () => {
    expect(mapearCnpjParaCadastro(dados())).toEqual({
      razao_social: 'ACME COMERCIO LTDA',
      nome_fantasia: 'ACME',
      endereco: 'RUA DAS FLORES, 100 - SALA 2 - CENTRO - 01001000',
      cidade: 'SAO PAULO',
      estado: 'SP',
      ramo_atividade: 'Comércio varejista de materiais de construção',
    });
  });

  it('não devolve chave sem conteúdo (não apaga o que o usuário digitou)', () => {
    const mapa = mapearCnpjParaCadastro(
      dados({
        nomeFantasia: '',
        cnaePrincipal: null,
        endereco: { ...dados().endereco, cidade: '' },
      })
    );
    expect(mapa).not.toHaveProperty('nome_fantasia');
    expect(mapa).not.toHaveProperty('ramo_atividade');
    expect(mapa).not.toHaveProperty('cidade');
    expect(mapa.razao_social).toBe('ACME COMERCIO LTDA');
  });

  it('endereço sem complemento/bairro não deixa separador solto', () => {
    const mapa = mapearCnpjParaCadastro(
      dados({
        endereco: {
          logradouro: 'AV BRASIL',
          numero: '10',
          complemento: '',
          bairro: '',
          cidade: 'CURITIBA',
          uf: 'PR',
          cep: '',
        },
      })
    );
    expect(mapa.endereco).toBe('AV BRASIL, 10');
  });

  it('ignora UF inválida em vez de gravar lixo', () => {
    const mapa = mapearCnpjParaCadastro(dados({ endereco: { ...dados().endereco, uf: '' } }));
    expect(mapa).not.toHaveProperty('estado');
  });

  it('sem dados devolve objeto vazio', () => {
    expect(mapearCnpjParaCadastro(null)).toEqual({});
  });
});
