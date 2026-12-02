import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * E-055 — leitura da configuração de conciliação não descarta `error`.
 * Antes, RLS negada/timeout caía no default permissivo (`aceite_automatico:
 * true`) e a importação conciliava sozinha sem a configuração da conta.
 */

const { resposta, toast } = vi.hoisted(() => ({
  resposta: { atual: { data: null as unknown, error: null as unknown } },
  toast: { warning: vi.fn(), error: vi.fn() },
}));

vi.mock('sonner', () => ({ toast }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq']) q[m] = () => q;
      q.single = async () => resposta.atual;
      return q;
    },
  },
}));

const { buscarConfigConciliacao } = await import('@/lib/conciliacao-page-helpers');

beforeEach(() => vi.clearAllMocks());

describe('buscarConfigConciliacao (E-055)', () => {
  it('falha na leitura → aceite automático desligado e aviso ao usuário', async () => {
    resposta.atual = { data: null, error: { message: 'permission denied', code: '42501' } };
    const cfg = await buscarConfigConciliacao('conta-1', 'e1');
    expect(cfg.aceite_automatico).toBe(false);
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('leitura ok usa a configuração da conta', async () => {
    resposta.atual = {
      data: { configuracoes_conciliacao: { tolerancia_centavos: 7, aceite_automatico: true } },
      error: null,
    };
    expect(await buscarConfigConciliacao('conta-1', 'e1')).toEqual({
      tolerancia_centavos: 7,
      aceite_automatico: true,
    });
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
