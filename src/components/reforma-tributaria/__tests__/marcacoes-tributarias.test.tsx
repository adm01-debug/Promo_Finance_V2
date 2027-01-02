/**
 * E155 / E015 — resolver achado e justificar divergência ficam gravados, e a tela
 * relê o que foi gravado depois de recarregar (montar de novo).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditoriaCompliancePanel } from '../AuditoriaCompliancePanel';
import { ConciliacaoTributariaPanel } from '../ConciliacaoTributariaPanel';

const banco = vi.hoisted(() => ({
  trilha: [] as { dados: Record<string, string>; marcado_em: string }[],
  falhaGravacao: false,
  papel: 'financeiro',
  rpc: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

const hoje = new Date();
const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-01`;
const nota = {
  id: 'nf1',
  empresa_id: 'empresa-1',
  numero: '10',
  data_emissao: dia,
  valor_total: 500,
  valor_icms: 0,
  v_bc_ibscbs: 1000,
  v_cbs: 0,
  v_ibs: 0,
};

vi.mock('@/integrations/supabase/client', () => {
  const consulta = (linhas: unknown[]) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'gte', 'lte', 'limit']) q[m] = () => q;
    q.then = (ok: (r: unknown) => unknown) =>
      Promise.resolve({ data: linhas, error: null }).then(ok);
    return q;
  };
  return {
    supabase: {
      from: (t: string) => consulta(t === 'notas_fiscais' ? [nota] : []),
      rpc: banco.rpc,
      auth: { getUser: async () => ({ data: { user: { email: 'teste@example.com' } } }) },
    },
  };
});
vi.mock('sonner', () => ({ toast: banco.toast }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ hasRole: (papeis: string[]) => papeis.includes(banco.papel) }),
}));
vi.mock('../ConciliacaoExtratoAssistido', () => ({ ConciliacaoExtratoAssistido: () => null }));

beforeEach(() => {
  banco.trilha = [];
  banco.falhaGravacao = false;
  banco.papel = 'financeiro';
  banco.toast.success.mockClear();
  banco.toast.error.mockClear();
  banco.rpc.mockReset().mockImplementation(async (nome: string, args: any) => {
    if (nome === 'marcacoes_tributarias') return { data: banco.trilha, error: null };
    if (banco.falhaGravacao) return { error: { message: 'recusado' } };
    banco.trilha.push({ dados: args._detalhes.novo, marcado_em: new Date().toISOString() });
    return { error: null };
  });
});

function montar(painel: React.ReactElement) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={cliente}>{painel}</QueryClientProvider>);
}

const gravacoes = () => banco.rpc.mock.calls.filter(([n]) => n === 'registrar_auditoria_config');

async function auditar() {
  const tela = montar(<AuditoriaCompliancePanel empresaId="empresa-1" />);
  // Os dados chegam pela consulta; repete até o achado aparecer.
  await waitFor(() => {
    fireEvent.click(screen.getByRole('button', { name: /Executar Auditoria/ }));
    expect(screen.getByText('NF-e sem tributos calculados')).toBeInTheDocument();
  });
  fireEvent.click(screen.getByRole('button', { name: /NF-e sem tributos calculados/ }));
  return tela;
}

async function conciliar() {
  const tela = montar(<ConciliacaoTributariaPanel empresaId="empresa-1" />);
  await waitFor(() => {
    fireEvent.click(screen.getByRole('button', { name: /Executar/ }));
    expect(screen.getByText('Tributos divergentes na NF-e 10')).toBeInTheDocument();
  });
  return tela;
}

describe('resolver achado', () => {
  const botao = () => screen.queryByRole('button', { name: 'Marcar como resolvido' });

  it('grava na trilha da empresa e continua resolvido ao montar de novo', async () => {
    const tela = await auditar();
    fireEvent.click(botao()!);
    await waitFor(() => expect(screen.getByText('Resolvido')).toBeInTheDocument());

    expect(gravacoes()).toHaveLength(1);
    expect(gravacoes()[0][1]).toMatchObject({
      _tipo_acao: 'achado_auditoria_resolvido',
      _empresa_id: 'empresa-1',
      _detalhes: { novo: { achado_id: 'nf-sem-tributos-nf1' } },
    });

    tela.unmount();
    await auditar();
    expect(screen.getByText('Resolvido')).toBeInTheDocument();
    expect(botao()).not.toBeInTheDocument();
  });

  it('falha na gravação não vira sucesso', async () => {
    banco.falhaGravacao = true;
    await auditar();
    banco.toast.success.mockClear();
    fireEvent.click(botao()!);

    await waitFor(() => expect(banco.toast.error).toHaveBeenCalled());
    expect(banco.toast.success).not.toHaveBeenCalled();
    expect(botao()).toBeInTheDocument();
  });

  it('somente leitura não vê o botão', async () => {
    banco.papel = 'visualizador';
    await auditar();
    expect(botao()).not.toBeInTheDocument();
  });
});

describe('justificar divergência', () => {
  it('tem botão, grava e continua justificada ao montar de novo', async () => {
    const tela = await conciliar();
    fireEvent.click(screen.getByRole('button', { name: 'Justificar' }));
    fireEvent.change(screen.getByLabelText('Justificativa do documento 10'), {
      target: { value: 'Nota de remessa' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gravar' }));
    await waitFor(() => expect(screen.getByText('Justificada')).toBeInTheDocument());
    expect(gravacoes()).toHaveLength(1);

    tela.unmount();
    await conciliar();
    expect(screen.getByText('Justificada')).toBeInTheDocument();
    expect(screen.getByText('Nota de remessa')).toBeInTheDocument();
  });

  it('somente leitura não vê o botão', async () => {
    banco.papel = 'visualizador';
    await conciliar();
    expect(screen.queryByRole('button', { name: 'Justificar' })).not.toBeInTheDocument();
  });
});
