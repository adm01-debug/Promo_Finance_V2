/**
 * D1-TS-13: importar extrato em /contas-bancarias só exibia toast e descartava
 * o arquivo. A gravação precisa entrar em `extrato_bancario`, deduplicar pelo
 * hash e devolver o que o banco confirmou.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const estado = vi.hoisted(() => ({
  existentes: [] as { hash_transacao: string | null }[],
  inseridos: [] as Record<string, unknown>[],
  erroInsert: null as { message: string } | null,
}));

vi.mock('@/integrations/supabase/client', () => {
  const supabase = {
    from: () => ({
      select: () => ({ in: () => Promise.resolve({ data: estado.existentes, error: null }) }),
      insert: (linhas: Record<string, unknown>[]) => {
        if (!estado.erroInsert) estado.inseridos.push(...linhas);
        return Promise.resolve({ error: estado.erroInsert });
      },
    }),
  };
  return { supabase };
});

import { importarExtratoParaBanco } from '../importar-extrato-banco';
import type { ExtratoOFX } from '@/lib/ofx-parser';

const extrato = {
  nomeArquivo: 'extrato.ofx',
  formato: 'ofx',
  conta: { saldoFinal: 1500 },
  transacoes: [
    {
      id: 't1',
      data: new Date(2025, 0, 10, 12),
      descricao: 'PIX recebido',
      valor: 100,
      tipo: 'credito',
      numeroReferencia: 'DOC-1',
    },
    {
      id: 't2',
      data: new Date(2025, 0, 11, 12),
      descricao: 'Tarifa',
      valor: -15,
      tipo: 'debito',
    },
  ],
} as unknown as ExtratoOFX;

beforeEach(() => {
  estado.existentes = [];
  estado.inseridos = [];
  estado.erroInsert = null;
});

describe('importarExtratoParaBanco', () => {
  it('grava todas as transações quando nada existe e devolve o total salvo', async () => {
    const r = await importarExtratoParaBanco(extrato, 'conta-1');
    expect(r).toEqual({ saved: 2, duplicates: 0 });
    expect(estado.inseridos).toHaveLength(2);
    expect(estado.inseridos[1]).toMatchObject({
      conta_bancaria_id: 'conta-1',
      valor: -15,
      tipo: 'debito',
      arquivo_origem: 'extrato.ofx',
    });
  });

  it('não regrava o que já tem o mesmo hash (reimportação)', async () => {
    const primeira = await importarExtratoParaBanco(extrato, 'conta-1');
    expect(primeira.saved).toBe(2);
    estado.existentes = estado.inseridos.map((l) => ({
      hash_transacao: String(l.hash_transacao),
    }));
    estado.inseridos = [];
    const segunda = await importarExtratoParaBanco(extrato, 'conta-1');
    expect(segunda).toEqual({ saved: 0, duplicates: 2 });
    expect(estado.inseridos).toHaveLength(0);
  });

  it('propaga a falha de gravação em vez de anunciar sucesso', async () => {
    estado.erroInsert = { message: 'rls' };
    await expect(importarExtratoParaBanco(extrato, 'conta-1')).rejects.toEqual({ message: 'rls' });
  });
});
