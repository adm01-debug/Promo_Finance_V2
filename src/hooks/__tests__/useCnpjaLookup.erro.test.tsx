import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-157 — o cnpja-lookup responde erro no envelope canônico `{ code, message }`
 * (docs/api/ERROS.md). O hook precisa mostrar `message`, e não o texto técnico
 * do FunctionsHttpError ("Edge Function returned a non-2xx status code").
 */

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }));

import { useCnpjaLookup } from '../useCnpjaLookup';

function erroHttp(status: number, body: unknown) {
  const error = new Error('Edge Function returned a non-2xx status code') as Error & {
    context: Response;
  };
  error.context = new Response(JSON.stringify(body), { status });
  return { data: null, error };
}

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

async function consultar() {
  const { result } = renderHook(() => useCnpjaLookup(), { wrapper });
  let msg = '';
  await act(async () => {
    try {
      await result.current.mutateAsync('11.222.333/0001-81');
    } catch (e) {
      msg = (e as Error).message;
    }
  });
  return msg;
}

describe('useCnpjaLookup — mensagem de erro (E-157)', () => {
  beforeEach(() => invoke.mockReset());

  it('mostra message do envelope canônico em 404 do provedor', async () => {
    invoke.mockResolvedValue(
      erroHttp(404, { code: 'NOT_FOUND', message: 'CNPJá retornou 404', request_id: 'r1' })
    );
    expect(await consultar()).toBe('CNPJá retornou 404');
  });

  it('mostra a mensagem específica do 429', async () => {
    invoke.mockResolvedValue(
      erroHttp(429, { code: 'RATE_LIMITED', message: 'Limite de 10 consultas por 60 minutos' })
    );
    expect(await consultar()).toBe('Limite de 10 consultas por 60 minutos');
  });

  it('segue aceitando o formato antigo { error }', async () => {
    invoke.mockResolvedValue(erroHttp(401, { error: 'Token inválido' }));
    expect(await consultar()).toBe('Token inválido');
  });
});
