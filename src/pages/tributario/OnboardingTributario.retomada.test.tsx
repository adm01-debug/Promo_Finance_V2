/**
 * N-121 - retomar o onboarding tributário nunca cai em tela vazia: o
 * resultado do CNPJá vai no rascunho e, se faltar (rascunho antigo), a tela
 * volta ao passo 1 com o CNPJ preenchido e refaz a consulta.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CnpjaData } from '@/hooks/useCnpjaLookup';
import { passoComApoio } from './OnboardingTributario.helpers';

const DRAFT_KEY_LEGADO = 'tributario:onboarding:draft';
const USER_A = 'user-a';
const USER_B = 'user-b';
const chave = (userId: string) => `tributario:onboarding:draft:${userId}`;

const cnpjData: CnpjaData = {
  cnpj: '11222333000181',
  razaoSocial: 'ACME LTDA',
  nomeFantasia: 'ACME',
  situacaoCadastral: 'Ativa',
  dataAbertura: null,
  capitalSocial: null,
  naturezaJuridica: null,
  porte: null,
  regimeAtual: 'simples',
  simplesOptante: true,
  meiOptante: false,
  cnaePrincipal: { codigo: '6201-5/01', descricao: 'Software' },
  cnaesSecundarios: [],
  endereco: {
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: 'São Paulo',
    uf: 'SP',
    cep: '',
  },
  raw: null,
};

const mocks = vi.hoisted(() => ({ mutateAsync: vi.fn(), usuarioId: { atual: 'user-a' } }));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: mocks.usuarioId.atual } }),
}));

vi.mock('@/hooks/useCnpjaLookup', () => ({
  useCnpjaLookup: () => ({ mutateAsync: mocks.mutateAsync, isPending: false }),
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => ({ data: [] }),
  useCriarEmpresa: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useCnaes', () => ({
  useResolucaoCnae: () => ({ registro: null, naoCatalogado: false, carregando: false }),
}));
vi.mock('@/components/empresas/CnaeCatalogoInfo', () => ({ CnaeCatalogoInfo: () => null }));
vi.mock('@/components/tributario/onboarding/StepConvidarContador', () => ({
  StepConvidarContador: () => <p>passo contador</p>,
}));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import OnboardingTributario from './OnboardingTributario';

function renderPagina() {
  return render(
    <MemoryRouter>
      <OnboardingTributario />
    </MemoryRouter>
  );
}

// src/test/setup.ts troca localStorage por vi.fn() sem estado: aqui ele
// precisa guardar o rascunho de verdade.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.mocked(localStorage.getItem).mockImplementation((k) => store.get(k) ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k, v) => void store.set(k, String(v)));
  vi.mocked(localStorage.removeItem).mockImplementation((k) => void store.delete(k));
  mocks.mutateAsync.mockReset();
  mocks.usuarioId.atual = USER_A;
});

describe('passoComApoio', () => {
  it('recua para o passo que tem dado de apoio', () => {
    expect(passoComApoio(2, false, false)).toBe(1);
    expect(passoComApoio(2, true, false)).toBe(2);
    expect(passoComApoio(3, true, false)).toBe(2);
    expect(passoComApoio(4, false, false)).toBe(1);
    expect(passoComApoio(4, false, true)).toBe(4);
    expect(passoComApoio(1, false, false)).toBe(1);
  });
});

describe('OnboardingTributario - retomada do rascunho (N-121)', () => {
  it('rascunho no passo 2 com cnpjData salvo retoma direto no passo 2', () => {
    localStorage.setItem(
      chave(USER_A),
      JSON.stringify({
        step: 2,
        cnpjInput: '11.222.333/0001-81',
        empresaSelecionadaId: '',
        cnpjData,
      })
    );
    renderPagina();
    expect(screen.getByText('2. Confirmar empresa')).toBeInTheDocument();
    expect(screen.getByText('ACME LTDA')).toBeInTheDocument();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it('rascunho antigo (sem cnpjData) volta ao passo 1 com CNPJ e refaz a busca', async () => {
    let resolver: (v: unknown) => void = () => {};
    mocks.mutateAsync.mockReturnValue(new Promise((r) => (resolver = r)));
    localStorage.setItem(
      chave(USER_A),
      JSON.stringify({ step: 2, cnpjInput: '11.222.333/0001-81', empresaSelecionadaId: '' })
    );
    renderPagina();

    // Nunca a área vazia: mostra o passo 1 com o CNPJ já preenchido.
    expect(screen.getByText('1. Buscar CNPJ')).toBeInTheDocument();
    expect(screen.getByLabelText('CNPJ')).toHaveValue('11.222.333/0001-81');
    expect(mocks.mutateAsync).toHaveBeenCalledWith('11.222.333/0001-81');

    // Consulta volta: retoma o passo salvo, agora com dado.
    resolver({ data: cnpjData, cached: true });
    await waitFor(() => expect(screen.getByText('2. Confirmar empresa')).toBeInTheDocument());
    const salvo = JSON.parse(localStorage.getItem(chave(USER_A)) ?? '{}');
    expect(salvo.step).toBe(2);
    expect(salvo.cnpjData.cnpj).toBe('11222333000181');
  });

  it('passo 4 sem empresa no rascunho não renderiza o passo do contador vazio', () => {
    localStorage.setItem(
      chave(USER_A),
      JSON.stringify({ step: 4, cnpjInput: '', empresaSelecionadaId: '' })
    );
    renderPagina();
    expect(screen.getByText('1. Buscar CNPJ')).toBeInTheDocument();
    expect(screen.queryByText('passo contador')).not.toBeInTheDocument();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  describe('chave por usuário (N-137)', () => {
    const rascunhoPasso2 = JSON.stringify({
      step: 2,
      cnpjInput: '11.222.333/0001-81',
      empresaSelecionadaId: '',
      cnpjData,
    });

    it('rascunho de um usuário não é oferecido a outro no mesmo navegador', () => {
      localStorage.setItem(chave(USER_A), rascunhoPasso2);
      mocks.usuarioId.atual = USER_B;
      renderPagina();

      // B começa do zero: não vê o CNPJ nem a razão social que A consultou.
      expect(screen.getByText('1. Buscar CNPJ')).toBeInTheDocument();
      expect(screen.getByLabelText('CNPJ')).toHaveValue('');
      expect(screen.queryByText('ACME LTDA')).not.toBeInTheDocument();
      // E o rascunho de A continua intacto.
      expect(localStorage.getItem(chave(USER_A))).toBe(rascunhoPasso2);
    });

    it('rascunho da chave antiga é migrado para o usuário atual e a chave sem dono sai', () => {
      localStorage.setItem(DRAFT_KEY_LEGADO, rascunhoPasso2);
      renderPagina();

      expect(screen.getByText('2. Confirmar empresa')).toBeInTheDocument();
      expect(localStorage.getItem(DRAFT_KEY_LEGADO)).toBeNull();
      const migrado = JSON.parse(localStorage.getItem(chave(USER_A)) ?? '{}');
      expect(migrado.cnpjInput).toBe('11.222.333/0001-81');
      expect(migrado.cnpjData.cnpj).toBe('11222333000181');
    });

    it('chave antiga migrada uma vez não reaparece para o proximo usuario', () => {
      localStorage.setItem(DRAFT_KEY_LEGADO, rascunhoPasso2);
      renderPagina();
      expect(localStorage.getItem(DRAFT_KEY_LEGADO)).toBeNull();

      mocks.usuarioId.atual = USER_B;
      renderPagina();
      expect(screen.getAllByText('1. Buscar CNPJ').length).toBeGreaterThan(0);
      expect(localStorage.getItem(chave(USER_B))).not.toBe(rascunhoPasso2);
    });
  });
});
