/**
 * O `setInterval` de progresso do FileUpload tem que morrer em TODO caminho.
 *
 * Antes ele só era limpo depois de `await onUpload(...)` dar certo: upload que
 * falhava deixava o intervalo chamando `setFiles` a cada 100ms pelo resto da
 * vida da página, e desmontar a tela no meio de um upload fazia o mesmo. Em
 * teste isso aparece como erro não tratado depois do teardown do jsdom
 * ("window is not defined" vindo de `resolveUpdatePriority`), o que derruba o
 * `test:run` inteiro mesmo com todos os casos passando.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { FileUpload } from '../file-upload';

vi.mock('@/lib/magic-bytes', () => ({ validarMagicBytes: async () => null }));

function arquivo(nome = 'a.pdf') {
  const f = new File(['x'], nome, { type: 'application/pdf' });
  Object.defineProperty(f, 'size', { value: 100 });
  return f;
}

function selecionar(container: HTMLElement) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [arquivo()], configurable: true });
  fireEvent.change(input);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FileUpload — intervalo de progresso', () => {
  it('upload que falha não deixa intervalo rodando', async () => {
    const onUpload = vi.fn().mockRejectedValue(new Error('falha no servidor'));
    const { container } = render(<FileUpload onUpload={onUpload} />);

    selecionar(container);
    await waitFor(() => expect(onUpload).toHaveBeenCalled());
    // O estado de erro já apareceu: o caminho do catch terminou.
    await waitFor(() => expect(container.textContent).toContain('Falha no upload'));

    expect(vi.getTimerCount()).toBe(0);
  });

  it('desmontar no meio do upload não deixa intervalo rodando', async () => {
    let liberar: () => void = () => {};
    const onUpload = vi.fn(() => new Promise<void>((r) => (liberar = r)));
    const { container, unmount } = render(<FileUpload onUpload={onUpload} />);

    selecionar(container);
    await waitFor(() => expect(onUpload).toHaveBeenCalled());
    await waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    // O upload resolvendo depois da desmontagem não pode reagendar nada.
    liberar();
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(0);
  });
});
