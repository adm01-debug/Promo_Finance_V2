#!/usr/bin/env node
/**
 * E-101 - razão de contraste WCAG 2.2 (SC 1.4.3) dos pares de token texto/fundo
 * usados nos botões de cor sólida e nos pares *-foreground do shadcn, nos temas
 * escuro e claro de src/index.css.
 *
 * Uso: node scripts/a11y/contrast.mjs  (sai com código 1 se algum par < 4,5)
 * Testado em src/test/a11y/contrast-tokens.test.ts.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

export const MINIMO_TEXTO = 4.5;

/** Pares [texto, fundo, onde]. Nomes sem "--"; "-rgb" = canal Vela, senão tripla HSL. */
export const PARES = [
  ['on-acc-rgb', 'acc-strong-rgb', 'Button default/premium/glow'],
  ['on-status-rgb', 'bad-rgb', 'Button destructive'],
  ['on-status-rgb', 'ok-rgb', 'Button success'],
  ['on-status-rgb', 'warn-rgb', 'Button warning'],
  ['destructive-foreground', 'destructive', 'bg-destructive text-destructive-foreground'],
  ['success-foreground', 'success', 'bg-success text-success-foreground'],
  ['warning-foreground', 'warning', 'bg-warning text-warning-foreground'],
  ['info-foreground', 'info', 'bg-info text-info-foreground'],
  ['primary-foreground', 'primary', 'bg-primary text-primary-foreground'],
  ['primary-text', 'card', 'text-primary sobre card'],
  ['primary-text', 'sidebar-accent', 'text-primary no menu lateral'],
];

/** "H S% L%" -> [r, g, b] em 0..1 */
export function hslParaRgb(valor) {
  const m = /^(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/.exec(valor.trim());
  if (!m) throw new Error(`não é tripla HSL: "${valor}"`);
  const h = Number(m[1]) / 360;
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/** "R G B" (0..255) -> [r, g, b] em 0..1 */
export function canalParaRgb(valor) {
  const m = /^(\d+) (\d+) (\d+)$/.exec(valor.trim());
  if (!m) throw new Error(`não é canal RGB: "${valor}"`);
  return m.slice(1).map((c) => Number(c) / 255);
}

export function luminancia([r, g, b]) {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function razao(rgbA, rgbB) {
  const [l1, l2] = [luminancia(rgbA), luminancia(rgbB)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/**
 * Tokens de topo de index.css por tema. Escuro = regras de :root/.dark (sem o
 * seletor de tema claro); claro = escuro + regras com .light por cima (os
 * tokens declarados só em :root, como --on-acc-rgb, são herdados).
 */
export function lerTemas(css) {
  const escuro = {};
  const claro = {};
  const regras = [];
  postcss.parse(css).each((n) => {
    if (n.type === 'rule') regras.push(n);
  });
  const coletar = (alvo, regra) =>
    regra.walkDecls(/^--/, (d) => {
      alvo[d.prop.slice(2)] = d.value;
    });
  for (const r of regras) {
    const sel = r.selectors;
    if (sel.some((s) => s === ':root' || s === '.dark')) coletar(escuro, r);
  }
  Object.assign(claro, escuro);
  for (const r of regras) {
    if (r.selectors.some((s) => s === '.light')) coletar(claro, r);
  }
  return { escuro, claro };
}

function rgbDoToken(tokens, nome) {
  const v = tokens[nome];
  if (v === undefined) throw new Error(`token --${nome} ausente`);
  return nome.endsWith('-rgb') ? canalParaRgb(v) : hslParaRgb(v);
}

/** Lista {tema, texto, fundo, onde, razao, ok} para todos os PARES. */
export function avaliar(css, pares = PARES) {
  const temas = lerTemas(css);
  const out = [];
  for (const [tema, tokens] of Object.entries(temas)) {
    for (const [texto, fundo, onde] of pares) {
      const r = razao(rgbDoToken(tokens, texto), rgbDoToken(tokens, fundo));
      out.push({ tema, texto, fundo, onde, razao: r, ok: r >= MINIMO_TEXTO });
    }
  }
  return out;
}

const executadoDireto = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (executadoDireto) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const resultado = avaliar(readFileSync(join(raiz, 'src/index.css'), 'utf8'));
  for (const r of resultado) {
    const marca = r.ok ? 'ok   ' : 'FALHA';
    console.log(
      `${marca} ${r.tema.padEnd(6)} ${r.razao.toFixed(2).padStart(5)}:1  --${r.texto} / --${r.fundo}  (${r.onde})`
    );
  }
  if (resultado.some((r) => !r.ok)) process.exit(1);
}
