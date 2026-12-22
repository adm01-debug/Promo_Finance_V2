import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CopilotGlobalFloat } from '../CopilotGlobalFloat';
import { EmpresaScopeContext, type EmpresaScopeContextValue } from '@/contexts/useEmpresaScope';

// `src/test/setup.ts` troca o sessionStorage por um `vi.fn()` sem estado: sem
// este mapa de apoio o teste nao consegue provar o que foi persistido.
const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.mocked(sessionStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null);
  vi.mocked(sessionStorage.setItem).mockImplementation((k: string, v: string) => {
    store.set(k, v);
  });
  vi.mocked(sessionStorage.removeItem).mockImplementation((k: string) => {
    store.delete(k);
  });
});

const EMPRESA_A = '11111111-1111-4111-8111-111111111111';

function scopeCom(empresaId: string | null): EmpresaScopeContextValue {
  return {
    mode: 'focused',
    ids: empresaId ? [empresaId] : [],
    isConsolidated: false,
    currentEmpresaId: empresaId,
    availableEmpresas: [
      { empresa_id: EMPRESA_A, empresa: { nome_fantasia: 'Promo Brindes' } },
    ] as unknown as EmpresaScopeContextValue['availableEmpresas'],
    scopedEmpresas: [],
    isLoading: false,
    setMode: vi.fn(),
    toggleEmpresa: vi.fn(),
    setSelectedIds: vi.fn(),
    selectAll: vi.fn(),
    focusEmpresa: vi.fn(),
  };
}

function montar(path: string, scope: EmpresaScopeContextValue | null) {
  const arvore = (
    <MemoryRouter initialEntries={[path]}>
      <CopilotGlobalFloat />
    </MemoryRouter>
  );
  const resultado = render(
    scope ? (
      <EmpresaScopeContext.Provider value={scope}>{arvore}</EmpresaScopeContext.Provider>
    ) : (
      arvore
    )
  );
  return resultado;
}

/** O Sheet so monta o conteudo do painel quando aberto. */
async function abrirPainel() {
  await userEvent.click(screen.getByRole('button', { name: 'Abrir Copilot Global' }));
}

describe('CopilotGlobalFloat - N-199', () => {
  it('restaura a conversa salva ao voltar para a mesma empresa e contexto', async () => {
    const chave = `copilot_global_history_financeiro_${EMPRESA_A}_v1`;
    store.set(
      chave,
      JSON.stringify([
        { role: 'user', content: 'Resumo do dia' },
        { role: 'assistant', content: 'Saldo projetado positivo.' },
      ])
    );

    montar('/contas-pagar', scopeCom(EMPRESA_A));
    await abrirPainel();

    expect(screen.getByText('Resumo do dia')).toBeInTheDocument();
    expect(screen.getByText('Saldo projetado positivo.')).toBeInTheDocument();
  });

  it('mostra a empresa em foco no subtitulo do assistente', async () => {
    montar('/contas-pagar', scopeCom(EMPRESA_A));
    await abrirPainel();
    expect(screen.getByText(/Promo Brindes/)).toBeInTheDocument();
  });

  it('sem EmpresaScopeProvider nao quebra e usa a sessao sem empresa', async () => {
    store.set(
      'copilot_global_history_financeiro_sem-empresa_v1',
      JSON.stringify([{ role: 'user', content: 'Oi sem escopo' }])
    );

    montar('/contas-pagar', null);
    await abrirPainel();

    expect(screen.getByText('Oi sem escopo')).toBeInTheDocument();
  });

  it('guarda a conversa em sessao separada por empresa', async () => {
    store.set(
      `copilot_global_history_financeiro_${EMPRESA_A}_v1`,
      JSON.stringify([{ role: 'user', content: 'Da empresa A' }])
    );

    montar('/contas-pagar', scopeCom(null));
    await abrirPainel();

    expect(screen.queryByText('Da empresa A')).not.toBeInTheDocument();
  });
});
