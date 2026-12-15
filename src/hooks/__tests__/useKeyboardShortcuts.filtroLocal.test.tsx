/**
 * N-177 - atalho "/" foca o filtro local da tela ([data-filtro-local]),
 * marcado no StandardFilterSection usado pelas listas de contas a pagar,
 * contas a receber, fornecedores e clientes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { StandardFilterSection } from '@/components/shared/StandardFilterSection';
import { getShortcutsList, useKeyboardShortcuts } from '../useKeyboardShortcuts';

vi.mock('@/components/theme/ThemeContext', () => ({
  useTheme: () => ({ isDark: false, setTheme: vi.fn() }),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

function barra(alvo: EventTarget = window, extra: KeyboardEventInit = {}) {
  const evento = new KeyboardEvent('keydown', {
    key: '/',
    bubbles: true,
    cancelable: true,
    ...extra,
  });
  alvo.dispatchEvent(evento);
  return evento;
}

function renderFiltro() {
  render(
    <StandardFilterSection
      searchTerm="fornecedor x"
      onSearchChange={() => {}}
      searchPlaceholder="Buscar contas"
    >
      <span />
    </StandardFilterSection>
  );
  return screen.getByPlaceholderText('Buscar contas');
}

describe('atalho "/" - filtrar nesta tela (N-177)', () => {
  beforeEach(() => {
    renderHook(() => useKeyboardShortcuts());
  });
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  it('o campo de busca das listas é o filtro local marcado', () => {
    const campo = renderFiltro();
    expect(campo).toHaveAttribute('data-filtro-local');
    expect(campo).toHaveAttribute('aria-keyshortcuts', '/');
  });

  it('"/" foca e seleciona o filtro local e impede o "/" de ser digitado', () => {
    const campo = renderFiltro() as HTMLInputElement;
    const evento = barra(document.body);

    expect(document.activeElement).toBe(campo);
    expect(campo.selectionStart).toBe(0);
    expect(campo.selectionEnd).toBe('fornecedor x'.length);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('com o foco em input, textarea ou contenteditable o "/" é digitado normalmente', () => {
    const campo = renderFiltro();
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editavel = document.createElement('div');
    editavel.contentEditable = 'true';
    editavel.tabIndex = 0;
    // jsdom não implementa isContentEditable; o navegador devolve true aqui.
    Object.defineProperty(editavel, 'isContentEditable', { value: true });
    document.body.append(input, textarea, editavel);

    for (const alvo of [input, textarea, editavel]) {
      alvo.focus();
      const evento = barra(alvo);
      expect(evento.defaultPrevented).toBe(false);
      expect(document.activeElement).not.toBe(campo);
    }
  });

  it('sem filtro local na tela não intercepta a tecla', () => {
    expect(barra(document.body).defaultPrevented).toBe(false);
  });

  it('com Ctrl ou Alt não é o atalho', () => {
    const campo = renderFiltro();
    expect(barra(document.body, { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(barra(document.body, { altKey: true }).defaultPrevented).toBe(false);
    expect(document.activeElement).not.toBe(campo);
  });

  it('aparece na lista de atalhos como "/ — Filtrar nesta tela"', () => {
    const geral = getShortcutsList().find((c) => c.category === 'Geral');
    expect(geral?.shortcuts).toContainEqual({ keys: ['/'], description: 'Filtrar nesta tela' });
  });
});
