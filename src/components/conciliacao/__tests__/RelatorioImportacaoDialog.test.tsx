import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { RelatorioImportacaoDialog, type ImportReport } from '../RelatorioImportacaoDialog';

function relatorioComPendentes(pendentesRevisao: number): ImportReport {
  return {
    totalImportadas: 10,
    totalSalvas: 10,
    totalDuplicadas: 0,
    autoConciliadas: 10 - pendentesRevisao,
    pendentesRevisao,
    valorAutoConciliado: 0,
    valorPendente: 0,
    estatisticas: {
      totalTransacoes: 10,
      comSugestao: 10 - pendentesRevisao,
      confiancaAlta: 10 - pendentesRevisao,
      confiancaMedia: 0,
      confiancaBaixa: 0,
      semMatch: pendentesRevisao,
      valorTotalMatcheado: 0,
    },
    matchesAlta: [],
  };
}

describe('RelatorioImportacaoDialog — Revisar Pendentes', () => {
  it('aciona onIrParaConciliacao ao clicar no botão', async () => {
    const onIrParaConciliacao = vi.fn();
    render(
      <RelatorioImportacaoDialog
        open
        onOpenChange={vi.fn()}
        report={relatorioComPendentes(3)}
        onIrParaConciliacao={onIrParaConciliacao}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /Revisar Pendentes/i }));
    expect(onIrParaConciliacao).toHaveBeenCalledTimes(1);
  });

  it('esconde o botão quando não há pendentes de revisão', () => {
    render(
      <RelatorioImportacaoDialog
        open
        onOpenChange={vi.fn()}
        report={relatorioComPendentes(0)}
        onIrParaConciliacao={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /Revisar Pendentes/i })).toBeNull();
  });

  /**
   * CO-09: o botão existia na tela mas o handler passado por `Conciliacao.tsx`
   * era `() => {}` — clicar não fazia nada. O teste lê a página real para que
   * um handler vazio não volte em silêncio.
   */
  it('Conciliacao.tsx leva o usuário à fila de pendentes em vez de usar handler vazio', () => {
    const pagina = readFileSync(join(process.cwd(), 'src/pages/Conciliacao.tsx'), 'utf8');
    const chamada = pagina.match(/onIrParaConciliacao=\{([\s\S]*?)\}\}/);

    expect(chamada, 'onIrParaConciliacao deve ser passado em Conciliacao.tsx').not.toBeNull();
    const corpo = chamada![1];
    expect(corpo).not.toMatch(/^\s*\(\)\s*=>\s*\{\s*$/);
    expect(corpo).toMatch(/setShowReportDialog\(false\)/);
    expect(corpo).toMatch(/setMainTab\('conciliacao'\)/);
    expect(corpo).toMatch(/setStatusTab\('pendentes'\)/);
  });
});
