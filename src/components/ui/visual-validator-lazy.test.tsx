/**
 * E-068 - o ux-validator (que arrasta html2canvas) não entra no grafo estático
 * de PageHeader: o módulo só é carregado sob demanda e só em DEV.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ carregado: 0 }));

vi.mock('@/components/ui/ux-validator', () => {
  mocks.carregado += 1;
  return { VisualValidator: () => <p>validador-visual</p> };
});
vi.mock('@/components/empresa/EmpresaScopeBar', () => ({ EmpresaScopeBar: () => null }));

async function renderPageHeader(dev: boolean) {
  vi.stubEnv('DEV', dev);
  vi.resetModules();
  mocks.carregado = 0;
  const { PageHeader } = await import('@/components/layout/PageHeader');
  render(<PageHeader title="Contas a Pagar" showUxValidator />);
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('LazyVisualValidator', () => {
  it('em produção o PageHeader não carrega o ux-validator', async () => {
    await renderPageHeader(false);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 0));
    expect(mocks.carregado).toBe(0);
    expect(screen.queryByText('validador-visual')).toBeNull();
  });

  it('em DEV o validador carrega sob demanda e aparece', async () => {
    await renderPageHeader(true);
    expect(await screen.findByText('validador-visual')).toBeInTheDocument();
    expect(mocks.carregado).toBe(1);
  });
});
