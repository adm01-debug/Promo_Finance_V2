import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tabs } from '@/components/ui/tabs';
import type { RegraCreditoRow } from '@/lib/tributario/elisao/regras-creditos-schema';

const { mocks, auth } = vi.hoisted(() => ({
  mocks: {
    lista: { data: [] as unknown[], isLoading: false, isError: false, refetch: vi.fn() },
    ativas: [] as unknown[],
    criar: { mutate: vi.fn(), isPending: false },
    atualizar: { mutate: vi.fn(), isPending: false },
    alternarAtivo: { mutate: vi.fn(), isPending: false },
    aplicar: { mutate: vi.fn(), isPending: false },
  },
  auth: { isAdminGlobal: true },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useRegrasCreditosElisao', () => ({
  useRegrasCreditosElisao: () => mocks,
  useAplicarRegraCreditoElisao: () => mocks.aplicar,
}));

import { RegrasCreditosTab } from '../regras-creditos/RegrasCreditosTab';
import { RegraAplicadaCredito } from '../regras-creditos/RegraAplicadaCredito';

const regra = (o: Partial<RegraCreditoRow> = {}): RegraCreditoRow => ({
  id: 'r1',
  codigo: 'CRD-PIS-COFINS-INS',
  nome: 'Crédito PIS/COFINS sobre Insumos',
  descricao: null,
  ncm: '39235000',
  ncm_prefixo: null,
  cst_csosn: '50',
  metodologia: 'Regime não-cumulativo',
  fundamento_legal: 'Lei 10.637/02',
  base_legal: null,
  aliquota: 9.25,
  tipo_credito: 'PIS_COFINS',
  ativo: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...o,
});

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdminGlobal = true;
  mocks.lista.isLoading = false;
  mocks.lista.isError = false;
  mocks.lista.data = [
    regra(),
    regra({
      id: 'r2',
      codigo: 'CRD-ICMS-ST',
      nome: 'Crédito de ICMS sobre ST',
      ncm: '00000000',
      cst_csosn: '60',
      aliquota: 18,
      tipo_credito: 'ICMS',
      ativo: false,
    }),
  ];
  mocks.ativas = [regra()];
});

const montar = () =>
  render(
    <Tabs defaultValue="regras-credito">
      <RegrasCreditosTab />
    </Tabs>
  );

describe('RegrasCreditosTab', () => {
  it('lista as regras com NCM, CST, alíquota e status', () => {
    montar();
    expect(screen.getByText('CRD-PIS-COFINS-INS')).toBeInTheDocument();
    expect(screen.getByText('3923.50.00')).toBeInTheDocument();
    expect(screen.getByText('Qualquer NCM')).toBeInTheDocument();
    expect(screen.getByText('9,25%')).toBeInTheDocument();
    expect(screen.getByText('Ativa')).toBeInTheDocument();
    expect(screen.getByText('Inativa')).toBeInTheDocument();
  });

  it('busca filtra a lista', async () => {
    montar();
    await userEvent.type(screen.getByLabelText('Buscar regra de crédito'), 'icms');
    expect(screen.queryByText('CRD-PIS-COFINS-INS')).not.toBeInTheDocument();
    expect(screen.getByText('CRD-ICMS-ST')).toBeInTheDocument();
  });

  it('mostra estado de carregamento, erro e vazio', () => {
    mocks.lista.isLoading = true;
    const { unmount } = montar();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
    unmount();

    mocks.lista.isLoading = false;
    mocks.lista.isError = true;
    const r2 = montar();
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar');
    r2.unmount();

    mocks.lista.isError = false;
    mocks.lista.data = [];
    montar();
    expect(screen.getByText('Nenhuma regra de crédito cadastrada.')).toBeInTheDocument();
  });

  it('administrador ativa/desativa pela linha', async () => {
    montar();
    await userEvent.click(screen.getByLabelText('Desativar Crédito PIS/COFINS sobre Insumos'));
    expect(mocks.alternarAtivo.mutate).toHaveBeenCalledWith({ id: 'r1', ativo: false });
    await userEvent.click(screen.getByLabelText('Ativar Crédito de ICMS sobre ST'));
    expect(mocks.alternarAtivo.mutate).toHaveBeenCalledWith({ id: 'r2', ativo: true });
  });

  it('não administrador não vê criar/editar/ativar', () => {
    auth.isAdminGlobal = false;
    montar();
    expect(screen.queryByText('Nova regra')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Editar /)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Desativar /)).not.toBeInTheDocument();
  });

  it('criação valida alíquota e código duplicado antes de salvar', async () => {
    montar();
    await userEvent.click(screen.getByText('Nova regra'));
    await userEvent.type(screen.getByLabelText('Código'), 'crd-icms-st');
    await userEvent.type(screen.getByLabelText('Nome'), 'Duplicada');
    await userEvent.type(screen.getByLabelText('Alíquota (%)'), '101');
    await userEvent.click(screen.getByText('Criar regra'));
    expect(screen.getByText('Já existe uma regra com este código')).toBeInTheDocument();
    expect(screen.getByText('No máximo 100%')).toBeInTheDocument();
    expect(mocks.criar.mutate).not.toHaveBeenCalled();
  });

  it('criação válida envia o payload normalizado', async () => {
    montar();
    await userEvent.click(screen.getByText('Nova regra'));
    await userEvent.type(screen.getByLabelText('Código'), 'crd-nova');
    await userEvent.type(screen.getByLabelText('Nome'), 'Regra nova');
    await userEvent.type(screen.getByLabelText('NCM exato (opcional)'), '3923.50.00');
    await userEvent.type(screen.getByLabelText('Alíquota (%)'), '9,25');
    await userEvent.click(screen.getByText('Criar regra'));
    expect(mocks.criar.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.criar.mutate.mock.calls[0]?.[0]).toMatchObject({
      codigo: 'CRD-NOVA',
      nome: 'Regra nova',
      ncm: '39235000',
      aliquota: 9.25,
      ativo: true,
    });
  });
});

describe('RegraAplicadaCredito', () => {
  const credito = {
    id: 'c1',
    empresa_id: 'emp-do-credito',
    ncm: '3923.50.00',
    cst_csosn: '50',
    valor_base: 2000,
    status_aprovacao: 'pendente',
    regra_id: null as string | null,
    regra: null,
  };

  it('sugere a regra do catálogo e aplica registrando regra, metodologia e valor', async () => {
    render(<RegraAplicadaCredito credito={credito} />);
    expect(screen.getByText('Nenhuma regra registrada neste crédito.')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Aplicar regra'));
    expect(mocks.aplicar.mutate).toHaveBeenCalledWith({
      id: 'c1',
      empresaId: 'emp-do-credito',
      aplicacao: {
        regra_id: 'r1',
        metodologia_aplicada: 'Regime não-cumulativo',
        valor_credito_calculado: 185,
        especificidade: 'ncm_exato',
      },
    });
  });

  it('mostra a regra já registrada e não sugere de novo a mesma', () => {
    render(
      <RegraAplicadaCredito
        credito={{
          ...credito,
          regra_id: 'r1',
          regra: { codigo: 'CRD-PIS-COFINS-INS', nome: 'Crédito PIS/COFINS sobre Insumos' },
        }}
      />
    );
    expect(
      screen.getByText(/Regra: CRD-PIS-COFINS-INS — Crédito PIS\/COFINS sobre Insumos/)
    ).toBeInTheDocument();
    expect(screen.queryByText('Aplicar regra')).not.toBeInTheDocument();
  });

  it('crédito já decidido não oferece nova aplicação', () => {
    render(<RegraAplicadaCredito credito={{ ...credito, status_aprovacao: 'aprovado' }} />);
    expect(screen.queryByText('Aplicar regra')).not.toBeInTheDocument();
  });
});
