import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useFunilFormulario } from '@/hooks/useFunilFormulario';

const iniciarTarefa = vi.fn();
const concluirTarefa = vi.fn();
const abandonarTarefa = vi.fn();

vi.mock('@/lib/task-funnel', () => ({
  iniciarTarefa: (...a: unknown[]) => iniciarTarefa(...a),
  concluirTarefa: (...a: unknown[]) => concluirTarefa(...a),
  abandonarTarefa: (...a: unknown[]) => abandonarTarefa(...a),
}));

function abrir(aberto: boolean, editando = false, concluida = false) {
  return { aberto, editando, concluida };
}

describe('useFunilFormulario (N-157)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('abrir a criação marca o início uma única vez, mesmo com re-render', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('conta_pagar_nova', o),
      { initialProps: { o: abrir(true) } }
    );
    rerender({ o: abrir(true) });
    rerender({ o: abrir(true) });
    expect(iniciarTarefa).toHaveBeenCalledTimes(1);
    expect(iniciarTarefa).toHaveBeenCalledWith('conta_pagar_nova');
  });

  it('edição de registro existente não entra no funil', () => {
    renderHook(() => useFunilFormulario('conta_pagar_nova', abrir(true, true)));
    expect(iniciarTarefa).not.toHaveBeenCalled();
    expect(abandonarTarefa).not.toHaveBeenCalled();
  });

  it('fechar sem salvar conta abandono', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('conta_receber_nova', o),
      { initialProps: { o: abrir(true) } }
    );
    rerender({ o: abrir(false) });
    expect(abandonarTarefa).toHaveBeenCalledTimes(1);
    expect(abandonarTarefa).toHaveBeenCalledWith('conta_receber_nova');
  });

  it('salvar conta conclusão e o fechamento seguinte não conta abandono', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('conta_pagar_nova', o),
      { initialProps: { o: abrir(true) } }
    );
    rerender({ o: abrir(true, false, true) });
    expect(concluirTarefa).toHaveBeenCalledTimes(1);
    rerender({ o: abrir(false, false, true) });
    expect(abandonarTarefa).not.toHaveBeenCalled();
  });

  it('conclusão repetida em re-render não conta duas vezes', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('aprovacao', o),
      { initialProps: { o: abrir(true, false, true) } }
    );
    rerender({ o: abrir(true, false, true) });
    expect(concluirTarefa).toHaveBeenCalledTimes(1);
  });

  it('formulário que recebe a conta no meio conta abandono mesmo virando edição', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('conta_pagar_nova', o),
      { initialProps: { o: abrir(true) } }
    );
    expect(iniciarTarefa).toHaveBeenCalledTimes(1);
    rerender({ o: abrir(true, true) });
    rerender({ o: abrir(false, true) });
    expect(abandonarTarefa).toHaveBeenCalledTimes(1);
  });

  it('abrir e fechar a edição não mexe no funil', () => {
    const { rerender } = renderHook(
      ({ o }) => useFunilFormulario('conta_pagar_nova', o),
      { initialProps: { o: abrir(false, true) } }
    );
    rerender({ o: abrir(true, true) });
    rerender({ o: abrir(false, true) });
    expect(iniciarTarefa).not.toHaveBeenCalled();
    expect(abandonarTarefa).not.toHaveBeenCalled();
  });
});
