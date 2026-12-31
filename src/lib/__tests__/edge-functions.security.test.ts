import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Gate de segurança: toda Edge Function que instancia um cliente com
 * `SUPABASE_SERVICE_ROLE_KEY` (portanto ignora RLS) precisa provar a origem da
 * requisição antes de escrever no banco.
 *
 * Formas aceitas de prova:
 *  - validação de JWT do usuário (`getClaims` / `getUser` / header Authorization);
 *  - segredo de cron (`x-cron-secret` / `*_SECRET`);
 *  - autenticação de webhook (`authenticateWebhook`, HMAC ou token).
 *
 * Funções puramente informativas e sem escrita podem ser isentadas
 * explicitamente na lista abaixo — cada isenção precisa de justificativa.
 */

const FUNCTIONS_DIR = join(process.cwd(), 'supabase', 'functions');
const CONFIG_PATH = join(process.cwd(), 'supabase', 'config.toml');

/**
 * Endpoints privilegiados cobertos por esta rodada. A lista é explícita para
 * não transformar palavras presentes em CORS/comentários em falsa evidência de
 * autorização. Novos endpoints service_role devem entrar aqui junto ao teste.
 */
const FUNCOES_PRIVILEGIADAS_AUDITADAS: Record<string, RegExp> = {
  'bling-webhook': /authenticateWebhook\s*\(/,
  'compare-schemas': /exigirPapel\s*\(/,
  'send-push-notification': /exigirInternaOuUsuario\s*\(/,
  'send-device-alert': /exigirUsuario\s*\(/,
  'gerar-alertas': /exigirChamadaInterna\s*\(/,
  // timingSafeEqual(req.headers.get('x-mcp-secret'), secret) — index.ts:437.
  'mcp-query': /timingSafeEqual\s*\(\s*req\.headers\.get\(\s*'x-mcp-secret'\s*\)/,
  // Resgatadas da branch fix/codex-h111911-preserva-c696391 (trabalho de outro
  // agente que nunca foi mergeado). Cada guarda abaixo foi reconferida no
  // código do `main`, não copiada: a branch apontava
  // `receivedToken !== WEBHOOK_TOKEN` em asaas-webhook (hoje é
  // `segredosIguais`, comparação em tempo constante),
  // `exigirInternaOuUsuario` em gerar-resumo-financeiro-diario e
  // processar-fila-cobrancas (hoje é `exigirInternaOuUsuarioComPapel`) e
  // isentava `health` (hoje tem `exigirUsuario` com degradação para probe).
  'asaas-webhook': /segredosIguais\s*\(/,
  'bitrix24-webhook': /authenticateWebhook\s*\(/,
  'whatsapp-webhook': /authenticateWebhook\s*\(/,
  'calcular-slo-metrics-diario': /exigirChamadaInterna\s*\(/,
  // Sync do catalogo cClassTrib da RFB (etapa 79): job de pg_cron, sem JWT.
  'sync-catalogo-cclasstrib': /exigirChamadaInterna\s*\(/,
  'webhook-retry-worker': /exigirChamadaInterna\s*\(/,
  'expert-agent': /exigirUsuario\s*\(/,
  health: /exigirUsuario\s*\(/,
  'webhook-simulator': /exigirPapel\s*\(/,
  'gerar-resumo-financeiro-diario': /exigirInternaOuUsuarioComPapel\s*\(/,
  'processar-fila-cobrancas': /exigirInternaOuUsuarioComPapel\s*\(/,
};

const PADROES_AUTORIZACAO: readonly RegExp[] = [
  /exigirUsuario\s*\(/,
  /exigirPapel\s*\(/,
  /exigirChamadaInterna\s*\(/,
  /exigirInternaOuUsuario\s*\(/,
  /authenticateWebhook\s*\(/,
  /auth\.get(?:Claims|User)\s*\(/,
  // Provas de origem que já existiam no repo e não estavam na lista. Só
  // CHAMADAS que de fato comparam o segredo — ler um header ou conferir o
  // prefixo `Bearer ` não prova nada (um token inventado passaria), e o nome
  // de um header citado em `Access-Control-Allow-Headers` muito menos.
  /exigirInternaOuUsuarioComPapel\s*\(/,
  /exigirInternaOuPapel\s*\(/,
  // `exigirUsuarioComEmpresa` valida o JWT do usuário via `exigirUsuario`
  // e o vínculo com a empresa antes de qualquer escrita (auth-guard.ts).
  /exigirUsuarioComEmpresa\s*\(/,
  /segredosIguais\s*\(/,
  /timingSafeEqual\s*\(/,
  /verifyJwt\s*\(/,
];

/**
 * Provas revisadas uma a uma, para funções cuja comparação do segredo está
 * inline no `index.ts` em vez de num helper de `PADROES_AUTORIZACAO`. Cada
 * regex exige a COMPARAÇÃO, não a leitura: `startsWith('Bearer ')` sozinho
 * aceitaria qualquer token, e `headers.get('x-cron-secret')` sozinho idem.
 */
const PROVAS_ESPECIFICAS: Record<string, RegExp> = {
  // index.ts:1048-1056 — hash do bearer conferido contra scim_tokens ativo.
  'scim-server': /from\('scim_tokens'\)[\s\S]{0,300}eq\('token_hash'/,
  // index.ts:537-543 — x-cron-secret comparado a SEFAZ_CRON_SECRET.
  'sefaz-dfe-puxar': /provided !== cronSecret/,
  // index.ts:59 e :34 — comparação inline do segredo de cron.
  'sefaz-dfe-dispatcher': /headers\.get\('x-cron-secret'\) !== cronSecret/,
  'executar-regua-cobranca': /headers\.get\('x-cron-secret'\) !== cronSecret/,
  // index.ts:4-14 — recebedor da malha construído com os segredos de rotação;
  // a comparação HMAC (x-timestamp + corpo cru) fica em promo-tarefas/assinatura.ts.
  // A leitura do segredo pode passar por três helpers, todos fail-closed (sem
  // chave o handler responde 500 em vez de aceitar sem conferir): `lerSegredos`
  // (v1, lista por vírgula), `lerChaves`+`todasAsChaves` (v1 + chaves com nome,
  // envelope v2). O que o gate cobra é o handler nascer das chaves conferidas,
  // não o nome do helper.
  // PR #1522: o handler passou a nascer de `criarRecebedorComChaveDoChampions`
  // (chaveDoChampions.ts), que por dentro chama `criarHandlerRecebedor` duas
  // vezes — uma com a lista comum, outra só com a chave do Champions — e as
  // duas vêm de `todasAsChaves(lerChaves(...))`. A prova de origem continua a
  // mesma; muda só o nome da função que monta o handler.
  'eventos-inbox':
    /(?:lerSegredos|lerChaves|todasAsChaves)\s*\([\s\S]{0,400}?criar(?:HandlerRecebedor|RecebedorComChaveDoChampions)\s*\(/,
  // index.ts:46-64 — chave do consumidor em X-Indicadores-Chave; sem ela 401
  // (`credencial_ausente`) e, quando o RPC recusa o hash, 401
  // (`credencial_recusada`). A comparação real é o RPC contra
  // `indicadores_chaves_leitura`; o gate cobra que a ausência e a recusa
  // virem 401, não que o cabeçalho seja lido.
  'indicadores-360': /UNAUTHORIZED[\s\S]{0,600}(?:credencial_ausente|credencial_recusada)/,
  // tarefas-api/index.ts:16 e tarefas-inbox/index.ts:18 — handlers do kit
  // promo-tarefas autenticados pela assinatura HMAC (a comparação vive em
  // promo-tarefas/assinatura.ts, chamada pelo handler); o segredo vem de
  // PROMO_TAREFAS_WEBHOOK_SECRETS via lerSegredos, que falha fechado.
  'tarefas-api':
    /criarHandler\w*\s*\(\s*\{[\s\S]{0,300}(?:lerSegredos|lerChaves|todasAsChaves)\s*\(/,
  'tarefas-inbox':
    /criarHandler\w*\s*\(\s*\{[\s\S]{0,300}(?:lerSegredos|lerChaves|todasAsChaves)\s*\(/,
  // index.ts:15-19 — despachante (cópia vendor do kit) construído com o segredo
  // de cron; a comparação do `x-cron-secret` em tempo constante (`iguais()`)
  // acontece em promo-tarefas/eventos.ts ANTES de qualquer leitura da fila.
  // PR #970 passou a resolver o segredo por `resolverSegredoCron`, que tenta a
  // env primeiro e só então `integration_secrets.promo_eventos_cron`; sem
  // segredo em nenhuma das duas fontes o handler continua respondendo 500 em
  // vez de despachar, então a garantia original segue de pé.
  'eventos-despachante':
    /criarHandlerDespachante\s*\(\s*\{[\s\S]{0,200}segredoCron:\s*(?:await\s+)?(?:\w+\(\s*)?Deno\.env\.get\('PROMO_EVENTOS_CRON_SECRET'\)/,
};

/**
 * `supabase/config.toml` é a única fonte sobre o que a borda do Supabase
 * valida: `verify_jwt = false` significa que a requisição chega SEM nenhuma
 * checagem de JWT e a prova de origem precisa estar no código da função.
 * Devolve `null` quando a função não declara a chave (aí vale o padrão da
 * plataforma, `true`).
 */
function verifyJwtExplicito(nome: string): boolean | null {
  if (!existsSync(CONFIG_PATH)) return null;
  const config = readFileSync(CONFIG_PATH, 'utf8');
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // `[^\[]` em vez de `[\s\S]`: a busca não pode atravessar o cabeçalho da
  // seção seguinte, senão uma função que omite `verify_jwt` herdaria o valor
  // declarado para a próxima. Como efeito colateral a âncora achou 56 seções
  // com `verify_jwt = false` onde a versão de 160 caracteres achava 52.
  const achado = config.match(
    new RegExp(String.raw`\[functions\.${escapado}\][^\[]{0,400}?verify_jwt\s*=\s*(true|false)`)
  );
  return achado ? achado[1] === 'true' : null;
}

function usaPrivilegioElevado(src: string): boolean {
  // `makeAdminClient()` (_shared/sefaz/pfx.ts:42-45) também devolve cliente com
  // SUPABASE_SERVICE_ROLE_KEY. Sem ele, sefaz-dfe-puxar saía do conjunto
  // avaliado e remover a validação de SEFAZ_CRON_SECRET passaria verde.
  return /\bSUPABASE_SERVICE_ROLE_KEY\b|\bserviceClient\s*\(|\bclientDeServico\s*\(|\bmakeAdminClient\s*\(/.test(
    src
  );
}

function temProvaDeOrigem(src: string, nome?: string): boolean {
  if (PADROES_AUTORIZACAO.some((padrao) => padrao.test(src))) return true;
  const especifica = nome ? PROVAS_ESPECIFICAS[nome] : undefined;
  return especifica ? especifica.test(src) : false;
}

/**
 * Dívida conhecida, não licença: estas três têm `verify_jwt = false` E
 * `service_role` E nenhuma prova de origem no código. Ficam listadas para o
 * gate abaixo ser verde hoje e só poder ENCOLHER — qualquer função nova nessa
 * situação reprova, e consertar uma destas obriga a tirá-la daqui (o teste
 * cobra que cada item da lista ainda esteja de fato sem prova).
 */
const PENDENTES_AUDITORIA_ORIGEM: Record<string, string> = {
  'sso-initiate': 'Início de SSO, anterior ao login; auditar se o service_role é necessário.',
  'validate-ip-geo': 'Chamada antes da sessão existir (allowlist de IP/país no login).',
  'whatsapp-ia-proativo': 'Consome IA paga com service_role e nenhuma prova de origem.',
};

function listarFuncoes(): string[] {
  if (!existsSync(FUNCTIONS_DIR)) return [];
  return readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .filter((nome) => existsSync(join(FUNCTIONS_DIR, nome, 'index.ts')));
}

describe('Edge Functions — superfície com service_role', () => {
  const funcoes = listarFuncoes();

  it('encontra as edge functions do projeto', () => {
    expect(funcoes.length).toBeGreaterThan(0);
  });

  it('as funções privilegiadas auditadas provam a origem antes da ação', () => {
    const desprotegidas = Object.entries(FUNCOES_PRIVILEGIADAS_AUDITADAS).filter(
      ([nome, padrao]) => {
        expect(funcoes).toContain(nome);
        const src = readFileSync(join(FUNCTIONS_DIR, nome, 'index.ts'), 'utf8');
        return (
          !padrao.test(src) || !PADROES_AUTORIZACAO.some((autorizacao) => autorizacao.test(src))
        );
      }
    );

    expect(
      desprotegidas,
      `Funções privilegiadas sem guarda concreta: ${desprotegidas.map(([nome]) => nome).join(', ')}`
    ).toEqual([]);
  });

  it('webhooks públicos autenticam a origem e falham fechados', () => {
    const webhooks = funcoes.filter((nome) => nome.endsWith('-webhook'));
    expect(webhooks.length).toBeGreaterThan(0);

    const semGuarda = webhooks.filter((nome) => {
      const src = readFileSync(join(FUNCTIONS_DIR, nome, 'index.ts'), 'utf8');
      return !/authenticateWebhook|hmac|signature|access-token|x-webhook-token/i.test(src);
    });

    expect(semGuarda, `Webhooks sem validação de origem: ${semGuarda.join(', ')}`).toEqual([]);
  });

  it('não aceita header citado só no CORS como prova de origem', () => {
    const falsoPositivo = `
      const corsHeaders = {
        'Access-Control-Allow-Headers': 'authorization, x-cron-secret, x-mcp-secret',
      };
    `;
    expect(temProvaDeOrigem(falsoPositivo)).toBe(false);
  });

  it('toda função com verify_jwt=false e service_role prova a origem no código', () => {
    const expostas = funcoes.filter((nome) => {
      if (verifyJwtExplicito(nome) !== false) return false;
      const src = readFileSync(join(FUNCTIONS_DIR, nome, 'index.ts'), 'utf8');
      return usaPrivilegioElevado(src) && !temProvaDeOrigem(src, nome);
    });

    const novas = expostas.filter((nome) => !(nome in PENDENTES_AUDITORIA_ORIGEM));
    expect(
      novas,
      `Função com verify_jwt=false + service_role e sem prova de origem: ${novas.join(', ')}`
    ).toEqual([]);

    // O inverso: item da lista que já ganhou prova precisa sair dela, senão a
    // dívida "some" sem ninguém notar e a lista deixa de medir qualquer coisa.
    const jaResolvidas = Object.keys(PENDENTES_AUDITORIA_ORIGEM).filter(
      (nome) => !expostas.includes(nome)
    );
    expect(
      jaResolvidas,
      `Já têm prova de origem — remova de PENDENTES_AUDITORIA_ORIGEM: ${jaResolvidas.join(', ')}`
    ).toEqual([]);
  });

  it('o helper de webhook nunca aceita requisição sem segredo configurado', () => {
    const helper = readFileSync(join(FUNCTIONS_DIR, '_shared', 'webhook-auth.ts'), 'utf8');
    // Segredo ausente precisa resultar em rejeição explícita, não em bypass.
    expect(helper).toMatch(/secret_not_configured/);
    expect(helper).toMatch(/503/);
  });
});
