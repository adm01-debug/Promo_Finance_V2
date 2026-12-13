/**
 * Contrato da cópia vendor do despachante (`supabase/functions/eventos-despachante`).
 *
 * Por que existe: a função é cópia do kit `promo-tarefas` (DEC-01 — não se edita
 * aqui), então o teste não pode importar nada dela: `segredoDe` é const local e o
 * módulo chama `Deno.serve` no topo. O que este repositório precisa garantir é
 * que a cópia que ele carrega continua com as duas travas que fazem dela uma
 * porta segura, para que um vendor-sync futuro não as afrouxe sem ninguém notar:
 *
 *  1. o segredo de destino vem de `evento_destinos.segredo_env`, que é dado de
 *     BANCO; sem o filtro de prefixo, uma rota adulterada faria a edge devolver
 *     qualquer variável do ambiente — `SUPABASE_SERVICE_ROLE_KEY`, por exemplo;
 *  2. a chamada é autenticada pelo `x-cron-secret`, e o segredo lido é o
 *     `PROMO_EVENTOS_CRON_SECRET` que `supabase/config.toml` documenta ao
 *     justificar o `verify_jwt = false` desta função.
 *
 * O hash da pasta já é conferido por promo-tarefas-lock.test.ts; aqui o alvo é o
 * comportamento, não a integridade do arquivo.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const FONTE = readFileSync(
  join(RAIZ, 'supabase', 'functions', 'eventos-despachante', 'index.ts'),
  'utf8'
);
const CONFIG = readFileSync(join(RAIZ, 'supabase', 'config.toml'), 'utf8');

describe('cópia vendor do despachante de eventos', () => {
  it('só lê variável de ambiente com o prefixo do kit como segredo de destino', () => {
    expect(FONTE).toMatch(/startsWith\('PROMO_EVENTOS_'\)|\^PROMO_EVENTOS_/);
    // O `Deno.env.get(nome)` com nome vindo do banco só pode existir atrás da checagem.
    const semPrefixo = /Deno\.env\.get\(nome\w*\)/.test(FONTE) && !/PROMO_EVENTOS_/.test(FONTE);
    expect(semPrefixo, 'lê env com nome do banco sem conferir o prefixo').toBe(false);
  });

  it('autentica pelo x-cron-secret do kit, montando o handler do despachante', () => {
    expect(FONTE).toMatch(/criarHandlerDespachante\s*\(/);
    // #970: o segredo pode vir de `resolverSegredoCron` (env primeiro, banco
    // depois); o que o contrato exige é que a fonte primária continue sendo a
    // env e que a resolução seja a última coisa antes do handler.
    expect(FONTE).toMatch(
      /segredoCron:\s*(?:await\s+)?(?:\w+\(\s*)?Deno\.env\.get\('PROMO_EVENTOS_CRON_SECRET'\)/
    );
  });

  it('usa a fila do banco pelas RPCs do kit, não SQL solto', () => {
    expect(FONTE).toMatch(/criarFilaSupabase\s*\(/);
    // A fila continua só por RPC. Única exceção reconhecida: `integration_secrets`,
    // que #970 usa para o fallback do segredo do cron — mesma fonte que o cron lê.
    expect(FONTE).not.toMatch(/\.from\((?!'integration_secrets')/);
  });

  it('config.toml registra a função com verify_jwt=false e a justificativa do cron', () => {
    expect(CONFIG).toMatch(/\[functions\.eventos-despachante\]\nverify_jwt = false/);
    const linhaJustificativa = CONFIG.split('\n').find(
      (l) => l.includes('verify_jwt=false:') && l.includes('despachante')
    );
    expect(linhaJustificativa, 'justificativa do verify_jwt=false ausente').toBeDefined();
    expect(linhaJustificativa).toContain('PROMO_EVENTOS_CRON_SECRET');
  });
});
