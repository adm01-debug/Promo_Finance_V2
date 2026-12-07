/**
 * Tipos de `contrast.mjs` (E-101), usado por `src/test/a11y/contrast-tokens.test.ts`.
 * O módulo é ESM puro para rodar direto com `node scripts/a11y/contrast.mjs`.
 */
export type Rgb = [number, number, number];

export declare const MINIMO_TEXTO: number;
export declare const PARES: ReadonlyArray<readonly [string, string, string]>;
export declare function hslParaRgb(valor: string): Rgb;
export declare function canalParaRgb(valor: string): Rgb;
export declare function luminancia(rgb: Rgb): number;
export declare function razao(rgbA: Rgb, rgbB: Rgb): number;
export declare function lerTemas(css: string): Record<'escuro' | 'claro', Record<string, string>>;
export declare function avaliar(
  css: string,
  pares?: ReadonlyArray<readonly [string, string, string]>
): Array<{ tema: string; texto: string; fundo: string; onde: string; razao: number; ok: boolean }>;
