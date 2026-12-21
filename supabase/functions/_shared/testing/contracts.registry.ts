/**
 * E-163: registro único de contratos das Edge Functions.
 *
 * `FUNCOES` lista TODAS as pastas de `supabase/functions` com:
 *  - `kind`: como o corpo é lido (`json`, `text` bruto p/ assinatura, `form`
 *    multipart/urlencoded, `none`);
 *  - `auth`: prova de origem exigida (`jwt` do usuário, `secret` compartilhado
 *    ou token de serviço, `hmac` do corpo bruto, `public`);
 *  - `verifyJwt`: espelho de `supabase/config.toml` — o teste do registry
 *    reprova se divergir, então ligar/desligar `verify_jwt` obriga a revisar a
 *    linha daqui.
 *
 * `CONTRATOS` traz, para as funções já no padrão `createHandler(deps)`
 * (E-160), o `RequestSchema` (E-162) e como montar o handler REAL com fakes do
 * harness (E-161). É o que a matriz de contrato (E-165) e as fixtures válidas
 * (E-164, `<fn>/__contracts__/valid/*.json`) percorrem.
 *
 * Função nova sem linha aqui reprova `contracts.registry_test.ts`.
 */
import type { ZodTypeAny } from '../zod.ts';
import {
  fakeEnv,
  fakeSupabase,
  type Handler,
  hmacHex,
  rpcsWebhook,
  signHmac,
} from './contract-harness.ts';

export type Kind = 'json' | 'text' | 'form' | 'none';
export type Auth = 'jwt' | 'secret' | 'hmac' | 'public';

export interface Montagem {
  handler: Handler;
  /** Headers de autenticação para o corpo bruto (HMAC cobre os bytes). */
  autenticar: (corpoBruto: string) => Promise<Record<string, string>>;
  path?: string;
}

export interface CasoContrato {
  schema: () => Promise<ZodTypeAny>;
  /** Handler real com fakes novos a cada chamada (sem estado entre casos). */
  montar: () => Promise<Montagem>;
  /** Status aceitos para uma fixture válida. */
  sucesso: readonly number[];
  /**
   * Corpo vazio/ilegível vira `{}` em vez de 422 (cron que chama sem corpo).
   * A matriz (E-165) afirma o sucesso nesses casos em vez do 422.
   */
  toleraCorpoInvalido?: boolean;
}

export interface EntradaRegistry {
  name: string;
  kind: Kind;
  auth: Auth;
  verifyJwt: boolean;
  contrato?: CasoContrato;
}

/** [nome, kind, auth, verify_jwt] — ordem alfabética, uma linha por pasta. */
const FUNCOES: ReadonlyArray<readonly [string, Kind, Auth, boolean]> = [
  ['aceitar-convite', 'json', 'jwt', true],
  ['analise-fluxo-ia', 'json', 'jwt', false],
  ['analise-preditiva', 'json', 'jwt', true],
  ['analyze-document', 'json', 'jwt', false],
  ['api-keys-manage', 'json', 'jwt', false],
  ['asaas-proxy', 'json', 'jwt', false],
  ['asaas-webhook', 'text', 'secret', false],
  ['benchmarking-setorial', 'json', 'jwt', false],
  ['bitrix24-sync', 'json', 'jwt', true],
  ['bitrix24-webhook', 'form', 'hmac', false], // E-170: JSON ou form-urlencoded
  ['bling-proxy', 'json', 'jwt', false],
  ['bling-webhook', 'text', 'hmac', false],
  ['calcular-health-score-operacional', 'json', 'jwt', true],
  ['calcular-slo-metrics-diario', 'none', 'secret', false],
  ['calculo-iva', 'json', 'jwt', true],
  ['categorizar-despesa', 'json', 'jwt', false],
  ['ci-security-gate-log', 'json', 'secret', false],
  ['cnpja-lookup', 'json', 'jwt', false],
  ['comparar-benchmark-setorial', 'json', 'jwt', true],
  ['compare-schemas', 'none', 'jwt', false],
  ['conciliacao-ia', 'json', 'jwt', true],
  ['conciliacao-proxy', 'json', 'jwt', true],
  ['consulta-tributaria', 'json', 'jwt', true],
  ['contabilizar-evento', 'json', 'jwt', true],
  ['convidar-contador', 'text', 'jwt', true],
  ['convidar-usuario', 'json', 'jwt', false],
  ['copilot-global', 'json', 'jwt', true],
  ['copilot-tributario', 'json', 'jwt', true],
  ['credito-analise', 'json', 'jwt', false],
  ['credito-solicitacao', 'text', 'hmac', false],
  ['decidir-regime', 'json', 'jwt', false],
  ['detectar-anomalias-financeiras', 'json', 'jwt', true],
  ['digest-silenciamentos-erro', 'json', 'secret', false],
  ['enviar-alerta-email', 'json', 'secret', false],
  ['enviar-sms-cobranca', 'json', 'jwt', false],
  ['enviar-bitrix24-tributario', 'json', 'jwt', false],
  ['enviar-convite-organizacao', 'json', 'jwt', true],
  ['enviar-digest-conformidade', 'json', 'jwt', true],
  ['enviar-relatorios-tributarios-agendados', 'none', 'secret', false],
  ['eventos-despachante', 'json', 'secret', false], // cron autentica por x-cron-secret e verify_jwt = false
  ['eventos-inbox', 'text', 'hmac', false], // RB-009: cópia do promo-tarefas; HMAC sobre x-timestamp + corpo
  ['executar-analise-preditiva', 'none', 'secret', false],
  ['executar-fechamento-tributario', 'json', 'jwt', true],
  ['executar-regua-cobranca', 'json', 'secret', false],
  ['executar-relatorios', 'json', 'jwt', false],
  ['expert-agent', 'json', 'jwt', false],
  ['exportar-sped-contribuicoes', 'json', 'jwt', true],
  ['external-data', 'none', 'jwt', false],
  ['gerar-acoes-recomendadas', 'json', 'jwt', true],
  ['gerar-alertas', 'json', 'secret', false],
  ['gerar-alertas-dispatcher', 'text', 'secret', false], // exigirChamadaInterna: cron/serviço
  ['gerar-alertas-tributarios', 'none', 'secret', false],
  ['gerar-dre-tributaria', 'json', 'jwt', false],
  ['gerar-heatmap-tributario', 'json', 'jwt', false],
  ['gerar-pacote-evidencias', 'json', 'jwt', true],
  ['gerar-pdf-tributario', 'json', 'jwt', false],
  ['gerar-relatorio-anual', 'json', 'jwt', false],
  ['gerar-resumo-executivo-semanal', 'json', 'jwt', true],
  ['gerar-resumo-financeiro-diario', 'none', 'jwt', true],
  ['gerar-snapshots-conformidade', 'json', 'jwt', true],
  ['gerar-sped-ecd', 'json', 'jwt', true],
  ['gerar-sped-ecf', 'json', 'jwt', true],
  ['get-mapbox-token', 'none', 'jwt', true],
  ['get-vapid-key', 'none', 'public', false],
  ['guardar-xml-nfe-autorizada', 'json', 'jwt', false],
  ['health', 'none', 'jwt', false],
  ['insights-relatorio', 'json', 'jwt', false],
  ['log-sped-bitrix24', 'json', 'jwt', true],
  ['mcp-query', 'none', 'secret', false],
  ['mfa-sessoes', 'json', 'jwt', true],
  ['monitor-health', 'none', 'secret', false],
  ['monitorar-erros-frontend', 'json', 'secret', false],
  ['n8n-callback', 'text', 'hmac', false],
  ['n8n-dispatch', 'json', 'secret', false],
  ['nfe-upload-certificado', 'json', 'jwt', true],
  ['nfe-vinculo-proxy', 'json', 'jwt', true],
  ['notify-performance-alert', 'json', 'secret', false],
  ['notify-saved-filter', 'json', 'jwt', true],
  ['observabilidade-banco', 'json', 'jwt', true],
  ['open-finance', 'json', 'jwt', true],
  ['overlay-rejeicoes-auditoria', 'json', 'jwt', true],
  ['portal-cliente', 'json', 'public', false],
  ['prever-carga-tributaria', 'json', 'jwt', false],
  ['processar-fila-cobrancas', 'none', 'jwt', true],
  ['processar-nf-ocr', 'json', 'jwt', true],
  ['processar-solicitacao-lgpd', 'json', 'jwt', true],
  ['projecao-reforma', 'json', 'jwt', true],
  ['receber-venda-aprovada', 'text', 'hmac', false],
  ['relatorio-diario-anomalias', 'json', 'jwt', true],
  ['reprocessar-creditos-ibscbs', 'none', 'secret', false],
  ['registro-operacional', 'json', 'jwt', true],
  ['scim-server', 'json', 'secret', false],
  ['sefaz-dfe-dispatcher', 'none', 'secret', false],
  ['sefaz-dfe-puxar', 'text', 'secret', false],
  ['sefaz-manifestar', 'json', 'jwt', true],
  ['send-device-alert', 'json', 'jwt', false],
  ['send-push-notification', 'json', 'jwt', false],
  ['simular-presumido', 'json', 'jwt', true],
  ['simular-real', 'json', 'jwt', true],
  ['simular-simples', 'json', 'jwt', true],
  ['sincronizar-anomalia-bitrix24', 'json', 'jwt', true],
  ['sincronizar-elisao-tarefa', 'json', 'jwt', false],
  ['sincronizar-espelho-fontes', 'json', 'secret', false],
  ['sso-callback', 'form', 'jwt', false],
  ['sso-generate-metadata', 'json', 'jwt', true],
  ['sso-initiate', 'json', 'public', false],
  ['sso-logout', 'json', 'jwt', false],
  ['sso-test-login', 'json', 'jwt', true],
  ['sso-validate-config', 'json', 'jwt', true],
  ['tarefas-api', 'text', 'hmac', false], // RB-024: sistema dono das tarefas; HMAC x-timestamp + corpo
  ['tarefas-inbox', 'text', 'hmac', false], // RB-024: recebe os eventos da malha e abre/conclui tarefas
  ['sync-aliquota-referencia', 'none', 'secret', false],
  ['sync-catalogo-cclasstrib', 'none', 'secret', false],
  ['sync-catalogo-ncm-nbs', 'none', 'secret', false],
  ['sync-fundamentacao-legal', 'none', 'secret', false],
  ['sync-profile-to-bitrix', 'text', 'jwt', true],
  ['tarefas-api', 'json', 'secret', false], // API do sistema dono das tarefas; HMAC pelo segredo do kit
  ['tarefas-inbox', 'text', 'hmac', false], // recebedor do dono das tarefas; HMAC sobre x-timestamp + corpo
  ['upload-anexo', 'form', 'jwt', true],
  ['validar-token-contador', 'json', 'jwt', false],
  ['validate-ip-geo', 'json', 'public', false],
  ['verificar-conformidade-fiscal', 'json', 'jwt', true],
  ['webauthn-autenticacao', 'json', 'jwt', true],
  ['webauthn-registro', 'json', 'jwt', true],
  ['webhook-replay', 'json', 'jwt', false],
  ['webhook-retry-worker', 'json', 'secret', false],
  ['webhook-simulator', 'json', 'jwt', true],
  ['whatsapp-ai-analyzer', 'json', 'jwt', true],
  ['whatsapp-ia-proativo', 'json', 'jwt', false],
  ['whatsapp-webhook', 'text', 'hmac', false],
];

const SEGREDO = 'segredo-de-teste-contrato';
const UUID_USUARIO = '11111111-1111-4111-8111-111111111111';
const UUID_ELISAO = '44444444-4444-4444-8444-444444444444';

/** Segredo de webhook em `integration_secrets`, como `resolveSecret` lê. */
/** Empresa usada pelas fixtures de webhook (ver bling-webhook/__contracts__). */
const EMPRESA_FIXTURE = 'empresa-anonimizada-0001';

function bancoDeWebhook(provedor: string) {
  return fakeSupabase({
    tabelas: {
      integration_secrets: [
        {
          chave: `${provedor}_webhook_secret`,
          valor: SEGREDO,
        },
      ],
      // O bling-webhook grava alerta roteado por empresa (criarAlertaBling):
      // sem empresa conectada e sem destinatário o evento vira retry.
      ...(provedor === 'bling'
        ? {
            bling_tokens: [{ empresa_id: EMPRESA_FIXTURE }],
            profiles: [
              {
                id: '00000000-0000-4000-8000-000000000001',
                empresa_id: EMPRESA_FIXTURE,
                role: 'admin',
              },
            ],
          }
        : {}),
    },
    unicos: { webhook_nonce: ['source', 'nonce'] },
    rpc: rpcsWebhook(),
  });
}

function webhookHmac(provedor: 'bling' | 'bitrix24' | 'whatsapp', fn: string): CasoContrato {
  return {
    schema: async () => (await import(`../../${fn}/schema.ts`)).RequestSchema,
    montar: async () => {
      const { createHandler } = await import(`../../${fn}/index.ts`);
      const banco = bancoDeWebhook(provedor);
      return {
        handler: createHandler({
          supabase: () => banco.client,
          env: () => undefined,
        }),
        autenticar: (corpo) => signHmac(SEGREDO, corpo, provedor),
      };
    },
    sucesso: [200],
  };
}

const CONTRATOS: Readonly<Record<string, CasoContrato>> = {
  'asaas-webhook': {
    schema: async () => (await import('../../asaas-webhook/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../asaas-webhook/index.ts');
      const banco = fakeSupabase({
        // Pagamento sem título local precisa da empresa (COB-06).
        tabelas: { empresas: [{ id: 'emp-1', ativo: true }] },
        rpc: rpcsWebhook(),
      });
      const env = fakeEnv({ ASAAS_WEBHOOK_TOKEN: SEGREDO });
      return {
        handler: createHandler({ supabase: () => banco.client, env: env.get }),
        autenticar: async () => ({ 'asaas-access-token': SEGREDO }),
      };
    },
    sucesso: [200],
  },
  'bling-webhook': webhookHmac('bling', 'bling-webhook'),
  'bitrix24-webhook': webhookHmac('bitrix24', 'bitrix24-webhook'),
  'whatsapp-webhook': webhookHmac('whatsapp', 'whatsapp-webhook'),
  'n8n-callback': {
    schema: async () => (await import('../../n8n-callback/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../n8n-callback/index.ts');
      const banco = fakeSupabase();
      return {
        handler: createHandler({
          getEnv: fakeEnv({ N8N_CALLBACK_SECRET: SEGREDO }).get,
          readBytes: async (req: Request) => new Uint8Array(await req.arrayBuffer()),
          admin: banco.client,
          // E-171: rate limit coberto em n8n-callback/index.test.ts; aqui sempre libera.
          rateLimit: async () => null,
          // E-179: a idempotência atômica é coberta em n8n-callback/index.test.ts.
          processar: async () => ({
            claim: {
              id: 'wh-contract',
              status: 'success',
              attempts: 1,
              alreadyProcessed: false,
            },
            result: { ok: true },
          }),
        }),
        autenticar: async (corpo) => ({
          'x-n8n-signature': `sha256=${await hmacHex(SEGREDO, corpo)}`,
        }),
      };
    },
    sucesso: [200],
  },
  'ci-security-gate-log': {
    schema: async () => (await import('../../ci-security-gate-log/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../ci-security-gate-log/index.ts');
      return {
        handler: createHandler({
          getEnv: fakeEnv({ CI_GATE_LOG_SECRET: SEGREDO }).get,
          readJson: (req: Request) => req.json(),
          insertRows: async (rows: unknown[]) => ({
            error: null,
            count: rows.length,
          }),
        }),
        autenticar: async () => ({ 'x-ci-gate-secret': SEGREDO }),
      };
    },
    sucesso: [200, 201],
  },
  'conciliacao-proxy': {
    schema: async () => (await import('../../conciliacao-proxy/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../conciliacao-proxy/index.ts');
      const banco = fakeSupabase({
        rpc: {
          confirmar_conciliacao_manual: () => null,
          desfazer_conciliacao_manual: () => null,
        },
      });
      return {
        handler: createHandler({
          verifyJwt: async () => ({ userId: UUID_USUARIO }),
          admin: banco.client,
        }),
        autenticar: async () => ({ Authorization: 'Bearer jwt-de-teste' }),
      };
    },
    sucesso: [200],
  },
  'credito-solicitacao': {
    schema: async () => (await import('../../credito-solicitacao/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../credito-solicitacao/index.ts');
      const banco = fakeSupabase();
      return {
        handler: createHandler({
          supabase: () => banco.client,
          env: fakeEnv({ CHAMPIONS_CREDITO_WEBHOOK_SECRET: SEGREDO }).get,
        }),
        autenticar: async (corpo) => ({
          'x-webhook-signature': `sha256=${await hmacHex(SEGREDO, corpo)}`,
        }),
      };
    },
    sucesso: [200],
  },
  'receber-venda-aprovada': {
    schema: async () => (await import('../../receber-venda-aprovada/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../receber-venda-aprovada/index.ts');
      const banco = fakeSupabase({
        tabelas: { vendas_recebidas: [] },
      });
      return {
        handler: createHandler({
          supabase: () => banco.client,
          env: fakeEnv({ CHAMPIONS_VENDA_WEBHOOK_SECRET: SEGREDO }).get,
        }),
        autenticar: async (corpo) => ({
          'x-webhook-signature': `sha256=${await hmacHex(SEGREDO, corpo)}`,
        }),
      };
    },
    sucesso: [201],
  },
  'sincronizar-elisao-tarefa': {
    schema: async () => (await import('../../sincronizar-elisao-tarefa/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../sincronizar-elisao-tarefa/index.ts');
      const banco = fakeSupabase({
        tabelas: {
          elisao_tarefas_acionaveis: [
            {
              id: UUID_ELISAO,
              titulo: 'Revisar creditos de IBS/CBS',
              descricao: 'Oportunidade identificada na auditoria de creditos',
              valor_envolvido: 62000,
              prazo: '2026-03-31',
              tipo: 'credito',
              tipo_oportunidade: 'elisao',
            },
          ],
        },
      });
      return {
        handler: createHandler({
          verifyJwt: async () => ({ userId: UUID_USUARIO }),
          admin: banco.client,
          agora: () => new Date('2026-01-05T12:00:00.000Z'),
        }),
        autenticar: async () => ({ Authorization: 'Bearer jwt-de-teste' }),
      };
    },
    sucesso: [200],
  },
  'sincronizar-espelho-fontes': {
    schema: async () => (await import('../../sincronizar-espelho-fontes/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../sincronizar-espelho-fontes/index.ts');
      const banco = fakeSupabase({
        tabelas: {
          integration_secrets: [
            {
              chave: 'sincronizar_espelho',
              valor: SEGREDO,
            },
          ],
        },
      });
      return {
        handler: createHandler({
          supabase: () => banco.client,
          // Sem credencial de fonte externa: a função não chama a rede.
          env: fakeEnv({}).get,
        }),
        autenticar: async () => ({ 'x-internal-secret': SEGREDO }),
      };
    },
    sucesso: [200, 207, 500],
    toleraCorpoInvalido: true,
  },
  'convidar-usuario': {
    schema: async () => (await import('../../convidar-usuario/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../convidar-usuario/index.ts');
      const banco = fakeSupabase({
        rpc: { rate_limit_check: () => [{ permitido: true, contagem: 1 }] },
        auth: {
          admin: {
            inviteUserByEmail: async () => ({
              data: { user: { id: crypto.randomUUID() } },
              error: null,
            }),
            deleteUser: async () => ({ data: null, error: null }),
          },
        },
      });
      const { checkRateLimit } = await import('../rate-limit.ts');
      return {
        handler: createHandler({
          exigirPapel: async () => ({
            ok: true,
            dados: {
              userId: UUID_USUARIO,
              email: 'a@e.test',
              token: 't',
              clientDoUsuario: {} as never,
            },
          }),
          clientDeServico: () => banco.client as never,
          appBaseUrl: () => 'https://app.promo-finance.com',
          registrarErro: () => undefined,
          verificarRateLimit: checkRateLimit as never,
        }),
        autenticar: async () => ({}),
      };
    },
    sucesso: [201],
  },
  'sso-logout': {
    schema: async () => (await import('../../sso-logout/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../sso-logout/index.ts');
      const banco = fakeSupabase({
        // Contador de rate limit liberado: a matriz E-165 dispara dezenas de
        // casos seguidos pelo mesmo IP de teste e estourava o limite de 30
        // antes de chegar na validação de payload que o caso afirma.
        rpc: { rate_limit_check: () => [{ permitido: true, contagem: 1 }] },
        tabelas: {
          sso_providers: [
            {
              id: 'prov-entra',
              nome: 'Entra ID',
              tipo: 'oidc',
              slo_url: 'https://idp.test/logout',
              client_id: 'c',
            },
          ],
        },
      });
      return {
        handler: createHandler({
          claimsDoToken: async () => ({ sub: UUID_USUARIO, email: 'a@e.test' }),
          supabase: () => banco.client,
          fetch: () => Promise.reject(new Error('sem rede')),
        }),
        autenticar: async () => ({ Authorization: 'Bearer jwt-de-teste' }),
      };
    },
    sucesso: [200],
  },
  'webhook-retry-worker': {
    schema: async () => (await import('../../webhook-retry-worker/schema.ts')).RequestSchema,
    montar: async () => {
      const { createHandler } = await import('../../webhook-retry-worker/index.ts');
      const banco = fakeSupabase({
        rpc: { webhook_dequeue_retries: () => [] },
      });
      return {
        handler: createHandler({
          supabase: () => banco.client,
          env: () => undefined,
          exigirChamadaInterna: async () => ({
            ok: true,
            dados: { origem: 'service_role' },
          }),
          fetch: () => Promise.reject(new Error('sem rede')),
        }),
        autenticar: async () => ({ Authorization: 'Bearer service-role' }),
      };
    },
    sucesso: [200],
    // `req.json().catch(() => ({}))`: o pg_cron chama sem corpo.
    toleraCorpoInvalido: true,
  },
};

export const REGISTRY: readonly EntradaRegistry[] = FUNCOES.map(
  ([name, kind, auth, verifyJwt]) => ({
    name,
    kind,
    auth,
    verifyJwt,
    ...(CONTRATOS[name] ? { contrato: CONTRATOS[name] } : {}),
  })
);

/** Nomes em `CONTRATOS` que não existem em `FUNCOES` (erro de digitação). */
export const CONTRATOS_ORFAOS: readonly string[] = Object.keys(CONTRATOS).filter(
  (n) => !FUNCOES.some(([nome]) => nome === n)
);

/** Pasta das fixtures válidas de uma função (E-164). */
export function pastaFixtures(nome: string): URL {
  return new URL(`../../${nome}/__contracts__/valid/`, import.meta.url);
}
