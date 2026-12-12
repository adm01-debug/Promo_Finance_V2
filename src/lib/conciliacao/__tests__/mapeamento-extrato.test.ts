/**
 * CO-08: o botão "Salvar Layout" do preview do extrato não tinha ação, e o card
 * da conta gravava o mapeamento numa coluna inexistente. O destino real é
 * configuracoes_conciliacao.mapeamento_extrato — o mesmo que a importação relê.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const estado = vi.hoisted(() => ({
  configuracoes: { tolerancia_centavos: 0.5, aceite_automatico: true } as Record<
    string,
    unknown
  > | null,
  atualizado: null as Record<string, unknown> | null,
  erroUpdate: null as { message: string } | null,
}));

vi.mock('@/integrations/supabase/client', () => {
  const supabase = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve({
              data: { configuracoes_conciliacao: estado.configuracoes },
              error: null,
            }),
        }),
      }),
      update: (valores: Record<string, unknown>) => {
        if (!estado.erroUpdate) estado.atualizado = valores;
        return { eq: () => Promise.resolve({ error: estado.erroUpdate }) };
      },
    }),
  };
  return { supabase };
});

import {
  MAPEAMENTO_EXTRATO_PADRAO,
  lerMapeamentoExtrato,
  salvarMapeamentoExtrato,
} from '../mapeamento-extrato';

beforeEach(() => {
  estado.configuracoes = { tolerancia_centavos: 0.5, aceite_automatico: true };
  estado.atualizado = null;
  estado.erroUpdate = null;
});

describe('lerMapeamentoExtrato', () => {
  it('cai no padrão quando a conta ainda não tem layout salvo', () => {
    expect(lerMapeamentoExtrato(null)).toEqual(MAPEAMENTO_EXTRATO_PADRAO);
    expect(lerMapeamentoExtrato({ tolerancia_centavos: 1 })).toEqual(MAPEAMENTO_EXTRATO_PADRAO);
  });

  it('lê o layout salvo e ignora chave desconhecida', () => {
    expect(
      lerMapeamentoExtrato({
        mapeamento_extrato: { data: 'Dt', valor: 'Vlr', descricao: '', tipo: 'D/C', extra: 'x' },
      })
    ).toEqual({
      data: 'Dt',
      descricao: MAPEAMENTO_EXTRATO_PADRAO.descricao,
      valor: 'Vlr',
      tipo: 'D/C',
    });
  });
});

describe('salvarMapeamentoExtrato', () => {
  it('grava em configuracoes_conciliacao preservando o resto da configuração', async () => {
    const salvo = await salvarMapeamentoExtrato('conta-1', {
      data: 'Data Lançamento',
      descricao: 'Histórico',
      valor: 'Valor (R$)',
      tipo: 'Débito/Crédito',
    });

    expect(salvo.data).toBe('Data Lançamento');
    const gravado = estado.atualizado?.configuracoes_conciliacao as Record<string, unknown>;
    expect(gravado).toMatchObject({
      tolerancia_centavos: 0.5,
      aceite_automatico: true,
      mapeamento_extrato: salvo,
    });
  });

  it('propaga o erro do banco para a tela poder avisar', async () => {
    estado.erroUpdate = { message: 'sem permissão' };
    await expect(
      salvarMapeamentoExtrato('conta-1', MAPEAMENTO_EXTRATO_PADRAO)
    ).rejects.toBeTruthy();
  });
});
