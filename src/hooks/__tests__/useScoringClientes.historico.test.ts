import { describe, it, expect, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({}) }));

import { calcularHistorico } from '../useScoringClientes';

const conta = (data_vencimento: string, status = 'pendente') => ({
  status,
  data_vencimento,
  valor: 100,
  created_at: '2026-01-01T00:00:00Z',
});

describe('calcularHistorico — vencimento por data local', () => {
  it('título que vence hoje não conta como atrasado', () => {
    const h = calcularHistorico([conta('2026-11-30')], '2026-11-30');
    expect(h.titulosVencidos).toBe(0);
    expect(h.maiorAtraso).toBe(0);
  });

  it('título vencido ontem conta 1 dia de atraso', () => {
    const h = calcularHistorico([conta('2026-11-29')], '2026-11-30');
    expect(h.titulosVencidos).toBe(1);
    expect(h.maiorAtraso).toBe(1);
  });

  it('título pago nunca conta como vencido', () => {
    const h = calcularHistorico([conta('2026-11-01', 'pago')], '2026-11-30');
    expect(h.titulosVencidos).toBe(0);
  });
});
