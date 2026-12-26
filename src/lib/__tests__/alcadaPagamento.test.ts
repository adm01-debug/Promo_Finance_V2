import { describe, expect, it } from 'vitest';
import { exigeAprovacao, mensagemErroAprovacao } from '../alcadaPagamento';

const faixa = { ativo: true, valor_minimo_aprovacao: 5000 };

describe('exigeAprovacao', () => {
  it('conta de fornecedor exige sempre, mesmo abaixo da faixa ou sem faixa', () => {
    expect(exigeAprovacao({ valor: 10, fornecedor_id: 'f' }, faixa)).toBe(true);
    expect(exigeAprovacao({ valor: 10, fornecedor_id: 'f' }, null)).toBe(true);
  });
  it('parcela quitada por crédito (valor zero) não exige', () => {
    expect(exigeAprovacao({ valor: 0, fornecedor_id: 'f' }, faixa)).toBe(false);
  });
  it('conta sem fornecedor segue a faixa da empresa', () => {
    expect(exigeAprovacao({ valor: 4999.99 }, faixa)).toBe(false);
    expect(exigeAprovacao({ valor: 5000 }, faixa)).toBe(true);
    expect(exigeAprovacao({ valor: 9000 }, { ...faixa, ativo: false })).toBe(false);
  });
});

describe('mensagemErroAprovacao', () => {
  const erro = (original: string) =>
    Object.assign(new Error('Falha ao aprovar: Sem permissão'), { cause: { message: original } });

  it('explica a recusa por alçada e por ter lançado a conta', () => {
    expect(mensagemErroAprovacao(erro('alcada_insuficiente'))).toMatch(/Diretora Financeira/);
    expect(mensagemErroAprovacao(erro('autoaprovacao_nao_permitida'))).toMatch(/Quem lançou/);
  });
  it('mantém a mensagem dos outros erros', () => {
    expect(mensagemErroAprovacao(erro('outra coisa'))).toBe('Falha ao aprovar: Sem permissão');
  });
});
