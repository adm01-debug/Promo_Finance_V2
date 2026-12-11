/**
 * O painel de progresso do envio da NF-e voltou para a arvore depois de ter sido
 * tratado como "modulo sem importador com gemeo vivo" (etapa 159) e removido.
 * O gemeo citado na epoca -- sefaz-monitor/SefazStatusBanner -- mostra a saude do
 * monitor (online, latencia, contingencia), nao as cinco etapas do envio nem a
 * resposta cStat/xMotivo/chave/protocolo. Estes testes fixam esse contrato para
 * que o painel nao seja confundido com o banner numa proxima limpeza.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_t, tag: string) => {
        const C = ({ children, ...rest }: Record<string, unknown> & { children?: ReactNode }) => {
          const { initial, animate, exit, transition, variants, whileHover, whileTap, ...dom } =
            rest;
          const Tag = tag as React.ElementType;
          return <Tag {...(dom as Record<string, unknown>)}>{children}</Tag>;
        };
        return C;
      },
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

import { SefazStatusPanel } from '../SefazStatusPanel';
import type { SefazResponse } from '@/lib/sefaz-simulator';

const respostaAutorizada: SefazResponse = {
  success: true,
  cStat: '100',
  xMotivo: 'Autorizado o uso da NF-e',
  chaveAcesso: '35261212345678000190550010000001231000001234',
  protocolo: '135260000123456',
  dataRecebimento: '2026-12-10T12:00:00-03:00',
};

describe('SefazStatusPanel', () => {
  it('nao renderiza nada ocioso (sem envio e sem resposta)', () => {
    const { container } = render(
      <SefazStatusPanel isProcessing={false} currentStep="" response={null} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra as cinco etapas reais do envio, com a etapa corrente destacada', () => {
    render(<SefazStatusPanel isProcessing currentStep="sending" response={null} />);

    expect(screen.getByText('Comunicando com SEFAZ...')).toBeInTheDocument();
    expect(screen.getByText('Validando dados')).toBeInTheDocument();
    expect(screen.getByText('Conectando à SEFAZ')).toBeInTheDocument();
    expect(screen.getByText('Enviando NF-e')).toBeInTheDocument();
    expect(screen.getByText('Processando resposta')).toBeInTheDocument();
    expect(screen.getByText('Finalizado')).toBeInTheDocument();
    expect(screen.getByText('Enviando NF-e').parentElement).toHaveClass('text-primary');
  });

  it('exibe a resposta homologada com chave e protocolo reais', () => {
    render(<SefazStatusPanel isProcessing={false} currentStep="" response={respostaAutorizada} />);

    expect(screen.getByText('NF-e Autorizada!')).toBeInTheDocument();
    expect(screen.getByText('cStat: 100')).toBeInTheDocument();
    expect(screen.getByText('Autorizado o uso da NF-e')).toBeInTheDocument();
    expect(screen.getByText(respostaAutorizada.chaveAcesso as string)).toBeInTheDocument();
    expect(screen.getByText(respostaAutorizada.protocolo as string)).toBeInTheDocument();
  });

  it('exibe a rejeicao com o motivo vindo da resposta, sem inventar protocolo', () => {
    render(
      <SefazStatusPanel
        isProcessing={false}
        currentStep=""
        response={{ success: false, cStat: '539', xMotivo: 'Rejeicao: duplicidade de NF-e' }}
      />
    );

    expect(screen.getByText('Erro na Autorização')).toBeInTheDocument();
    expect(screen.getByText('cStat: 539')).toBeInTheDocument();
    expect(screen.getByText('Rejeicao: duplicidade de NF-e')).toBeInTheDocument();
    expect(screen.queryByText(/Protocolo:/)).not.toBeInTheDocument();
  });
});
