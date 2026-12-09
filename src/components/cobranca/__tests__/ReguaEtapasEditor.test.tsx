import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// jsdom não implementa captura de ponteiro nem rolagem, exigidas pelos selects do Radix.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

const estado = vi.hoisted(() => ({
  admin: true,
  empresa: 'e1' as string | null,
  reguas: [] as unknown[],
  templates: [] as unknown[],
  etapas: [] as unknown[],
  criar: vi.fn(),
  atualizar: vi.fn(),
  excluir: vi.fn(),
  reordenar: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ currentEmpresaId: estado.empresa, isAdmin: estado.admin }),
}));

vi.mock('@/hooks/useReguaCobranca', () => ({
  useReguaCobranca: () => ({ data: estado.reguas, isLoading: false }),
  useTemplatesCobranca: () => ({ data: estado.templates }),
}));

vi.mock('@/hooks/useReguaEtapas', () => ({
  useEtapasRegua: () => ({ data: estado.etapas, isLoading: false, isError: false }),
  useCriarEtapaRegua: () => ({ mutate: estado.criar, isPending: false }),
  useAtualizarEtapaRegua: () => ({ mutate: estado.atualizar, isPending: false }),
  useExcluirEtapaRegua: () => ({ mutate: estado.excluir, isPending: false }),
  useReordenarEtapasRegua: () => ({ mutate: estado.reordenar, isPending: false }),
  useContasParaSimulacao: () => ({ data: [], isLoading: false, isError: false }),
  useHistoricoReguaEtapas: () => ({
    data: [
      {
        id: 'h1',
        conta_receber_id: 'c1',
        evento: 'regua_etapa_simulada',
        canal: 'email',
        destinatario: 'a@acme.com',
        mensagem: 'Olá ACME, sua fatura venceu.',
        metadata: { dias_offset: 3 },
        created_at: '2026-12-09T12:00:00Z',
      },
    ],
    isLoading: false,
    isError: false,
  }),
  useSimularEtapaRegua: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { ReguaEtapasEditor } from '../ReguaEtapasEditor';

const templates = [
  { id: 't1', nome: 'Lembrete amigável', canal: 'email', ativo: true, assunto: null, corpo: 'x' },
  { id: 't2', nome: 'Cobrança firme', canal: 'whatsapp', ativo: true, assunto: null, corpo: 'y' },
];

const etapas = [
  { id: 'a', regua_id: 'r1', template_id: 't1', dias_offset: 1, ordem: 1, ativo: true },
  { id: 'b', regua_id: 'r1', template_id: 't1', dias_offset: 3, ordem: 2, ativo: true },
  { id: 'c', regua_id: 'r1', template_id: 't2', dias_offset: 7, ordem: 3, ativo: false },
];

describe('ReguaEtapasEditor', () => {
  beforeEach(() => {
    estado.admin = true;
    estado.empresa = 'e1';
    estado.reguas = [{ id: 'r1', nome: 'Régua Padrão', ativo: true }];
    estado.templates = templates;
    estado.etapas = etapas;
    estado.criar.mockReset();
    estado.atualizar.mockReset();
    estado.excluir.mockReset();
    estado.reordenar.mockReset();
  });

  it('lista as etapas com deslocamento, template e canal', () => {
    render(<ReguaEtapasEditor />);
    expect(screen.getAllByText('1 dia depois').length).toBeGreaterThan(0);
    expect(screen.getAllByText('3 dias depois').length).toBeGreaterThan(0);
    expect(screen.getAllByText('7 dias depois').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Lembrete amigável/).length).toBeGreaterThanOrEqual(2);
  });

  it('mostra a linha do tempo e o histórico', () => {
    render(<ReguaEtapasEditor />);
    const linha = screen.getByRole('list', { name: 'Linha do tempo da régua' });
    expect(within(linha).getAllByRole('listitem')).toHaveLength(3);
    expect(within(linha).getByText('inativa')).toBeInTheDocument();
    expect(screen.getByText('Olá ACME, sua fatura venceu.')).toBeInTheDocument();
  });

  it('ativa/desativa a etapa pelo switch', async () => {
    render(<ReguaEtapasEditor />);
    await userEvent.click(screen.getByRole('switch', { name: 'Ativar etapa 3' }));
    expect(estado.atualizar).toHaveBeenCalledWith({ id: 'c', ativo: true });
  });

  it('reordena com os botões e desabilita as pontas', async () => {
    render(<ReguaEtapasEditor />);
    const sobem = screen.getAllByRole('button', { name: 'Mover para cima' });
    expect(sobem[0]).toBeDisabled();
    await userEvent.click(sobem[1]);
    expect(estado.reordenar).toHaveBeenCalledWith([
      { id: 'b', ordem: 1 },
      { id: 'a', ordem: 2 },
    ]);
  });

  it('não deixa salvar sem template nem com deslocamento repetido no mesmo canal', async () => {
    render(<ReguaEtapasEditor />);
    await userEvent.click(screen.getByRole('button', { name: /Nova etapa/ }));
    const salvar = screen.getByRole('button', { name: 'Salvar etapa' });
    expect(salvar).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha o template');

    await userEvent.type(screen.getByLabelText('Dias em relação ao vencimento'), '3');
    await userEvent.click(screen.getByRole('combobox', { name: 'Template de mensagem' }));
    await userEvent.click(await screen.findByRole('option', { name: /Lembrete amigável/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Já existe etapa ativa em "3 dias depois"');
    expect(salvar).toBeDisabled();
    expect(estado.criar).not.toHaveBeenCalled();
  });

  it('cria a etapa válida com a próxima ordem', async () => {
    render(<ReguaEtapasEditor />);
    await userEvent.click(screen.getByRole('button', { name: /Nova etapa/ }));
    await userEvent.type(screen.getByLabelText('Dias em relação ao vencimento'), '-3');
    await userEvent.click(screen.getByRole('combobox', { name: 'Template de mensagem' }));
    await userEvent.click(await screen.findByRole('option', { name: /Cobrança firme/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar etapa' }));
    expect(estado.criar).toHaveBeenCalledWith(
      { regua_id: 'r1', template_id: 't2', dias_offset: -3, ordem: 4, ativo: true },
      expect.any(Object)
    );
  });

  it('para quem não é admin esconde edição e mantém a simulação', () => {
    estado.admin = false;
    render(<ReguaEtapasEditor />);
    expect(screen.queryByRole('button', { name: /Nova etapa/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar etapa' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Simular disparo/ })).toHaveLength(3);
    expect(screen.getByRole('switch', { name: 'Ativar etapa 1' })).toBeDisabled();
  });

  it('sem empresa selecionada pede a seleção', () => {
    estado.empresa = null;
    render(<ReguaEtapasEditor />);
    expect(screen.getByText(/Selecione uma empresa/)).toBeInTheDocument();
  });

  it('estado vazio quando a régua não tem etapas', () => {
    estado.etapas = [];
    render(<ReguaEtapasEditor />);
    expect(screen.getByText(/ainda não tem etapas/)).toBeInTheDocument();
  });
});
