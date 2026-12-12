/**
 * O picker nasceu lendo `useEmpresaScope()` (vínculos do usuário). Para usar nos
 * formulários de criação ele precisa aceitar a lista de empresas do próprio
 * formulário — senão esconde CNPJ que o operador pode lançar.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { EmpresaCandidata } from '@/lib/tributario/recomendar-empresa';

const logAudit = vi.fn().mockResolvedValue({ error: null });

vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ availableEmpresas: [], ids: [] }),
}));
vi.mock('@/components/empresa/EmpresaBadge', () => ({
  EmpresaBadge: () => null,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => logAudit(...args) },
}));

import { EmpresaActionPicker } from '../EmpresaActionPicker';

const empresas: EmpresaCandidata[] = [
  {
    id: 'e-simples',
    nome: 'Promo Simples',
    cnpj: '11.111.111/0001-11',
    regime: 'simples_nacional',
    ativa: true,
  },
  {
    id: 'e-real',
    nome: 'Promo Lucro Real',
    cnpj: '22.222.222/0001-22',
    regime: 'lucro_real',
    creditoIcms: 250000,
    ativa: true,
  },
];

const contextoCompra = { tipo: 'compra_produto' as const, valor: 10000 };

describe('EmpresaActionPicker — fonte externa de empresas', () => {
  beforeEach(() => logAudit.mockClear());

  it('mostra as empresas passadas por prop, mesmo fora do escopo do usuário', () => {
    render(
      <EmpresaActionPicker
        value={null}
        onChange={vi.fn()}
        contexto={contextoCompra}
        empresas={empresas}
      />
    );

    expect(screen.getByText('Promo Simples')).toBeInTheDocument();
    expect(screen.getByText('Promo Lucro Real')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('marca exatamente uma opção como sugerida pela IA', () => {
    render(
      <EmpresaActionPicker
        value={null}
        onChange={vi.fn()}
        contexto={contextoCompra}
        empresas={empresas}
      />
    );

    expect(screen.getAllByText('Sugerida pela IA')).toHaveLength(1);
  });

  it('exibe o aviso de regime ausente junto da opção afetada', () => {
    render(
      <EmpresaActionPicker
        value={null}
        onChange={vi.fn()}
        contexto={contextoCompra}
        empresas={empresas}
        avisosPorEmpresa={{
          'e-simples': 'Regime tributário não cadastrado — pontuada como Lucro Real',
        }}
      />
    );

    expect(
      screen.getByText('Regime tributário não cadastrado — pontuada como Lucro Real')
    ).toBeInTheDocument();
  });

  it('escolher dispara onChange e audita a decisão', () => {
    const onChange = vi.fn();
    render(
      <EmpresaActionPicker
        value={null}
        onChange={onChange}
        contexto={contextoCompra}
        empresas={empresas}
      />
    );

    fireEvent.click(screen.getByText('Promo Lucro Real'));

    expect(onChange).toHaveBeenCalledWith('e-real');
    expect(logAudit).toHaveBeenCalledWith(
      'log_audit',
      expect.objectContaining({ p_action: 'empresa_action_pick', p_record_id: 'e-real' })
    );
  });

  it('sem empresas em nenhuma fonte, explica como resolver', () => {
    render(
      <EmpresaActionPicker
        value={null}
        onChange={vi.fn()}
        contexto={contextoCompra}
        empresas={[]}
      />
    );

    expect(screen.getByText(/Nenhuma empresa em escopo/i)).toBeInTheDocument();
  });

  it('ignora empresa_id que não está na lista (sem crash)', () => {
    render(
      <EmpresaActionPicker
        value="empresa-removida"
        onChange={vi.fn()}
        contexto={contextoCompra}
        empresas={empresas}
      />
    );

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getAllByRole('button')[0]).toHaveAttribute('aria-pressed', 'false');
  });
});
