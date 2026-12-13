import { describe, expect, it } from 'vitest';
import { rbt12PorEmpresa } from '../rbt12-por-empresa';

describe('rbt12PorEmpresa', () => {
  it('usa a simulação mais recente de cada empresa', () => {
    const mapa = rbt12PorEmpresa([
      { empresa_id: 'e1', rbt12: 100_000, data_simulacao: '2026-01-10T00:00:00Z' },
      { empresa_id: 'e1', rbt12: 900_000, data_simulacao: '2026-06-10T00:00:00Z' },
      { empresa_id: 'e2', rbt12: 250_000, data_simulacao: '2025-12-31T00:00:00Z' },
    ]);

    expect(mapa).toEqual({ e1: 900_000, e2: 250_000 });
  });

  it('ignora zero, negativo, nulo e não numérico', () => {
    const mapa = rbt12PorEmpresa([
      { empresa_id: 'e1', rbt12: 0, data_simulacao: '2026-06-10T00:00:00Z' },
      { empresa_id: 'e2', rbt12: -10, data_simulacao: '2026-06-10T00:00:00Z' },
      { empresa_id: 'e3', rbt12: null, data_simulacao: '2026-06-10T00:00:00Z' },
    ]);

    expect(mapa).toEqual({});
  });

  it('não deixa um retrato inválido mais recente apagar um válido anterior', () => {
    const mapa = rbt12PorEmpresa([
      { empresa_id: 'e1', rbt12: 400_000, data_simulacao: '2026-01-10T00:00:00Z' },
      { empresa_id: 'e1', rbt12: 0, data_simulacao: '2026-06-10T00:00:00Z' },
    ]);

    expect(mapa).toEqual({ e1: 400_000 });
  });

  it('lista vazia devolve mapa vazio', () => {
    expect(rbt12PorEmpresa([])).toEqual({});
  });
});
