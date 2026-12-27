import { describe, expect, it } from 'vitest';
import { limparBusca } from '../useDevolucoesSinal';

describe('limparBusca', () => {
  it('tira o que mudaria o filtro do PostgREST e mantém o número do pedido', () => {
    expect(limparBusca('  C12-0034-1 ')).toBe('C12-0034-1');
    expect(limparBusca('a",id.gt.0,(x)%')).toBe('a id.gt.0 x');
  });
});
