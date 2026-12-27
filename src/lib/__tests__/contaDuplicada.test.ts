import { describe, it, expect } from 'vitest';
import { mensagemContaDuplicada } from '../contaDuplicada';

describe('mensagemContaDuplicada', () => {
  const texto = 'Já existe a conta "Boleto", de R$ 10,00, com vencimento em 10/01/2031 (pago).';

  it('mostra qual conta já existe, sem o código técnico', () => {
    expect(mensagemContaDuplicada(new Error(`DUPLICIDADE_DETECTADA: ${texto}`))).toBe(texto);
  });

  it('acha a mensagem original quando o erro veio embrulhado', () => {
    const erro = new Error('Já existe um registro com esses dados.', {
      cause: { message: `DUPLICIDADE_DETECTADA: ${texto}` },
    });
    expect(mensagemContaDuplicada(erro)).toBe(texto);
  });

  it('outro erro não vira duplicidade', () => {
    expect(mensagemContaDuplicada(new Error('permission denied'))).toBeNull();
  });
});
