/**
 * E-096: rótulos associados aos campos. Os formulários com mais <Label> soltos
 * agora apontam para o controle (htmlFor/id): o leitor de tela anuncia o nome
 * do campo e clicar no rótulo foca o controle. Verificação com axe, regra
 * "label" (campo sem nome acessível).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';
import { ConfigTab, type ConfigTabProps } from '@/components/asaas/tabs/ConfigTab';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

expect.extend(axeMatchers as never);

const somenteLabel = {
  runOnly: { type: 'rule' as const, values: ['label', 'button-name'] },
};

describe('rótulos associados (E-096)', () => {
  it('ConfigTab do Asaas: todo campo tem nome e axe "label" = 0', async () => {
    const props = {
      config: null,
      salvarConfig: { mutate: vi.fn(), isPending: false },
      queueStats: { pendentes: 0, processando: 0, falhas: 0, sucesso: 0 },
    } as unknown as ConfigTabProps;
    const { container } = render(<ConfigTab {...props} />);

    expect(screen.getByLabelText('Limite de Tentativas')).toHaveAttribute('type', 'number');
    expect(screen.getByLabelText('Alertas por E-mail')).toHaveAttribute('role', 'switch');
    expect(await axe(container, somenteLabel)).toHaveNoViolations();
  });
});
