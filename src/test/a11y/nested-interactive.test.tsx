/**
 * E-095 (revisão): um contêiner role=button não pode ter outro controle dentro
 * (axe "nested-interactive": os filhos viram apresentacionais e o Tab para duas
 * vezes). Onde o card/linha já tinha um botão, o contêiner fica só com o clique
 * de mouse (role=presentation) e o botão interno é o caminho do teclado.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { ContabilidadeHome } from '@/pages/ContabilidadeHome';
import { ExpertHistoryPanel } from '@/components/expert/ExpertHistoryPanel';
import { FileUpload } from '@/components/ui/file-upload';

expect.extend(axeMatchers as never);

const regras = {
  runOnly: { type: 'rule' as const, values: ['nested-interactive'] },
};

describe('sem controle interativo aninhado (E-095)', () => {
  it('ContabilidadeHome: um botão por card, sem role=button no Card, e ele abre a aba', async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <ContabilidadeHome onSelect={onSelect} ecfPendente={false} ano={2025} empresaSelecionada />
    );

    expect(await axe(container, regras)).toHaveNoViolations();
    const botoes = screen.getAllByRole('button');
    expect(botoes.every((b) => b.tagName === 'BUTTON')).toBe(true);

    fireEvent.click(botoes[0]);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('ExpertHistoryPanel: título e "Excluir" são botões irmãos', async () => {
    const conv = {
      id: 'c1',
      titulo: 'Fechamento de março',
      resumo: null,
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    };
    const onLoad = vi.fn();
    const onDelete = vi.fn((_id: string, e: { stopPropagation: () => void }) =>
      e.stopPropagation()
    );
    const { container } = render(
      <ExpertHistoryPanel
        show
        onClose={vi.fn()}
        conversations={[conv]}
        filteredConversations={[conv]}
        loadingConversations={false}
        currentConversationId={null}
        searchQuery=""
        dateFilter="all"
        onSearchChange={vi.fn()}
        onDateFilterChange={vi.fn()}
        onLoadConversation={onLoad}
        onDeleteConversation={onDelete}
      />
    );

    expect(await axe(container, regras)).toHaveNoViolations();
    fireEvent.click(screen.getByRole('button', { name: 'Fechamento de março' }));
    expect(onLoad).toHaveBeenCalledWith('c1');

    fireEvent.click(screen.getByRole('button', { name: 'Excluir conversa' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('FileUpload: a área de soltar é o único controle (input de arquivo fora do Tab)', async () => {
    const { container } = render(<FileUpload placeholder="Solte o arquivo aqui" />);

    expect(await axe(container, regras)).toHaveNoViolations();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const clique = vi.spyOn(input, 'click');
    fireEvent.keyDown(screen.getByRole('button', { name: /Solte o arquivo aqui/ }), {
      key: 'Enter',
    });
    expect(clique).toHaveBeenCalled();
  });
});
