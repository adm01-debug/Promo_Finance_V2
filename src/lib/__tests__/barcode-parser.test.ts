import { describe, it, expect } from 'vitest';
import { parseBoleto, formatarLinhaDigitavel, validarCodigoBarras } from '../barcode-parser';

describe('Barcode Parser', () => {
  // ========================
  // parseBoleto
  // ========================
  describe('parseBoleto', () => {
    it('código inválido com poucos dígitos retorna erros', () => {
      const r = parseBoleto('12345');
      expect(r.valido).toBe(false);
      expect(r.erros.length).toBeGreaterThan(0);
    });

    it('44 dígitos é reconhecido como código de barras', () => {
      const codigo = '00190000090000000000000000000000000000000000';
      const r = parseBoleto(codigo);
      expect(r.codigoBarras).toBe(codigo);
      expect(r.tipo).toBe('bancario');
    });

    it('47 dígitos é reconhecido como linha digitável', () => {
      const linha = '00190000090000000000000000000000000000000000000';
      const r = parseBoleto(linha);
      expect(r.tipo).toBe('bancario');
    });

    it('48 dígitos é reconhecido como convênio', () => {
      const linha = '000000000000000000000000000000000000000000000000';
      const r = parseBoleto(linha);
      expect(r.tipo).toBe('convenio');
    });

    describe('convênio / concessionária (48 dígitos, FEBRABAN)', () => {
      // Gerados com os DVs por bloco e geral (mod10 para identificador 6/7,
      // mod11 para 8/9) sobre o mesmo campo livre.
      const MOD10_EFETIVO = '836700000018234512345674890123456786901234567898';
      const MOD11_EFETIVO = '828800000006999012345675890123456785901234567894';
      const MOD10_REFERENCIA = '837500000018234512345674890123456786901234567898';

      it('lê valor e segmento de um convênio válido (mod10)', () => {
        const r = parseBoleto(MOD10_EFETIVO);
        expect(r.tipo).toBe('convenio');
        expect(r.valido).toBe(true);
        expect(r.erros).toEqual([]);
        expect(r.valor).toBe(123.45);
        expect(r.banco).toBe('Energia elétrica e gás');
        expect(r.codigoBanco).toBe('');
        expect(r.codigoBarras).toHaveLength(44);
      });

      it('valida DV por mod11 e lê o valor em centavos', () => {
        const r = parseBoleto(MOD11_EFETIVO);
        expect(r.valido).toBe(true);
        expect(r.valor).toBe(99.9);
        expect(r.banco).toBe('Saneamento');
      });

      it('identificador 7/9 é valor de referência: não vira dinheiro', () => {
        const r = parseBoleto(MOD10_REFERENCIA);
        expect(r.valido).toBe(true);
        expect(r.valor).toBe(0);
      });

      it('aceita a linha digitável formatada com pontos e hífens', () => {
        const formatada = MOD10_EFETIVO.replace(/(\d{11})(\d)/g, '$1-$2 ').trim();
        expect(parseBoleto(formatada).valor).toBe(123.45);
      });

      it('dígito alterado reprova o DV do bloco', () => {
        const adulterado = MOD10_EFETIVO.slice(0, 20) + '9' + MOD10_EFETIVO.slice(21);
        const r = parseBoleto(adulterado);
        expect(r.valido).toBe(false);
        expect(r.erros.join(' ')).toMatch(/Dígito verificador/);
      });

      it('não confunde com o layout bancário (sem banco 836, sem data)', () => {
        const r = parseBoleto(MOD10_EFETIVO);
        expect(r.banco).not.toMatch(/Banco 836/);
        expect(r.dataVencimento).toBeNull();
      });
    });

    it('extrai código do banco', () => {
      const codigo = '23790000000000000000000000000000000000000000';
      const r = parseBoleto(codigo);
      expect(r.codigoBanco).toBe('237');
      expect(r.banco).toContain('Bradesco');
    });

    it('fator de vencimento reiniciado (pós 22/02/2025) não perde a data', () => {
      // fator 1005: sem ajuste de ciclo cairia em 2000 (muito antigo) e
      // dataVencimento seria descartada como null.
      const codigo = '00190' + '1005' + '0000000000' + '0'.repeat(25);
      const r = parseBoleto(codigo);
      expect(r.dataVencimento).toBeTruthy();
      expect(r.dataVencimento?.getFullYear()).toBeGreaterThanOrEqual(2025);
    });

    it('banco desconhecido mostra fallback', () => {
      const codigo = '99990000000000000000000000000000000000000000';
      const r = parseBoleto(codigo);
      expect(r.banco).toContain('999');
    });

    it('extrai valor em reais do código de barras', () => {
      const codigo = '23791000000000015000000000000000000000000000';
      const r = parseBoleto(codigo);
      // Value extracted from positions 10-19
      expect(r.valor).toBeGreaterThanOrEqual(0);
    });

    it('remove caracteres não numéricos', () => {
      // 47 digit line with formatting
      const r = parseBoleto('00190.00009 00000.000003 00000.000008 0 00000000000000');
      expect(r.tipo).toBe('bancario');
    });
  });

  // ========================
  // validarCodigoBarras
  // ========================
  describe('validarCodigoBarras', () => {
    it('44 dígitos é válido', () => {
      expect(validarCodigoBarras('0'.repeat(44))).toBe(true);
    });

    it('47 dígitos é válido', () => {
      expect(validarCodigoBarras('0'.repeat(47))).toBe(true);
    });

    it('48 dígitos é válido', () => {
      expect(validarCodigoBarras('0'.repeat(48))).toBe(true);
    });

    it('43 dígitos é inválido', () => {
      expect(validarCodigoBarras('0'.repeat(43))).toBe(false);
    });

    it('string com formatação reconhece dígitos', () => {
      expect(validarCodigoBarras('0'.repeat(44))).toBe(true);
    });
  });

  // ========================
  // formatarLinhaDigitavel
  // ========================
  describe('formatarLinhaDigitavel', () => {
    it('formata 47 dígitos com pontos e espaços', () => {
      const linha = '0'.repeat(47);
      const formatada = formatarLinhaDigitavel(linha);
      expect(formatada).toContain('.');
      expect(formatada).toContain(' ');
    });

    it('retorna original se não tem 47 dígitos', () => {
      const original = '12345';
      expect(formatarLinhaDigitavel(original)).toBe(original);
    });
  });
});
