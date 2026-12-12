/**
 * #44 da auditoria de pendencias: a preferencia "Alertas de fluxo de caixa"
 * era gravada em user_preferences e nunca lida — a analise por IA disparava na
 * montagem do painel mesmo com o usuario desligando o alerta. Aqui travamos os
 * dois lados: desligada nao analisa, ligada continua analisando.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';

const mockAnalisar = vi.hoisted(() => vi.fn());
const mockPreferencia = vi.hoisted(() => ({ ativos: true }));

vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: React.ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/hooks/useAlertasPreditivos', () => ({
  useAlertasPreditivos: () => ({
    isAnalyzing: false,
    alertas: [],
    lastAnalysis: null,
    analisarFluxoCaixa: mockAnalisar,
  }),
}));
vi.mock('@/hooks/usePreferenciasSistema', () => ({
  usePreferenciaAlertasFluxoCaixa: () => mockPreferencia.ativos,
}));

import { AlertasPreditivosPanel } from '../AlertasPreditivosPanel';

const props = {
  saldoAtual: 10000,
  receitasPrevistas: [],
  despesasPrevistas: [],
};

describe('AlertasPreditivosPanel respeita a preferencia de fluxo de caixa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('nao dispara a analise quando o usuario desligou os alertas', () => {
    mockPreferencia.ativos = false;
    render(<AlertasPreditivosPanel {...props} />);
    expect(mockAnalisar).not.toHaveBeenCalled();
  });

  it('continua disparando a analise na montagem com a preferencia ligada', () => {
    mockPreferencia.ativos = true;
    render(<AlertasPreditivosPanel {...props} />);
    expect(mockAnalisar).toHaveBeenCalledWith(expect.objectContaining({ saldoAtual: 10000 }));
  });
});
