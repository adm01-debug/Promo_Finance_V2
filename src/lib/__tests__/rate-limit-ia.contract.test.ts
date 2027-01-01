import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Contrato do rate limit nas edges que chamam IA externa.
 *
 * STEP 36 do backlog herdado (`_docs/passagem/Promo_Finance_V2-BACKLOG-HERDADO.md`):
 * "aplicar checkRateLimit nas funções financeiras que chamam IA/API externa".
 * Em 2026-12-13 a varredura achou 18 edges batendo em `api.openai.com` ou no
 * gateway Lovable; cinco delas (decidir-regime, processar-nf-ocr,
 * calcular-health-score-operacional, gerar-resumo-executivo-semanal,
 * gerar-acoes-recomendadas) não tinham limite nenhum, e whatsapp-ai-analyzer
 * nem guarda de chamador — qualquer JWT do app queimava a chave.
 *
 * O teste varre o disco em vez de manter lista fixa: edge nova que chame IA
 * nasce reprovada até declarar uma das duas saídas legítimas, (a) rate limit,
 * ou (b) ser chamada só por automação interna (`exigirChamadaInterna`, com o
 * chamador único e confiável).
 */
const DIR = join(process.cwd(), 'supabase/functions');
const ENDPOINT_IA =
  /ai\.gateway\.lovable\.dev|api\.openai\.com|openrouter\.ai\/api|api\.deepseek\.com/;
// Nome do provider no `_shared/ia.ts` (URL importada, não literal na edge).
const PROVIDER_COMPARTILHADO = /IA_CHAT_URL|IA_OCR_URL/;

function edgesQueChamamIA() {
  return readdirSync(DIR, { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && entrada.name !== '_shared')
    .filter((entrada) => existsSync(join(DIR, entrada.name, 'index.ts')))
    .map((entrada) => ({
      nome: entrada.name,
      // A edge pode importar o URL de `_shared` (ex.: `ia.ts` com o provider
      // atual); varre também os módulos locais para n?o deixar de ver a chamada.
      fonte:
        readFileSync(join(DIR, entrada.name, 'index.ts'), 'utf8') +
        readdirSync(join(DIR, entrada.name))
          .filter((arq) => arq.endsWith('.ts') && !arq.includes('_test') && arq !== 'index.ts')
          .map((arq) => readFileSync(join(DIR, entrada.name, arq), 'utf8'))
          .join('\n'),
    }))
    .filter((edge) => ENDPOINT_IA.test(edge.fonte) || PROVIDER_COMPARTILHADO.test(edge.fonte));
}

describe('rate limit nas edges que chamam IA', () => {
  const edges = edgesQueChamamIA();

  it('detecta as edges de IA (proteção contra regex silenciosamente quebrada)', () => {
    expect(edges.length).toBeGreaterThanOrEqual(15);
  });

  it('nenhuma edge volta para um provedor de IA abandonado', () => {
    // A #1492 devolveu o expert-agent ao OpenRouter sem ninguém perceber.
    const abandonado = /https:\/\/(?:ai\.gateway\.lovable\.dev|api\.openai\.com|openrouter\.ai)/;
    expect(edges.filter((edge) => abandonado.test(edge.fonte)).map((edge) => edge.nome)).toEqual(
      []
    );
  });

  it.each(edgesQueChamamIA().map((edge) => edge.nome))(
    '%s limita chamadas ou é exclusiva de automação interna',
    (nome) => {
      const fonte = readFileSync(join(DIR, nome, 'index.ts'), 'utf8');
      const temRateLimit = fonte.includes('checkRateLimit');
      const temGuardInterna = fonte.includes('exigirChamadaInterna');

      expect(
        temRateLimit || temGuardInterna,
        `${nome} chama IA externa sem checkRateLimit nem exigirChamadaInterna`
      ).toBe(true);

      if (temRateLimit) {
        expect(fonte, `endpoint do rate limit deve ser o nome da edge`).toContain(
          `endpoint: '${nome}'`
        );
      }
    }
  );
});
