import { describe, it, expect } from 'vitest';
import { totalizarTributos } from '../totalizar';

describe('totalizarTributos — rejeicao 1091 (NT 2025.002)', () => {
  it('soma item a item, sem aplicar aliquota sobre a base agregada', () => {
    const totais = totalizarTributos([
      { valorCBS: 9.1, valorIBS: 12.5, valorIBSUF: 6.25, valorIBSMun: 6.25 },
      { valorCBS: 0.83, valorIBS: 1.15, valorIBSUF: 0.57, valorIBSMun: 0.58 },
    ]);

    expect(totais.totalCBS).toBeCloseTo(9.93, 2);
    expect(totais.totalIBSUF).toBeCloseTo(6.82, 2);
    expect(totais.totalIBSMun).toBeCloseTo(6.83, 2);
    expect(totais.totalIBS).toBeCloseTo(13.65, 2);
    expect(totais.totalGeral).toBeCloseTo(23.58, 2);
  });

  it('sem split explicito divide o IBS em 50/50 e nao perde centavo', () => {
    const totais = totalizarTributos([{ valorCBS: 0, valorIBS: 10 }]);

    expect(totais.totalIBSUF).toBe(5);
    expect(totais.totalIBSMun).toBe(5);
    expect(totais.totalIBS).toBe(10);
    expect(totais.totalGeral).toBe(10);
  });

  it('inclui o Imposto Seletivo no total geral e trata item sem tributo como zero', () => {
    const comIS = totalizarTributos([
      { valorCBS: 1, valorIBS: 2, valorIBSUF: 1, valorIBSMun: 1, valorIS: 7 },
    ]);
    const semTributo = totalizarTributos([{ valorCBS: 0, valorIBS: 0 }]);

    expect(comIS.totalIS).toBe(7);
    expect(comIS.totalGeral).toBe(10);
    expect(semTributo.totalGeral).toBe(0);
    expect(semTributo.totalIS).toBe(0);
  });
});
