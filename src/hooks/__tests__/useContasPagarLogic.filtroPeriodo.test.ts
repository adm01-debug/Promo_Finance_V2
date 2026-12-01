import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { filtrarContasPagar } from '@/hooks/useContasPagarLogic.calculos';
import type { ContaPagarType } from '@/hooks/useContasPagarLogic.types';
import { parseDateOnly } from '@/lib/formatters';

/**
 * Regressão E-020: `new Date('2026-12-01')` é meia-noite UTC = 21h de 30/11 em
 * BRT. O Calendar do filtro avançado devolve meia-noite LOCAL, então a conta
 * que vence no dia inicial ficava de fora do período "01/12 a 31/12".
 */
const tzOriginal = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo';
});
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

const conta = (id: string, data_vencimento: string) =>
  ({ id, valor: 100, status: 'pendente', aprovado_por: null, data_vencimento }) as ContaPagarType;

describe('filtrarContasPagar — período do filtro avançado (fuso BRT)', () => {
  it('"de 01/12 a 31/12" inclui as contas de 01/12 e 31/12 e exclui as vizinhas', () => {
    const contas = [
      conta('antes', '2026-11-30'),
      conta('inicio', '2026-12-01'),
      conta('meio', '2026-12-15'),
      conta('fim', '2026-12-31'),
      conta('depois', '2027-01-01'),
    ];
    // Exatamente o que o Calendar entrega: meia-noite local de cada dia.
    const filtros = {
      dataVencimentoInicio: new Date(2026, 11, 1),
      dataVencimentoFim: new Date(2026, 11, 31),
    };
    const r = filtrarContasPagar(contas, 'todos', filtros, new Map(), () => false);
    expect(r.map((c) => c.id)).toEqual(['inicio', 'meio', 'fim']);
  });
});

describe('parseDateOnly', () => {
  it('YYYY-MM-DD vira meia-noite local (mesmo dia civil)', () => {
    const d = parseDateOnly('2026-12-01');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 1, 0]);
  });

  it('timestamp com fuso segue o parse nativo', () => {
    expect(parseDateOnly('2026-12-01T12:00:00Z').getTime()).toBe(Date.UTC(2026, 11, 1, 12));
  });

  it('Date de entrada é copiado, não reaproveitado', () => {
    const original = new Date(2026, 11, 1, 15);
    const copia = parseDateOnly(original);
    copia.setHours(0, 0, 0, 0);
    expect(original.getHours()).toBe(15);
  });

  it('preserva o comportamento de new Date para null/undefined', () => {
    expect(parseDateOnly(null).getTime()).toBe(0);
    expect(Number.isNaN(parseDateOnly(undefined).getTime())).toBe(true);
  });
});
