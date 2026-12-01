/**
 * N-127 - rascunho automático do formulário de conta: grava com debounce de
 * 800 ms enquanto o form está sujo, oferece recuperar ao reabrir e é limpo
 * no sucesso do salvamento.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useUserEmpresas', () => ({ getCurrentEmpresaId: () => 'e1' }));

import { useRascunhoFormulario } from '../useRascunhoFormulario';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';

const CHAVE = 'rascunho:conta-pagar:e1:u1';
const store = new Map<string, string>();
const ls = window.localStorage as unknown as {
  getItem: ReturnType<typeof vi.fn>;
  setItem: ReturnType<typeof vi.fn>;
};

type Dados = { descricao: string; valor: number };

function useCenario(ativo: boolean) {
  const form = useForm<Dados>({ defaultValues: { descricao: '', valor: 0 } });
  const rascunho = useRascunhoFormulario({ tipo: 'conta-pagar', form, ativo });
  return { form, rascunho };
}

beforeEach(() => {
  vi.useFakeTimers();
  store.clear();
  ls.getItem.mockImplementation((k: string) => (store.has(k) ? store.get(k) : null));
  ls.setItem.mockImplementation((k: string, v: string) => store.set(k, v));
});

afterEach(() => {
  vi.useRealTimers();
  ls.getItem.mockReset();
  ls.setItem.mockReset();
});

const salvo = () => JSON.parse(store.get(CHAVE) ?? 'null');

describe('useRascunhoFormulario (N-127)', () => {
  it('grava os valores 800 ms depois da última alteração, só com form sujo', () => {
    const { result } = renderHook(() => useCenario(true));
    act(() => {
      result.current.form.setValue('descricao', 'Aluguel', { shouldDirty: true });
    });
    act(() => {
      vi.advanceTimersByTime(799);
    });
    expect(salvo()).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(salvo()).toEqual(
      expect.objectContaining({ valores: { descricao: 'Aluguel', valor: 0 } })
    );
  });

  it('form limpo não grava nada', () => {
    const { result } = renderHook(() => useCenario(true));
    act(() => {
      result.current.form.reset({ descricao: '', valor: 0 });
      vi.advanceTimersByTime(1000);
    });
    expect(salvo()).toBeNull();
  });

  it('ao abrir com rascunho oferece recuperar; recuperar restaura e deixa o form sujo', () => {
    store.set(
      CHAVE,
      JSON.stringify({ valores: { descricao: 'Luz', valor: 150 }, ts: 1_700_000_000_000 })
    );
    const { result } = renderHook(() => useCenario(true));
    expect(result.current.rascunho.rascunhoEm).toBe(1_700_000_000_000);

    act(() => result.current.rascunho.recuperar());
    expect(result.current.form.getValues()).toEqual({ descricao: 'Luz', valor: 150 });
    expect(result.current.form.formState.isDirty).toBe(true);
    expect(result.current.rascunho.rascunhoEm).toBeNull();
  });

  it('descartar apaga o rascunho', () => {
    store.set(CHAVE, JSON.stringify({ valores: { descricao: 'Luz', valor: 150 }, ts: 1 }));
    const { result } = renderHook(() => useCenario(true));
    act(() => result.current.rascunho.descartar());
    expect(result.current.rascunho.rascunhoEm).toBeNull();
    expect(salvo()).toBeNull();
  });

  it('limpar (sucesso do salvamento) apaga o rascunho', () => {
    const { result } = renderHook(() => useCenario(true));
    act(() => {
      result.current.form.setValue('descricao', 'Aluguel', { shouldDirty: true });
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(salvo()).not.toBeNull();
    act(() => result.current.rascunho.limpar());
    expect(salvo()).toBeNull();
  });

  it('modo edição (inativo) não oferece nem grava rascunho', () => {
    store.set(CHAVE, JSON.stringify({ valores: { descricao: 'Luz', valor: 150 }, ts: 1 }));
    const { result } = renderHook(() => useCenario(false));
    expect(result.current.rascunho.rascunhoEm).toBeNull();
    act(() => {
      result.current.form.setValue('descricao', 'Editado', { shouldDirty: true });
      vi.advanceTimersByTime(1000);
    });
    expect(salvo().valores.descricao).toBe('Luz');
  });
});

describe('RascunhoBanner (N-127)', () => {
  it('mostra a data do rascunho e as duas escolhas; sem rascunho não renderiza', () => {
    const recuperar = vi.fn();
    const descartar = vi.fn();
    const { rerender } = render(
      <RascunhoBanner em={null} onRecuperar={recuperar} onDescartar={descartar} />
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(
      <RascunhoBanner
        em={new Date(2026, 10, 30, 14, 5).getTime()}
        onRecuperar={recuperar}
        onDescartar={descartar}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Rascunho não salvo de 30/11 às 14:05');
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar rascunho' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(recuperar).toHaveBeenCalledTimes(1);
    expect(descartar).toHaveBeenCalledTimes(1);
  });
});
