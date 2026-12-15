import { describe, expect, it } from 'vitest';
import {
  STATUS_INTERNOS_MAPEAVEIS,
  etapasDoStatus,
  rotuloStatusInterno,
  validarMapeamento,
  type MapeamentoEtapa,
} from '../estagios';

const m = (id: string, stage: string, status: string, criado = '2026-12-01'): MapeamentoEtapa => ({
  id,
  bitrix_stage_id: stage,
  bitrix_stage_name: null,
  lalamove_status: status,
  created_at: criado,
});

describe('STATUS_INTERNOS_MAPEAVEIS', () => {
  it('usa os status de contas_receber, sem as grafias antigas', () => {
    expect(STATUS_INTERNOS_MAPEAVEIS).toContain('pago');
    expect(STATUS_INTERNOS_MAPEAVEIS).toContain('vencido');
    expect(STATUS_INTERNOS_MAPEAVEIS).not.toContain('recebido');
    expect(STATUS_INTERNOS_MAPEAVEIS).not.toContain('atrasado');
  });
});

describe('rotuloStatusInterno', () => {
  it('traduz, sinaliza valor fora do padrão e trata vazio', () => {
    expect(rotuloStatusInterno('pago')).toBe('Pago');
    expect(rotuloStatusInterno('DELIVERED')).toBe('DELIVERED (fora do padrão)');
    expect(rotuloStatusInterno(null)).toBe('—');
  });
});

describe('validarMapeamento', () => {
  const existentes = [m('1', 'C1:WON', 'pago')];

  it('aceita e normaliza (trim, nome vazio vira null)', () => {
    const r = validarMapeamento(
      { bitrix_stage_id: '  C1:NEW ', bitrix_stage_name: '  ', status: 'pendente' },
      existentes
    );
    expect(r.valido).toBe(true);
    expect(r.normalizado).toEqual({
      bitrix_stage_id: 'C1:NEW',
      bitrix_stage_name: null,
      status: 'pendente',
    });
  });

  it('exige etapa e status válido', () => {
    const r = validarMapeamento({ bitrix_stage_id: ' ', bitrix_stage_name: '', status: 'x' }, []);
    expect(r.valido).toBe(false);
    expect(r.erros).toHaveLength(2);
  });

  it('recusa status legado como alvo', () => {
    expect(
      validarMapeamento({ bitrix_stage_id: 'A', bitrix_stage_name: '', status: 'recebido' }, [])
        .valido
    ).toBe(false);
  });

  it('recusa etapa duplicada ignorando caixa e espaços, mas permite editar a si mesma', () => {
    const dup = validarMapeamento(
      { bitrix_stage_id: ' c1:won', bitrix_stage_name: '', status: 'cancelado' },
      existentes
    );
    expect(dup.valido).toBe(false);
    expect(dup.erros[0]).toMatch(/já está mapeada/);
    const proprio = validarMapeamento(
      { bitrix_stage_id: 'C1:WON', bitrix_stage_name: '', status: 'cancelado' },
      existentes,
      '1'
    );
    expect(proprio.valido).toBe(true);
  });
});

describe('etapasDoStatus', () => {
  it('filtra pelo status e ordena por criação', () => {
    const lista = [
      m('1', 'B', 'pago', '2026-12-02'),
      m('2', 'A', 'pago', '2026-12-01'),
      m('3', 'C', 'vencido'),
    ];
    expect(etapasDoStatus(lista, 'pago').map((e) => e.bitrix_stage_id)).toEqual(['A', 'B']);
  });
});
