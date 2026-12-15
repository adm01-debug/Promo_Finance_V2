/**
 * N-009 - useIsMobile devolve o valor real já no primeiro render (o shell
 * mobile monta direto, sem passar pelo desktop) e segue o listener.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useIsMobile } from './use-mobile';

type Listener = () => void;

function mockMatchMedia(inicial: boolean) {
  const estado = { matches: inicial, listeners: [] as Listener[] };
  const original = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return estado.matches;
    },
    media: query,
    addEventListener: (_: string, fn: Listener) => estado.listeners.push(fn),
    removeEventListener: (_: string, fn: Listener) => {
      estado.listeners = estado.listeners.filter((l) => l !== fn);
    },
  })) as unknown as typeof window.matchMedia;
  return {
    mudar(valor: boolean) {
      estado.matches = valor;
      estado.listeners.forEach((l) => l());
    },
    restaurar() {
      window.matchMedia = original;
    },
  };
}

let restaurar = () => {};
afterEach(() => restaurar());

function Sonda({ renders }: { renders: boolean[] }) {
  renders.push(useIsMobile());
  return null;
}

describe('useIsMobile (N-009)', () => {
  it('no celular o PRIMEIRO render já é mobile', () => {
    const mm = mockMatchMedia(true);
    restaurar = mm.restaurar;
    const renders: boolean[] = [];
    render(<Sonda renders={renders} />);
    expect(renders[0]).toBe(true);
    expect(renders.every(Boolean)).toBe(true);
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 767px)');
  });

  it('no desktop o primeiro render é desktop', () => {
    const mm = mockMatchMedia(false);
    restaurar = mm.restaurar;
    const renders: boolean[] = [];
    render(<Sonda renders={renders} />);
    expect(renders[0]).toBe(false);
  });

  it('acompanha a troca de viewport pelo listener', () => {
    const mm = mockMatchMedia(false);
    restaurar = mm.restaurar;
    const renders: boolean[] = [];
    render(<Sonda renders={renders} />);
    act(() => mm.mudar(true));
    expect(renders[renders.length - 1]).toBe(true);
    act(() => mm.mudar(false));
    expect(renders[renders.length - 1]).toBe(false);
  });
});
