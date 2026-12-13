import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tabs } from '@/components/ui/tabs';
import type { EstrategiaRow } from '../catalogo/catalogo-schema';

const { mocks, auth } = vi.hoisted(() => ({
  mocks: {
    lista: { data: [] as unknown[], isLoading: false, isError: false, refetch: vi.fn() },
    criar: { mutate: vi.fn(), isPending: false },
    atualizar: { mutate: vi.fn(), isPending: false },
    alternarAtivo: { mutate: vi.fn(), isPending: false },
    excluir: { mutate: vi.fn(), isPending: false },
  },
  auth: { isAdminGlobal: true },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useEstrategiasElisaoCatalogoAdmin', () => ({
  useEstrategiasElisaoCatalogoAdmin: () => mocks,
}));

import { CatalogoEstrategiasTab } from '../catalogo/CatalogoEstrategiasTab';

// jsdom não implementa as APIs de ponteiro que o Radix Select usa para abrir o menu.
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  releasePointerCapture: () => {},
  scrollIntoView: () => {},
});

const linha = (o: Partial<EstrategiaRow> = {}): EstrategiaRow => ({
  id: 'id-1',
  codigo: 'JCP',
  nome: 'Juros sobre Capital Próprio',
  categoria: 'SOCIETARIO',
  descricao: 'Pagamento de JCP aos sócios',
  regimes_aplicaveis: ['REAL'],
  economia_estimada_percentual: 0.19,
  risco: 'BAIXO',
  base_legal: 'Lei 9.249/95 art. 9º',
  requisitos: { prazo_meses: 6, criterios: { receita_minima: 5000000 } },
  ativo: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...o,
});

const montar = () =>
  render(
    <Tabs defaultValue="catalogo">
      <CatalogoEstrategiasTab />
    </Tabs>
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdminGlobal = true;
  mocks.lista.data = [
    linha(),
    linha({
      id: 'id-2',
      codigo: 'LEI_BEM',
      nome: 'Lei do Bem',
      ativo: false,
      risco: 'MEDIO',
      economia_estimada_percentual: 0.2,
    }),
  ];
  mocks.lista.isLoading = false;
  mocks.lista.isError = false;
});

describe('CatalogoEstrategiasTab', () => {
  it('lista as estratégias com risco, economia e status', () => {
    montar();
    expect(screen.getByText('Juros sobre Capital Próprio')).toBeInTheDocument();
    expect(screen.getByText('Lei do Bem')).toBeInTheDocument();
    expect(screen.getByText('19%')).toBeInTheDocument();
    expect(screen.getByText('Inativa')).toBeInTheDocument();
  });

  it('mostra a cobertura do motor: quantas estratégias ele avalia sozinho', () => {
    mocks.lista.data = [
      linha(),
      linha({ id: 'id-9', codigo: 'FORA_DO_MOTOR', nome: 'Depende de análise manual' }),
    ];
    montar();
    const valorDoCard = (titulo: string) =>
      within(screen.getByText(titulo).closest('div')!.parentElement as HTMLElement).getByText(
        /^\d+$/
      ).textContent;
    expect(valorDoCard('Estratégias catalogadas')).toBe('2');
    expect(valorDoCard('Avaliadas automaticamente')).toBe('1');
    expect(valorDoCard('Exigem análise manual')).toBe('1');
  });

  it('marca em cada linha se o motor avalia sozinho ou se exige análise manual', () => {
    mocks.lista.data = [
      linha(),
      linha({ id: 'id-9', codigo: 'FORA_DO_MOTOR', nome: 'Depende de análise manual' }),
    ];
    montar();
    const linhaDo = (nome: string) => screen.getByText(nome).closest('tr') as HTMLElement;
    expect(within(linhaDo('Juros sobre Capital Próprio')).getByText('Avaliada automaticamente'));
    expect(within(linhaDo('Depende de análise manual')).getByText('Análise manual'));
  });

  it('filtra só o que exige análise manual, escondendo o que o motor cobre', async () => {
    mocks.lista.data = [
      linha(),
      linha({ id: 'id-9', codigo: 'FORA_DO_MOTOR', nome: 'Depende de análise manual' }),
    ];
    montar();
    await userEvent.click(screen.getByLabelText('Filtrar por cobertura do motor'));
    await userEvent.click(await screen.findByRole('option', { name: 'Exigem análise manual' }));
    expect(screen.getByText('Depende de análise manual')).toBeInTheDocument();
    expect(screen.queryByText('Juros sobre Capital Próprio')).not.toBeInTheDocument();
  });

  it('mostra carregando, erro com nova tentativa e vazio', async () => {
    mocks.lista.isLoading = true;
    const { unmount } = montar();
    expect(screen.getByRole('status')).toHaveTextContent(/Carregando/);
    unmount();

    mocks.lista.isLoading = false;
    mocks.lista.isError = true;
    const r2 = montar();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(mocks.lista.refetch).toHaveBeenCalled();
    r2.unmount();

    mocks.lista.isError = false;
    mocks.lista.data = [];
    montar();
    expect(screen.getByText('Nenhuma estratégia cadastrada no catálogo.')).toBeInTheDocument();
  });

  it('filtra pela busca e informa quando nada combina', async () => {
    montar();
    const busca = screen.getByLabelText('Buscar estratégia');
    await userEvent.type(busca, 'lei do bem');
    expect(screen.queryByText('Juros sobre Capital Próprio')).not.toBeInTheDocument();
    expect(screen.getByText('Lei do Bem')).toBeInTheDocument();
    await userEvent.clear(busca);
    await userEvent.type(busca, 'zzz');
    expect(screen.getByText(/Nenhuma estratégia encontrada/)).toBeInTheDocument();
  });

  it('abre o detalhe com base legal, regimes e requisitos legíveis', async () => {
    montar();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ver detalhes de Juros sobre Capital Próprio' })
    );
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText('Lei 9.249/95 art. 9º')).toBeInTheDocument();
    expect(within(dlg).getByText('Lucro Real')).toBeInTheDocument();
    expect(within(dlg).getByText('Prazo (meses)')).toBeInTheDocument();
    expect(within(dlg).getByText('Critérios · Receita minima')).toBeInTheDocument();
  });

  it('admin ativa/desativa pela linha', async () => {
    montar();
    await userEvent.click(
      screen.getByRole('button', { name: 'Desativar Juros sobre Capital Próprio' })
    );
    expect(mocks.alternarAtivo.mutate).toHaveBeenCalledWith({ id: 'id-1', ativo: false });
    await userEvent.click(screen.getByRole('button', { name: 'Ativar Lei do Bem' }));
    expect(mocks.alternarAtivo.mutate).toHaveBeenCalledWith({ id: 'id-2', ativo: true });
  });

  it('admin exclui só depois de confirmar', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Lei do Bem' }));
    const dlg = await screen.findByRole('alertdialog');
    expect(mocks.excluir.mutate).not.toHaveBeenCalled();
    await userEvent.click(within(dlg).getByRole('button', { name: 'Excluir' }));
    expect(mocks.excluir.mutate).toHaveBeenCalledWith('id-2');
  });

  it('admin cria: valida (código duplicado) e envia o payload válido', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /Nova estratégia/ }));
    const dlg = await screen.findByRole('dialog');

    await userEvent.type(within(dlg).getByLabelText('Código'), 'jcp');
    await userEvent.type(within(dlg).getByLabelText('Nome'), 'Duplicada');
    await userEvent.click(within(dlg).getByRole('checkbox', { name: 'Lucro Real' }));
    await userEvent.click(within(dlg).getByRole('button', { name: 'Criar estratégia' }));
    expect(within(dlg).getByText('Já existe uma estratégia com este código')).toBeInTheDocument();
    expect(mocks.criar.mutate).not.toHaveBeenCalled();

    const codigo = within(dlg).getByLabelText('Código');
    await userEvent.clear(codigo);
    await userEvent.type(codigo, 'NOVA');
    await userEvent.type(within(dlg).getByLabelText('Economia estimada (%)'), '12');
    await userEvent.click(within(dlg).getByRole('switch', { name: 'Ativa' }));
    await userEvent.click(within(dlg).getByRole('button', { name: 'Criar estratégia' }));
    expect(mocks.criar.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.criar.mutate.mock.calls[0][0]).toMatchObject({
      codigo: 'NOVA',
      nome: 'Duplicada',
      regimes_aplicaveis: ['REAL'],
      economia_estimada_percentual: 0.12,
      risco: 'MEDIO',
      ativo: false,
    });
  });

  it('admin edita: formulário vem preenchido e atualiza pelo id', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: 'Editar Lei do Bem' }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByLabelText('Código')).toHaveValue('LEI_BEM');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Salvar alterações' }));
    expect(mocks.atualizar.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.atualizar.mutate.mock.calls[0][0]).toMatchObject({
      id: 'id-2',
      payload: { codigo: 'LEI_BEM', risco: 'MEDIO' },
    });
  });

  it('não-admin só vê a lista e o detalhe: sem criar, editar, ativar ou excluir', () => {
    auth.isAdminGlobal = false;
    montar();
    expect(screen.getByText('Lei do Bem')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ver detalhes de Lei do Bem/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nova estratégia/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Editar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Ativar|Desativar)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Excluir/ })).not.toBeInTheDocument();
  });
});
