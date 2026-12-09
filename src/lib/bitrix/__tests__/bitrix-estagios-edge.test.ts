// A função pura usada por bitrix24-sync mora em supabase/functions/_shared
// (a edge não importa de src/); o vitest a exercita por caminho relativo.
import { describe, expect, it } from 'vitest';
import { resolverEstagioParaStatus } from '../../../../supabase/functions/_shared/bitrix-estagios';

describe('resolverEstagioParaStatus', () => {
  it('sem mapeamento cai no padrão (comportamento anterior: WON)', () => {
    expect(resolverEstagioParaStatus([], 'pago', 'WON')).toBe('WON');
    expect(resolverEstagioParaStatus(null, 'pago', 'WON')).toBe('WON');
    expect(
      resolverEstagioParaStatus(
        [{ bitrix_stage_id: 'C1:NEW', lalamove_status: 'pendente', created_at: '2026-12-01' }],
        'pago',
        'WON'
      )
    ).toBe('WON');
  });

  it('usa a etapa mapeada para o status', () => {
    expect(
      resolverEstagioParaStatus(
        [{ bitrix_stage_id: ' C2:WON ', lalamove_status: 'Pago', created_at: '2026-12-01' }],
        'pago',
        'WON'
      )
    ).toBe('C2:WON');
  });

  it('com várias etapas para o mesmo status, vale a mais antiga', () => {
    expect(
      resolverEstagioParaStatus(
        [
          { bitrix_stage_id: 'B', lalamove_status: 'pago', created_at: '2026-12-02' },
          { bitrix_stage_id: 'A', lalamove_status: 'pago', created_at: '2026-12-01' },
        ],
        'pago',
        'WON'
      )
    ).toBe('A');
  });

  it('ignora etapa vazia ou nula', () => {
    expect(
      resolverEstagioParaStatus(
        [
          { bitrix_stage_id: '  ', lalamove_status: 'pago' },
          { bitrix_stage_id: null, lalamove_status: 'pago' },
        ],
        'pago',
        'WON'
      )
    ).toBe('WON');
  });
});
