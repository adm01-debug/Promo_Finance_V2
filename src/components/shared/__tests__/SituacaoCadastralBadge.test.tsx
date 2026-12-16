import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SituacaoCadastralBadge } from '../SituacaoCadastralBadge';
import { descreverSituacao } from '../situacao-cadastral.utils';

describe('SituacaoCadastralBadge', () => {
  it('mostra rótulo legível para as situações da Receita', () => {
    expect(descreverSituacao('Ativa').rotulo).toBe('Ativa');
    expect(descreverSituacao('BAIXADA').rotulo).toBe('Baixada');
    expect(descreverSituacao('Inapta').rotulo).toBe('Inapta');
  });

  it('classifica ATIVA como regular e BAIXADA como encerrada', () => {
    expect(descreverSituacao('ativa').grupo).toBe('regular');
    expect(descreverSituacao('Nula').grupo).toBe('encerrada');
    expect(descreverSituacao('Suspensa').grupo).toBe('irregular');
  });

  it('situação ausente não vira badge verde', () => {
    const estilo = descreverSituacao(null);
    expect(estilo.grupo).toBe('desconhecida');
    expect(estilo.rotulo).toBe('Não consultada');
  });

  it('renderiza o rótulo da situação', () => {
    render(<SituacaoCadastralBadge situacao="Ativa" />);
    expect(screen.getByText('Ativa')).toBeTruthy();
  });

  it('com data de consulta o badge expõe o detalhe da consulta', () => {
    render(
      <TooltipProvider>
        <SituacaoCadastralBadge
          situacao="Ativa"
          consultadoEm="2026-12-14T10:00:00Z"
          origem="cache"
        />
      </TooltipProvider>
    );
    expect(screen.getByText('Ativa')).toBeTruthy();
    expect(screen.getByText('Ativa').closest('span[title]')).toBeTruthy();
  });
});
