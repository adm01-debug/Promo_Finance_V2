import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { JobsProvider } from '@/contexts/JobsContext';
import { useJobs, type JobsContextValue } from '@/contexts/jobs-core';
import { DownloadsTray } from '@/components/layout/DownloadsTray';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.mocked(localStorage.getItem).mockImplementation((k: string) => store.get(k) ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => {
    store.set(k, v);
  });
  vi.mocked(localStorage.removeItem).mockImplementation((k: string) => {
    store.delete(k);
  });
});

let api: JobsContextValue | null = null;
function Sonda() {
  api = useJobs();
  return null;
}

function montar() {
  render(
    <JobsProvider>
      <Sonda />
      <DownloadsTray />
    </JobsProvider>
  );
  return api!;
}

describe('DownloadsTray', () => {
  it('mostra estado vazio quando não há jobs', async () => {
    const user = userEvent.setup();
    montar();
    await user.click(screen.getByTestId('downloads-tray-trigger'));
    expect(await screen.findByTestId('downloads-vazio')).toHaveTextContent(
      /Nenhum download ainda/i
    );
  });

  it('exibe job em andamento e concluído com empresa e hora', async () => {
    const user = userEvent.setup();
    const jobs = montar();
    act(() => {
      jobs.registrar({ tipo: 'sped', label: 'SPED ECD 2025', empresa: 'ACME' });
      jobs.registrarConcluido(
        { tipo: 'evidencias', label: 'Pacote de evidencias', empresa: 'ACME' },
        { url: 'https://exemplo/pacote.zip' }
      );
    });
    expect(screen.getByTestId('downloads-tray-trigger')).toHaveAttribute(
      'aria-label',
      'Downloads (1 em andamento)'
    );

    await user.click(screen.getByTestId('downloads-tray-trigger'));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('SPED ECD 2025')).toBeInTheDocument();
    expect(within(menu).getByText('Pacote de evidencias')).toBeInTheDocument();
    expect(within(menu).getAllByText(/ACME/)).toHaveLength(2);
    expect(within(menu).getByText(/Gerando/)).toBeInTheDocument();
    expect(within(menu).getByTestId('download-job-running')).toBeInTheDocument();
    expect(within(menu).getByTestId('download-job-success')).toBeInTheDocument();
  });

  it('limpar remove apenas os concluídos', async () => {
    const user = userEvent.setup();
    const jobs = montar();
    act(() => {
      jobs.registrar({ tipo: 'sped', label: 'Em andamento' });
      jobs.registrarConcluido({ tipo: 'x', label: 'Pronto' }, { url: 'https://a/1' });
    });
    await user.click(screen.getByTestId('downloads-tray-trigger'));
    await user.click(await screen.findByTestId('downloads-limpar'));
    expect(api!.jobs.map((j) => j.label)).toEqual(['Em andamento']);
  });

  it('job com erro mostra a mensagem de falha', async () => {
    const user = userEvent.setup();
    const jobs = montar();
    let id = '';
    act(() => {
      id = jobs.registrar({ tipo: 'x', label: 'Falhou' });
    });
    act(() => {
      jobs.falhar(id, 'Edge function 500');
    });
    await user.click(screen.getByTestId('downloads-tray-trigger'));
    expect(await screen.findByText('Edge function 500')).toBeInTheDocument();
  });

  it('sem JobsProvider não quebra a página', () => {
    render(<DownloadsTray />);
    expect(screen.queryByTestId('downloads-tray-trigger')).toBeNull();
  });
});
