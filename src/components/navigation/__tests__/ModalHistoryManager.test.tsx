/**
 * N-163 - ModalHistoryManager: cada dialog aberto empilha um marcador no
 * histórico e o Voltar fecha o dialog do topo sem trocar de rota.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { MODAL_HISTORY_MARKER } from '@/lib/unsaved-guard';

const nav = vi.hoisted(() => ({ forward: false }));
vi.mock('@/lib/navigation', async (orig) => ({
  ...(await orig<typeof import('@/lib/navigation')>()),
  hasForwardEntries: () => nav.forward,
}));

import { ModalHistoryManager } from '../ModalHistoryManager';
import { useStepBackHandler } from '../unsaved-guard-context';

/** Wizard de 3 passos em dialog que recua um passo no Voltar (N-125). */
function Wizard() {
  const [aberto, setAberto] = useState(true);
  const [passo, setPasso] = useState(1);
  const ref = useStepBackHandler(aberto, () => {
    if (passo === 1) return false;
    setPasso(passo - 1);
    return true;
  });
  return (
    <>
      <Rota />
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent ref={ref}>
          <DialogTitle>Wizard</DialogTitle>
          <DialogDescription>Passo {passo}</DialogDescription>
          <button type="button" onClick={() => setPasso(passo + 1)}>
            Avançar
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Rota() {
  const loc = useLocation();
  return <div data-testid="rota">{loc.pathname}</div>;
}

function Modal({
  titulo,
  aberto,
  onOpenChange,
  children,
}: {
  titulo: string;
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>conteúdo</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function Tela({ aninhado = false }: { aninhado?: boolean }) {
  const [a, setA] = useState(true);
  const [b, setB] = useState(aninhado);
  return (
    <>
      <Rota />
      <Modal titulo="Externo" aberto={a} onOpenChange={setA}>
        <Modal titulo="Interno" aberto={b} onOpenChange={setB} />
      </Modal>
    </>
  );
}

/** Dialog próprio que recusa o Escape (ex.: confirmação processando). */
function DialogTeimoso() {
  useEffect(() => {
    const el = document.createElement('div');
    el.setAttribute('role', 'dialog');
    el.setAttribute('data-state', 'open');
    el.textContent = 'Processando';
    document.body.appendChild(el);
    return () => el.remove();
  }, []);
  return null;
}

const abertos = () => document.querySelectorAll('[role="dialog"][data-state="open"]');
const marcador = () => window.history.state?.[MODAL_HISTORY_MARKER] as number | undefined;

async function voltar() {
  await act(async () => {
    window.history.back();
  });
}

function montar(ui: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={['/contas-pagar']}>
      <ModalHistoryManager />
      {ui}
    </MemoryRouter>
  );
}

beforeEach(() => {
  nav.forward = false;
  // Estado limpo: sem marcador herdado do teste anterior.
  window.history.replaceState(null, '');
});

afterEach(async () => {
  // Desmonta e deixa assentar travessias de histórico e timers de 150ms
  // pendentes — senão vazam para o teste seguinte.
  cleanup();
  await new Promise((r) => setTimeout(r, 400));
});

describe('ModalHistoryManager (N-163)', () => {
  it('empilha um marcador ao abrir e o Voltar fecha o dialog sem trocar de rota', async () => {
    const antes = window.history.length;
    montar(<Tela />);
    expect(screen.getByRole('dialog', { name: 'Externo' })).toBeInTheDocument();
    await waitFor(() => expect(marcador()).toBeDefined());
    expect(window.history.length).toBe(antes + 1);

    await voltar();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Externo' })).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('rota')).toHaveTextContent('/contas-pagar');
    expect(marcador()).toBeUndefined();
  });

  it('dialogs aninhados fecham de dentro para fora', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    montar(<Tela aninhado />);
    await waitFor(() => expect(abertos()).toHaveLength(2));
    // Um marcador por dialog.
    await waitFor(() => expect(push).toHaveBeenCalledTimes(2));
    push.mockRestore();
    const topo = marcador() as number;

    await voltar();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Interno' })).not.toBeInTheDocument()
    );
    expect(abertos()).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Externo' })).toBeInTheDocument();
    // Um marcador por dialog: pousou no marcador do externo, abaixo do topo.
    expect(marcador()).toBe(topo - 1);

    await voltar();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Externo' })).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('rota')).toHaveTextContent('/contas-pagar');
  });

  it('com Avançar real pendente não empilha marcador (não destrói o histórico)', async () => {
    nav.forward = true;
    const antes = window.history.length;
    montar(<Tela />);
    expect(screen.getByRole('dialog', { name: 'Externo' })).toBeInTheDocument();
    // Dá tempo ao MutationObserver.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(window.history.length).toBe(antes);
    expect(marcador()).toBeUndefined();
  });

  it('dialog que recusa o Escape recebe o marcador de volta após 150ms', async () => {
    montar(<DialogTeimoso />);
    await waitFor(() => expect(marcador()).toBeDefined());

    await voltar();
    // O pop consumiu o marcador e despachou Escape; o dialog não fechou.
    await waitFor(() => expect(marcador()).toBeUndefined());
    expect(screen.getByRole('dialog')).toHaveTextContent('Processando');

    await waitFor(() => expect(marcador()).toBeDefined(), { timeout: 1000 });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('wizard com handler de passo: Voltar recua um passo e só fecha no primeiro (N-125)', async () => {
    montar(<Wizard />);
    await waitFor(() => expect(marcador()).toBeDefined());
    await act(async () => {
      screen.getByRole('button', { name: 'Avançar' }).click();
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Avançar' }).click();
    });
    expect(screen.getByText('Passo 3')).toBeInTheDocument();

    await voltar();
    await waitFor(() => expect(screen.getByText('Passo 2')).toBeInTheDocument());
    // Dialog segue aberto e o marcador foi reempilhado para o próximo Voltar.
    await waitFor(() => expect(marcador()).toBeDefined());
    expect(screen.getByRole('dialog', { name: 'Wizard' })).toBeInTheDocument();

    await voltar();
    await waitFor(() => expect(screen.getByText('Passo 1')).toBeInTheDocument());
    await waitFor(() => expect(marcador()).toBeDefined());

    await voltar();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Wizard' })).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('rota')).toHaveTextContent('/contas-pagar');
  });
});
