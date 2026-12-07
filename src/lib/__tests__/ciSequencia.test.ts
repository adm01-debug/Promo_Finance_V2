import { describe, expect, it } from 'vitest';
import { ROTULO_SEQUENCIA_CI } from '../ciSequencia';

describe('ROTULO_SEQUENCIA_CI', () => {
  it('identifica o lote de integração e não fica vazio', () => {
    expect(ROTULO_SEQUENCIA_CI).toMatch(/^lote-\d{6}$/);
  });
});
