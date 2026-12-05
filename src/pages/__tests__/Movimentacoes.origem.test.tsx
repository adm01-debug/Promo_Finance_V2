/**
 * Etapa 137 - a movimentação é dado derivado e a tela não levava à origem:
 * quem via um valor errado não tinha caminho até o título que o gerou.
 */
import { describe, expect, it } from 'vitest';
import { origemHref } from '../Movimentacoes';

describe('Movimentacoes — link para a origem (etapa 137)', () => {
  it('leva ao título a pagar que gerou a saída', () => {
    expect(origemHref({ conta_pagar_id: 'cp-1', conta_receber_id: null })).toBe(
      '/contas-pagar?highlight=cp-1'
    );
  });

  it('leva ao título a receber que gerou a entrada', () => {
    expect(origemHref({ conta_pagar_id: null, conta_receber_id: 'cr-9' })).toBe(
      '/contas-receber?highlight=cr-9'
    );
  });

  it('não inventa destino para movimentação sem origem', () => {
    expect(origemHref({ conta_pagar_id: null, conta_receber_id: null })).toBeNull();
  });
});
