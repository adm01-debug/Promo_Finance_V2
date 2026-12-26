// Helpers da página OnboardingTributario — extraídos para zerar max-lines.
import type { CnpjaData } from '@/hooks/useCnpjaLookup';

export function regimeLabel(r: CnpjaData['regimeAtual']): string {
  switch (r) {
    case 'mei':
      return 'MEI';
    case 'simples':
      return 'Simples Nacional';
    case 'presumido_real':
      return 'Presumido / Real';
    default:
      return r;
  }
}

/**
 * Valor de `empresas.regime_tributario` para o regime devolvido pelo CNPJá.
 * `presumido_real` fica sem valor: a consulta não distingue Presumido de Real.
 */
export function regimeParaCadastro(r: CnpjaData['regimeAtual']): 'mei' | 'simples_nacional' | null {
  if (r === 'mei') return 'mei';
  if (r === 'simples') return 'simples_nacional';
  return null;
}

/**
 * Passo que pode ser exibido com os dados em mãos. O rascunho salvo pode
 * apontar para um passo cujo dado de apoio não sobreviveu (ex.: retomar no
 * passo 2 sem o resultado do CNPJá): nesse caso recua até o passo que
 * consegue renderizar, em vez de mostrar o stepper sobre uma área vazia.
 */
export function passoComApoio(
  step: 1 | 2 | 3 | 4,
  temCnpjData: boolean,
  temEmpresa: boolean
): 1 | 2 | 3 | 4 {
  if (step >= 3 && !temEmpresa) return temCnpjData ? 2 : 1;
  if (step === 2 && !temCnpjData) return 1;
  return step;
}
