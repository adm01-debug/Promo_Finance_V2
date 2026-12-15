import { describe, it, expect } from 'vitest';
import { shouldRetryQuery } from '@/lib/queryClient';

describe('shouldRetryQuery', () => {
  it('não repete PostgrestError de RLS (42501)', () => {
    const err = { code: '42501', message: 'new row violates row-level security policy' };
    expect(shouldRetryQuery(err, 0)).toBe(false);
  });

  it('não repete PGRST116 (nenhuma linha)', () => {
    expect(shouldRetryQuery({ code: 'PGRST116' }, 0)).toBe(false);
  });

  it('não repete violação de constraint (23*) nem erro de dados (22*)', () => {
    expect(shouldRetryQuery({ code: '23505' }, 0)).toBe(false);
    expect(shouldRetryQuery({ code: '22003' }, 0)).toBe(false);
  });

  it('não repete 4xx de Edge Function via context.status', () => {
    const err = { context: { status: 422 }, message: 'Unprocessable' };
    expect(shouldRetryQuery(err, 0)).toBe(false);
  });

  it('não repete 4xx com status direto', () => {
    expect(shouldRetryQuery({ status: 404 }, 0)).toBe(false);
  });

  it('repete erro de rede/servidor até 3 vezes', () => {
    expect(shouldRetryQuery(new Error('network'), 0)).toBe(true);
    expect(shouldRetryQuery({ status: 503 }, 1)).toBe(true);
    expect(shouldRetryQuery({ status: 503 }, 3)).toBe(false);
  });
});
