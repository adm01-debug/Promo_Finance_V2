/**
 * N-060 — slot canônico de Voltar no PageHeader: com showBack, o BackButton
 * aparece antes do ícone do título; sem ele, nada muda.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Target } from 'lucide-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PageHeader } from '../PageHeader';

vi.mock('@/components/empresa/EmpresaScopeBar', () => ({ EmpresaScopeBar: () => null }));
vi.mock('@/components/ui/ux-validator', () => ({ VisualValidator: () => null }));

function renderHeader(showBack?: boolean) {
  return render(
    <MemoryRouter initialEntries={['/tributario/calculadora']}>
      <TooltipProvider>
        <PageHeader title="Calculadora Tributária" icon={Target} showBack={showBack} />
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('PageHeader · showBack', () => {
  it('renderiza o Voltar antes do ícone e do título', () => {
    renderHeader(true);
    const voltar = screen.getByRole('button', { name: 'Voltar para Tributário' });
    const titulo = screen.getByRole('heading', { level: 1 });
    expect(voltar.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('sem showBack não renderiza Voltar', () => {
    renderHeader();
    expect(screen.queryByRole('button', { name: /voltar/i })).not.toBeInTheDocument();
  });
});
