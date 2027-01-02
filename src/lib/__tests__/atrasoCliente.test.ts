import { describe, expect, it } from 'vitest';
import {
  condicaoDoAtraso,
  excecaoValeAgora,
  excecaoVencida,
  faixaDoAtraso,
  mensagemDoErroDaExcecao,
  precisaSegundaAssinatura,
  textoDaTrava,
} from '../atrasoCliente';

describe('faixaDoAtraso', () => {
  it('cai na faixa da decisao do dono (1, 15, 30 e 45 dias)', () => {
    expect(faixaDoAtraso(null)).toBe(0);
    expect(faixaDoAtraso(0)).toBe(0);
    expect(faixaDoAtraso(1)).toBe(1);
    expect(faixaDoAtraso(14)).toBe(1);
    expect(faixaDoAtraso(15)).toBe(15);
    expect(faixaDoAtraso(29)).toBe(15);
    expect(faixaDoAtraso(30)).toBe(30);
    expect(faixaDoAtraso(44)).toBe(30);
    expect(faixaDoAtraso(45)).toBe(45);
    expect(faixaDoAtraso(400)).toBe(45);
  });

  it('condicao acompanha a faixa', () => {
    expect(condicaoDoAtraso(0)).toBe('normal');
    expect(condicaoDoAtraso(1)).toBe('normal');
    expect(condicaoDoAtraso(14)).toBe('normal');
    expect(condicaoDoAtraso(15)).toBe('paga_antes_de_entregar');
    expect(condicaoDoAtraso(31)).toBe('paga_tudo_antes_de_produzir');
    expect(condicaoDoAtraso(60)).toBe('sem_pedido_novo_sem_acordo');
  });

  it('faixa 1 nao trava a venda: so avisa', () => {
    expect(
      textoDaTrava({
        liberado: true,
        faixa: 1,
        dias_atraso: 3,
        condicao: 'normal',
        pode_vender: true,
        aviso_vendedor: true,
      })
    ).toContain('avise o vendedor');
  });

  it('condicao acompanha a faixa (nomes)', () => {
    expect(condicaoDoAtraso(0)).toBe('normal');
    expect(condicaoDoAtraso(31)).toBe('paga_tudo_antes_de_produzir');
    expect(condicaoDoAtraso(60)).toBe('sem_pedido_novo_sem_acordo');
  });
});

describe('excecao', () => {
  const agora = new Date('2027-01-10T12:00:00Z');
  const base = {
    id: 'x',
    empresa_id: 'e',
    cliente_id: 'c',
    cliente_nome: 'Cliente',
    pedido_numero: 'A-1',
    faixa: 15 as const,
    precisa_de_dono: false,
    liberado_por: 'd',
    dono_liberou: null,
    justificativa: 'ok',
    liberado_em: '2027-01-09T12:00:00Z',
    validade_ate: '2027-01-11T12:00:00Z',
    revogado_em: null,
  };

  it('vence no horario e nao volta a valer depois de revogada', () => {
    expect(excecaoVencida('2027-01-10T11:59:00Z', agora)).toBe(true);
    expect(excecaoVencida('2027-01-10T12:01:00Z', agora)).toBe(false);
    expect(excecaoValeAgora(base, agora)).toBe(true);
    expect(excecaoValeAgora({ ...base, revogado_em: '2027-01-10T12:00:00Z' }, agora)).toBe(false);
  });

  it('45 dias so vale com a segunda assinatura', () => {
    expect(precisaSegundaAssinatura(45, false)).toBe(true);
    expect(precisaSegundaAssinatura(45, true)).toBe(false);
    expect(precisaSegundaAssinatura(30, false)).toBe(false);
    expect(excecaoValeAgora({ ...base, faixa: 45 }, agora)).toBe(false);
    expect(
      excecaoValeAgora({ ...base, faixa: 45, precisa_de_dono: true, dono_liberou: 'o' }, agora)
    ).toBe(true);
  });
});

describe('textoDaTrava', () => {
  it('explica o que falta sem depender de codigo do banco', () => {
    expect(textoDaTrava(null)).toBe('');
    expect(
      textoDaTrava({
        liberado: true,
        faixa: 0,
        dias_atraso: 0,
        condicao: 'normal',
        pode_vender: true,
      })
    ).toContain('em dia');
    expect(
      textoDaTrava({
        liberado: false,
        faixa: 15,
        dias_atraso: 20,
        condicao: 'paga_antes_de_entregar',
        pode_vender: false,
      })
    ).toContain('Diretoria Financeira');
    expect(
      textoDaTrava({
        liberado: false,
        faixa: 45,
        dias_atraso: 50,
        condicao: 'sem_pedido_novo_sem_acordo',
        pode_vender: false,
        precisa_do_dono: true,
      })
    ).toContain('assinatura do dono');
  });

  it('traduz o erro da RPC para quem nao e dev', () => {
    expect(mensagemDoErroDaExcecao('P0002: excecao_nao_encontrada_ou_ja_revogada')).toContain(
      'Nao foi possivel'
    );
    expect(mensagemDoErroDaExcecao('excecao_ja_liberada')).toContain('outra pessoa');
    expect(mensagemDoErroDaExcecao('sem_permissao')).toContain('Diretoria Financeira');
  });
});
