/**
 * Importação de extrato:
 * - N-124: preview marca trabalho não salvo;
 * - N-129: Escape no preview pede confirmação antes de descartar;
 * - N-134: "Tentar novamente" reprocessa o mesmo arquivo; "Começar do zero" volta ao upload;
 * - N-131: transações já enviadas do mesmo arquivo vêm desmarcadas com aviso;
 *   o checkpoint só registra o que o importador confirmou no banco, por empresa
 *   e conta.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { hasUnsavedChanges } from '@/lib/unsaved-guard';

const mocks = vi.hoisted(() => ({
  parse: vi.fn(),
  peek: vi.fn(),
  confirm: vi.fn(),
}));

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useUserEmpresas', () => ({ getCurrentEmpresaId: () => 'empresa-A' }));
vi.mock('@/lib/magic-bytes', () => ({ validarMagicBytes: vi.fn(async () => null) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: null }),
  };
  return { supabase: { from: () => chain } };
});
vi.mock('@/lib/ofx-parser', async (orig) => ({
  ...(await orig<typeof import('@/lib/ofx-parser')>()),
  parseExtratoBancario: mocks.parse,
}));
vi.mock('@/lib/import-checkpoint', async (orig) => ({
  ...(await orig<typeof import('@/lib/import-checkpoint')>()),
  peekImportCheckpoint: mocks.peek,
  createImportCheckpoint: () => ({ confirm: mocks.confirm }),
}));
vi.mock('./../ExtratoPreviewStep', () => ({
  ExtratoPreviewStep: ({ selectedTransacoes }: { selectedTransacoes: Set<string> }) => (
    <div data-testid="selecionadas">{[...selectedTransacoes].sort().join(',')}</div>
  ),
}));

import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { ImportarExtratoDialog } from '../ImportarExtratoDialog';

const t1 = { id: 'a', tipo: 'credito', data: new Date(2026, 0, 5), valor: 10, descricao: 'PIX A' };
const t2 = { id: 'b', tipo: 'debito', data: new Date(2026, 0, 6), valor: -5, descricao: 'TARIFA' };
const extrato = {
  conta: { banco: '1', agencia: '1', conta: '1', tipoConta: 'CC', moeda: 'BRL' },
  transacoes: [t1, t2],
  dataImportacao: new Date(),
  nomeArquivo: 'extrato.ofx',
  formato: 'OFX',
};

function arquivo() {
  const f = new File(['OFXHEADER'], 'extrato.ofx');
  Object.defineProperty(f, 'text', { value: async () => 'OFXHEADER' });
  Object.defineProperty(f, 'slice', { value: () => ({ text: async () => 'OFXHEADER' }) });
  return f;
}

function montar(onImportSuccess = vi.fn(), contaBancariaId: string | null = 'conta-1') {
  render(
    <MemoryRouter>
      <UnsavedGuardProvider>
        <ImportarExtratoDialog
          open
          onOpenChange={vi.fn()}
          onImportSuccess={onImportSuccess}
          contaBancariaId={contaBancariaId ?? undefined}
        />
      </UnsavedGuardProvider>
    </MemoryRouter>
  );
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [arquivo()] } });
}

beforeEach(() => {
  mocks.parse.mockReset().mockReturnValue({ sucesso: true, extrato, avisos: [] });
  mocks.peek.mockReset().mockReturnValue(null);
  mocks.confirm.mockReset();
});

describe('ImportarExtratoDialog', () => {
  it('preview marca trabalho não salvo e Escape pede confirmação (N-124, N-129)', async () => {
    montar();
    await screen.findByTestId('selecionadas');
    // `findByTestId` resolve quando o nó existe, mas a guarda só fica ativa
    // dois efeitos depois: `useUnsavedChangesGuard` chama `setDirty` em
    // useEffect (unsaved-guard-context.ts:21) e o provider registra a guarda
    // no dele (UnsavedGuardProvider.tsx:90). Sem esperar, a asserção ganhava
    // a corrida em ~1 de 3 execuções e reprovava o Quality Gate de qualquer PR.
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true));

    await userEvent.keyboard('{Escape}');
    expect(await screen.findByText('Descartar a importação em andamento?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar importação' }));
    await waitFor(() =>
      expect(screen.queryByText('Descartar a importação em andamento?')).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('selecionadas')).toHaveTextContent('a,b');
  });

  it('"Tentar novamente" reprocessa o mesmo arquivo sem voltar ao upload (N-134)', async () => {
    mocks.parse.mockReturnValueOnce({ sucesso: false, erro: 'Falha de leitura', avisos: [] });
    montar();
    expect(await screen.findByText('Falha de leitura')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByTestId('selecionadas')).toHaveTextContent('a,b');
    expect(mocks.parse).toHaveBeenCalledTimes(2);
  });

  it('"Começar do zero" volta ao upload (N-134)', async () => {
    mocks.parse.mockReturnValueOnce({ sucesso: false, erro: 'Falha de leitura', avisos: [] });
    montar();
    await userEvent.click(await screen.findByRole('button', { name: 'Começar do zero' }));
    expect(document.querySelector('input[type="file"]')).toBeInTheDocument();
    expect(mocks.parse).toHaveBeenCalledTimes(1);
  });

  it('transações já enviadas do mesmo arquivo vêm desmarcadas com aviso (N-131)', async () => {
    mocks.peek.mockReturnValue({
      refs: ['|2026-01-05|10|PIX A'],
      total: 2,
      updatedAt: Date.now(),
    });
    const onImportSuccess = vi.fn(async () => ({ saved: 1, duplicates: 0 }));
    montar(onImportSuccess);
    expect(await screen.findByText('Importação anterior detectada')).toBeInTheDocument();
    // A chave do checkpoint separa empresa e conta.
    expect(mocks.peek).toHaveBeenCalledWith(
      expect.stringMatching(/^empresa-A:conta-1:extrato\.ofx:/)
    );
    expect(screen.getByTestId('selecionadas')).toHaveTextContent(/^b$/);

    await userEvent.click(screen.getByRole('button', { name: /Importar 1 transações/ }));
    expect(onImportSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ transacoes: [expect.objectContaining({ id: 'b' })] })
    );
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledWith('|2026-01-06|-5|TARIFA'));
  });

  it('falha ao gravar (saved 0) não marca nada como enviado (N-131)', async () => {
    const onImportSuccess = vi.fn(async () => ({ saved: 0, duplicates: 0 }));
    montar(onImportSuccess);
    await screen.findByTestId('selecionadas');
    await userEvent.click(screen.getByRole('button', { name: /Importar 2 transações/ }));
    await waitFor(() => expect(onImportSuccess).toHaveBeenCalled());
    await Promise.resolve();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('importador que não persiste e lote sem conta não gravam checkpoint (N-131)', async () => {
    const onImportSuccess = vi.fn();
    montar(onImportSuccess, null);
    expect(await screen.findByTestId('selecionadas')).toHaveTextContent('a,b');
    expect(mocks.peek).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Importar 2 transações/ }));
    await waitFor(() => expect(onImportSuccess).toHaveBeenCalled());
    await Promise.resolve();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
});
