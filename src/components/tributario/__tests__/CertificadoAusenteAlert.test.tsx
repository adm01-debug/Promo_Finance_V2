import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CertificadoAusenteAlert } from '../CertificadoAusenteAlert';

const mocks = vi.hoisted(() => ({
  status: { temCertificadoAtivo: false, verificado: false },
}));

vi.mock('@/hooks/useCertificadoAtivo', () => ({
  useCertificadoAtivo: () => mocks.status,
}));

function renderizar() {
  return render(
    <MemoryRouter>
      <CertificadoAusenteAlert />
    </MemoryRouter>
  );
}

describe('CertificadoAusenteAlert', () => {
  beforeEach(() => {
    mocks.status = { temCertificadoAtivo: false, verificado: false };
  });

  it('não avisa antes de verificar (evita alarme falso no carregamento)', () => {
    const { container } = renderizar();
    expect(container).toBeEmptyDOMElement();
  });

  it('não avisa quando existe certificado ativo', () => {
    mocks.status = { temCertificadoAtivo: true, verificado: true };
    const { container } = renderizar();
    expect(container).toBeEmptyDOMElement();
  });

  it('avisa e aponta a tela de certificados quando não há nenhum ativo', () => {
    mocks.status = { temCertificadoAtivo: false, verificado: true };
    renderizar();
    expect(screen.getByText('Sem certificado digital ativo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Certificados digitais/ })).toHaveAttribute(
      'href',
      '/tributario/certificados-digitais'
    );
  });
});
