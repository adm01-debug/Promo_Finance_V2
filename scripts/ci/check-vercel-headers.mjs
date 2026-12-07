#!/usr/bin/env node
/**
 * Gate: os cabecalhos de seguranca do vercel.json nao regridem.
 *
 * Por que existe. Os cabecalhos HTTP de seguranca do site (CSP, HSTS,
 * X-Frame-Options, Permissions-Policy...) vivem em `vercel.json` e nao tem
 * nenhum outro dono: apagar uma linha ou afrouxar uma diretiva da CSP nao
 * quebra build, tela nem teste — simplesmente passa. Este gate congela a
 * politica atual contra um baseline versionado, para que todo afrouxamento
 * apareca como diff legivel no CI e na revisao da PR.
 *
 * O gate NAO decide qual CSP e boa nem reprova `'unsafe-inline'`: hoje os
 * tokens estao no vercel.json e endurecer a CSP tem ordem propria (inventario
 * de scripts inline, E-001 a E-005 do plano de frontend). Quando essa remocao
 * acontecer, o baseline e atualizado na mesma PR.
 *
 * Orcaculo: `scripts/ci/baselines/vercel-headers.json`, congelado do proprio
 * vercel.json. Nao precisa de rede nem de credencial.
 *
 * Contrato: sai 0 quando o arquivo bate com o baseline; qualquer divergencia
 * sai 1 nomeando `source`, cabecalho e a diretiva que mudou. Baseline ausente
 * ou corrompido tambem sai 1 (nunca aprova o vazio, mesmo contrato do
 * zod-coverage.sh).
 *
 * O que este gate NAO cobre:
 *   - outros arquivos de configuracao de borda (Cloudflare, Traefik, Nginx);
 *   - cabecalhos enviados pela propria aplicacao em runtime;
 *   - `rewrites`/`redirects` do vercel.json (fora do escopo: so `headers`);
 *   - `index.html` com meta http-equiv equivalente.
 *
 * Uso: node scripts/ci/check-vercel-headers.mjs
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const VERCEL = 'vercel.json';
export const BASELINE = 'scripts/ci/baselines/vercel-headers.json';

export function lerJson(caminho, rotulo) {
  let texto;
  try {
    texto = readFileSync(caminho, 'utf8');
  } catch {
    return { erro: `${caminho}: ${rotulo} ausente ou ilegivel` };
  }
  try {
    return { valor: JSON.parse(texto) };
  } catch (e) {
    return { erro: `${caminho}: ${rotulo} corrompido (${e.message})` };
  }
}

export function parseCsp(valor) {
  const mapa = new Map();
  for (const parte of valor.split(';')) {
    const tokens = parte.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    mapa.set(tokens[0].toLowerCase(), tokens.slice(1));
  }
  return mapa;
}

/** Separa os cabecalhos simples dos que sao comparados por diretiva (CSP). */
export function dividir(headers) {
  const simples = [];
  const csp = new Map();
  for (const bloco of headers) {
    const source = bloco?.source;
    const pares = [];
    for (const h of bloco?.headers ?? []) {
      if (h?.key?.toLowerCase() === 'content-security-policy') {
        csp.set(source, parseCsp(String(h.value ?? '')));
      } else {
        pares.push({ key: h?.key, value: h?.value });
      }
    }
    simples.push({ source, headers: pares });
  }
  return { simples, csp };
}

/**
 * O baseline guarda a CSP por diretiva (chave `csp`); aqui ela volta ao formato
 * de header para atravessar o mesmo comparador dos demais cabecalhos.
 */
export function comCspSerializada(headers, csp) {
  if (!csp || !Array.isArray(headers)) return headers;
  const valor = [...csp.diretivas.entries()]
    .map(([diretiva, tokens]) => [diretiva, ...tokens].join(' '))
    .join('; ');
  return headers.map((bloco) =>
    bloco?.source === csp.source
      ? { ...bloco, headers: [...(bloco.headers ?? []), { key: 'Content-Security-Policy', value: valor }] }
      : bloco,
  );
}

export function diffCsp(source, esperado, atual) {
  const achados = [];
  const rotulo = `Content-Security-Policy [source=${source}]`;
  for (const [diretiva, tokens] of esperado) {
    if (!atual.has(diretiva)) {
      achados.push(`${rotulo}: diretiva '${diretiva}' foi removida (esperado: ${tokens.join(' ')})`);
      continue;
    }
    const atuais = atual.get(diretiva);
    const faltando = tokens.filter((t) => !atuais.includes(t));
    if (faltando.length > 0) {
      achados.push(`${rotulo}: diretiva '${diretiva}' perdeu ${faltando.join(', ')}`);
    }
    const novos = atuais.filter((t) => !tokens.includes(t));
    if (novos.length > 0) {
      achados.push(`${rotulo}: diretiva '${diretiva}' ganhou ${novos.join(', ')} (afrouxamento)`);
    }
  }
  for (const diretiva of atual.keys()) {
    if (!esperado.has(diretiva)) {
      achados.push(`${rotulo}: diretiva nova '${diretiva}' (nao registrada no baseline)`);
    }
  }
  return achados;
}

export function comparar(real, congelado) {
  if (!Array.isArray(real) || !Array.isArray(congelado)) {
    return ['vercel.json ou baseline sem a chave `headers` em formato de lista'];
  }
  const achados = [];
  const a = dividir(real);
  const b = dividir(congelado);

  const sourcesEsperados = new Set(b.simples.map((s) => s.source).concat([...b.csp.keys()]));
  for (const source of sourcesEsperados) {
    if (!real.some((s) => s?.source === source)) {
      achados.push(`bloco de source '${source}' foi removido do vercel.json`);
    }
  }
  for (const source of real.map((s) => s?.source)) {
    if (!sourcesEsperados.has(source)) {
      achados.push(`bloco de source novo '${source}' (nao registrado no baseline)`);
    }
  }

  const realPorSource = new Map(a.simples.map((s) => [s.source, s.headers]));
  for (const bloco of b.simples) {
    const atualPorKey = new Map((realPorSource.get(bloco.source) ?? []).map((h) => [h.key, h.value]));
    const esperadoPorKey = new Map(bloco.headers.map((h) => [h.key, h.value]));
    for (const [key, value] of esperadoPorKey) {
      if (!atualPorKey.has(key)) {
        achados.push(`[source=${bloco.source}] cabecalho '${key}' foi removido`);
      } else if (atualPorKey.get(key) !== value) {
        achados.push(
          `[source=${bloco.source}] cabecalho '${key}' mudou: esperado '${value}', atual '${atualPorKey.get(key)}'`,
        );
      }
    }
    for (const key of atualPorKey.keys()) {
      if (!esperadoPorKey.has(key)) {
        achados.push(`[source=${bloco.source}] cabecalho novo '${key}' fora do baseline`);
      }
    }
  }

  if (b.csp.size === 0) {
    achados.push('baseline nao tem CSP congelada: a politica mais sensivel ficaria sem gate');
  }
  for (const [source, esperado] of b.csp) {
    if (!a.csp.has(source)) {
      achados.push(`Content-Security-Policy [source=${source}]: cabecalho removido`);
      continue;
    }
    achados.push(...diffCsp(source, esperado, a.csp.get(source)));
  }
  return achados;
}

/** Compara o vercel.json real com o baseline; `csp.diretivas` pode vir em objeto. */
export function analisar(real, congelado) {
  let csp = congelado?.csp;
  if (csp && !(csp.diretivas instanceof Map)) {
    csp = { ...csp, diretivas: new Map(Object.entries(csp.diretivas ?? {})) };
  }
  return comparar(real, comCspSerializada(congelado?.headers, csp));
}

function principal() {
  const vercel = lerJson(VERCEL, 'vercel.json');
  if (vercel.erro) {
    console.error(`Falha: ${vercel.erro}`);
    process.exit(1);
  }
  const baseline = lerJson(BASELINE, 'baseline');
  if (baseline.erro) {
    console.error(`Falha: ${baseline.erro} (baseline ausente nunca aprova o vazio)`);
    process.exit(1);
  }
  const achados = analisar(vercel.valor?.headers, baseline.valor);
  if (achados.length > 0) {
    console.error(`Falha: cabecalhos de ${VERCEL} divergem de ${BASELINE}:`);
    for (const achado of achados) console.error(`- ${achado}`);
    console.error(
      '\nSe a mudanca de politica e intencional e revisada, atualize ' +
        `${BASELINE} no mesmo PR e explique o motivo no corpo da PR.`,
    );
    process.exit(1);
  }
  console.log(`OK: cabecalhos de ${VERCEL} batem com ${BASELINE}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal();
}
