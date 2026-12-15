/**
 * N-122 - o tour retoma do passo salvo (`last_step`) em vez de recomeçar do
 * passo 1 a cada montagem, e avança o `stepIndex` controlado no step:after.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import type { OnboardingProgress } from '@/hooks/useOnboardingProgress';

type JoyrideProps = {
  stepIndex?: number;
  onEvent?: (data: Record<string, unknown>) => void;
};

const mocks = vi.hoisted(() => ({
  props: [] as JoyrideProps[],
  progress: null as OnboardingProgress | null,
  completarEtapa: vi.fn(),
  finalizar: vi.fn(),
  iniciarTour: vi.fn(),
}));

vi.mock('react-joyride', () => ({
  Joyride: (props: JoyrideProps) => {
    mocks.props.push(props);
    return null;
  },
  STATUS: { FINISHED: 'finished', SKIPPED: 'skipped' },
}));

vi.mock('@/hooks/useOnboardingProgress', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useOnboardingProgress')>()),
  useOnboardingProgress: () => ({
    progress: mocks.progress,
    loading: false,
    iniciarTour: mocks.iniciarTour,
    completarEtapa: mocks.completarEtapa,
    finalizar: mocks.finalizar,
  }),
}));

import { OnboardingTour } from '../OnboardingTour';
import { indiceRetomada } from '@/hooks/useOnboardingProgress';

const ultimo = () => mocks.props[mocks.props.length - 1];

function progresso(last_step: string | null): OnboardingProgress {
  return { user_id: 'u1', steps_completed: [], is_completed: false, last_step };
}

beforeEach(() => {
  mocks.props.length = 0;
  mocks.completarEtapa.mockReset();
  mocks.finalizar.mockReset();
  mocks.iniciarTour.mockReset();
});

describe('indiceRetomada', () => {
  it('retoma no passo seguinte ao último concluído, limitado ao último passo', () => {
    expect(indiceRetomada(null, 8)).toBe(0);
    expect(indiceRetomada(progresso('welcome'), 8)).toBe(0);
    expect(indiceRetomada(progresso('step_0'), 8)).toBe(1);
    expect(indiceRetomada(progresso('step_2'), 8)).toBe(3);
    expect(indiceRetomada(progresso('step_7'), 8)).toBe(7);
  });
});

describe('OnboardingTour - retomada (N-122)', () => {
  it('usuário novo começa do passo 0', () => {
    mocks.progress = null;
    render(<OnboardingTour />);
    expect(mocks.iniciarTour).toHaveBeenCalledTimes(1);
    expect(ultimo().stepIndex).toBe(0);
  });

  it('remontagem com progresso salvo retoma do passo seguinte, não do 1', () => {
    mocks.progress = progresso('step_2');
    render(<OnboardingTour />);
    expect(ultimo().stepIndex).toBe(3);
    expect(mocks.iniciarTour).not.toHaveBeenCalled();
  });

  it('step:after avança e grava a etapa; voltar recua sem gravar', () => {
    mocks.progress = progresso('step_2');
    render(<OnboardingTour />);

    act(() => ultimo().onEvent?.({ type: 'step:after', action: 'next', index: 3 }));
    expect(mocks.completarEtapa).toHaveBeenCalledWith('step_3');
    expect(ultimo().stepIndex).toBe(4);

    act(() => ultimo().onEvent?.({ type: 'step:after', action: 'prev', index: 4 }));
    expect(mocks.completarEtapa).toHaveBeenCalledTimes(1);
    expect(ultimo().stepIndex).toBe(3);
  });

  it('alvo ausente pula para o próximo passo em vez de travar', () => {
    mocks.progress = progresso('step_4');
    render(<OnboardingTour />);
    act(() => ultimo().onEvent?.({ type: 'error:target_not_found', action: 'update', index: 5 }));
    expect(ultimo().stepIndex).toBe(6);
    expect(mocks.completarEtapa).not.toHaveBeenCalled();
  });

  it('tour concluído não roda', () => {
    mocks.progress = { ...progresso('step_7'), is_completed: true };
    render(<OnboardingTour />);
    expect(mocks.props).toHaveLength(0);
  });
});
