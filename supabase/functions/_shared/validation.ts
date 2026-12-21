import { z } from './zod.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger, LogLevel } from './logger.ts';
import { corsHeaders, corsHeadersPara } from './cors.ts';
import { erros, problem } from './http-errors.ts';

/**
 * Headers CORS — delegados a `_shared/cors.ts` (fonte única).
 *
 * A allowlist vem de `ALLOWED_ORIGINS` (env, separada por vírgula) caindo no
 * domínio de produção + localhost de dev. `buildCorsHeaders(req)` ecoa o
 * `Origin` permitido da requisição — preferir a `corsHeaders` estático.
 */
export { corsHeaders };
export const buildCorsHeaders = corsHeadersPara;

const logger = createLogger('Validation');

export function validatePayload<T>(
  schema: z.ZodSchema<T>,
  payload: unknown,
  functionName = 'unknown',
  req?: Request
):
  | {
      success: true;
      data: T;
    }
  // `details` (o ZodError) fica para os poucos handlers que montam o 422 pelo
  // próprio caminho auditado; o normal é devolver `response` direto.
  | { success: false; details: unknown; response: Response } {
  const result = schema.safeParse(payload);
  if (result.success) {
    return { success: true, data: result.data };
  }

  logger.warn(`Payload inválido em ${functionName}`, {
    errors: result.error.errors,
    payload_preview: typeof payload === 'object' ? JSON.stringify(payload).slice(0, 500) : payload,
  });

  return {
    success: false,
    details: result.error,
    // O handler repassa esta Response direto: o 422 sai garantido pelo
    // modulo de erros e nao depende de ninguem inspecionar `error`.
    response: erros.validacao(req, result.error),
  };
}

/**
 * Lê o corpo JSON da requisição devolvendo 422 em vez de deixar o parser
 * estourar. Sem isso o erro cru do parser sobe até o catch do handler, que
 * responde 500: `withEdgeObservability` conta status >= 500 como erro, logo
 * um corpo truncado (retry de provedor, integração instável, chamada
 * malformada do app) inflava a taxa de erro e o p95 que alimentam o SLO
 * diário, o health score e os alertas de performance.
 *
 * Resgatado de `fix/codex-h111911-preserva-c696391` (trabalho de outro agente
 * que nunca foi mergeado). A assinatura difere da original: `functionName`
 * vem antes de `headers`, que passa a ser opcional e cai em
 * `corsHeadersPara(req)` — assim o call site não precisa ter uma variável
 * de CORS em escopo.
 */
export async function parseJsonBody(
  req: Request,
  functionName = 'unknown',
  headers?: Record<string, string>
): Promise<{ success: true; data: unknown } | { success: false; response: Response }> {
  try {
    return { success: true, data: await req.json() };
  } catch (error) {
    logger.warn(`JSON malformado em ${functionName}`, {
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      success: false,
      response: erros.jsonInvalido(req, headers),
    };
  }
}

export function createErrorResponse(
  message: string,
  status = 400,
  details?: unknown,
  req?: Request
) {
  return problem(req, 'INTERNAL', message, undefined, { details }, status);
}

/**
 * Deduplica webhooks baseados em ID do provedor para evitar processamento duplo.
 */
export async function isWebhookProcessed(
  supabase: ReturnType<typeof createClient>,
  tableName: string,
  providerIdColumn: string,
  providerId: string,
  provider: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from(tableName)
    .select('id')
    .eq(providerIdColumn, providerId)
    .eq('processed', true)
    .limit(1);

  if (error) {
    console.warn(`[webhook-dedup] Falha ao verificar idempotência para ${provider}:`, error);
    return false;
  }

  return !!(data && data.length > 0);
}

// Schemas

export const WebhookIdempotencySchema = z.object({
  id: z.string().optional(),
  provider: z.string().optional(),
  processed: z.boolean().default(false),
  error_message: z.string().optional().nullable(),
});

export const AsaasWebhookSchema = z
  .object({
    event: z.string(),
    // COB-06: os campos abaixo são usados para registrar o pagamento órfão
    // (sem vínculo local) em vez de descartá-lo. Todos opcionais: o Asaas muda
    // o payload entre versões e campo ausente não pode derrubar o evento.
    payment: z
      .object({
        id: z.string(),
        status: z.string().optional(),
        customer: z.string().optional(),
        billingType: z.string().optional(),
        value: z.number().optional(),
        netValue: z.number().optional(),
        dueDate: z.string().optional(),
        paymentDate: z.string().optional(),
        confirmedDate: z.string().optional(),
        clientPaymentDate: z.string().optional(),
        description: z.string().optional(),
        externalReference: z.string().optional(),
        invoiceUrl: z.string().optional(),
        invoiceNumber: z.string().optional(),
        bankSlipUrl: z.string().optional(),
      })
      .optional(),
    transfer: z
      .object({
        id: z.string(),
        status: z.string().optional(),
        transactionReceiptUrl: z.string().optional(),
      })
      .optional(),
    id: z.string().optional(),
  })
  // E-169: payload real do Asaas traz chaves extras (dateCreated, account…);
  // .strip() descarta e o handler registra quais chegaram (unknownKeys).
  .strip();
export const AsaasWebhookV2Schema = AsaasWebhookSchema.extend({
  id: z.string().trim().min(1),
}).strip();

export const BlingWebhookSchema = z
  .object({
    eventId: z.string().trim().min(1).optional(),
    date: z.string().datetime().optional(),
    version: z.union([z.string().trim().min(1), z.number()]).optional(),
    companyId: z.union([z.string().trim().min(1), z.number()]).optional(),
    event: z.string().trim().min(1),
    module: z.string().optional(),
    data: z.record(z.any()),
    retries: z.number().optional(),
  })
  .strict();
export const BlingWebhookV2Schema = BlingWebhookSchema.extend({
  eventId: z.string().trim().min(1),
}).strict();

export const Bitrix24WebhookSchema = z
  .object({
    event: z.string(),
    data: z.object({
      FIELDS: z.record(z.any()),
    }),
    ts: z.string().optional(),
    auth: z
      .object({
        domain: z.string().optional(),
        client_endpoint: z.string().optional(),
        server_endpoint: z.string().optional(),
        member_id: z.string().optional(),
        application_token: z.string().optional(),
      })
      .optional(),
  })
  // E-169: o Bitrix24 manda chaves extras (event_handler_id…) — tolerar e logar.
  .strip();
export const Bitrix24WebhookV2Schema = Bitrix24WebhookSchema.extend({
  event_id: z.string().trim().min(1),
}).strip();

export const AsaasProxySchema = z
  .object({
    action: z.string(),
    data: z.record(z.any()).optional(),
  })
  .strict();

export const BlingProxySchema = z
  .object({
    action: z.string(),
  })
  .passthrough();

export const AnalyzeDocumentSchema = z
  .object({
    fileName: z.string(),
    fileType: z.string(),
    fileContent: z.string(), // base64
  })
  .strict();

export const WhatsappWebhookSchema = z
  .object({
    event: z.string(),
    messageId: z.string().optional(),
    status: z.string().optional(),
    from: z.string(),
    text: z.string().optional(),
  })
  // E-169: provedores (WPPConnect, Meta…) anexam chaves extras — tolerar e logar.
  .strip();
export const WhatsappWebhookV2Schema = WhatsappWebhookSchema.extend({
  messageId: z.string().trim().min(1),
}).strip();

export const CnpjaLookupSchema = z
  .object({
    cnpj: z.string().min(14),
    /** Reconsulta manual: ignora o cache e chama o provedor (o rate limit continua valendo). */
    force: z.boolean().optional(),
    /**
     * FIS-35 — só responde do cache: não chama o provedor nem consome rate limit.
     * Usado para exibir a situação cadastral já conhecida ao abrir o cadastro.
     */
    somenteCache: z.boolean().optional(),
  })
  .strict();

export const EnviarAlertaEmailSchema = z
  .object({
    tipo: z.enum(['vencimento', 'inadimplencia', 'aprovacao', 'ruptura', 'asaas_failure']),
    destinatario: z.string().email(),
    dados: z.object({
      titulo: z.string(),
      mensagem: z.string(),
      valor: z.number().optional(),
      dataVencimento: z.string().optional(),
      urlAcao: z.string().optional(),
    }),
  })
  .strict();

export const OptionalEmpresaIdSchema = z
  .object({
    empresa_id: z.string().uuid().optional().nullable(),
  })
  .strict();

export const BenchmarkingSetorialSchema = z
  .object({
    metricas: z.record(z.any()),
    setor: z.string().optional(),
  })
  .strict();

export const Bitrix24SyncSchema = z
  .object({
    action: z.enum([
      'sync_deals',
      'sync_deals_all',
      'sync_contacts',
      'sync_companies',
      'export_payment_status',
      'test_connection',
      'connection_status',
      'refresh_token',
      'sync_elisao_task',
      'sync_boleto',
    ]),
    params: z.record(z.any()).optional(),
  })
  .strict();

export const ContabilizarEventoSchema = z
  .object({
    empresa_id: z.string().uuid(),
    tipo_evento: z.enum(['conta_pagar', 'conta_receber', 'movimentacao']),
    evento_id: z.string().uuid(),
    valor: z.number().positive(),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    descricao: z.string().optional(),
    categoria_id: z.string().uuid().optional().nullable(),
    dry_run: z.boolean().optional(),
    ignore_rules: z.boolean().optional(),
  })
  .strict();

export const ExecutarRelatoriosSchema = z
  .object({
    relatorio_id: z.string().uuid().optional().nullable(),
  })
  .strict();

export const WhatsappIaProativoSchema = z
  .object({
    action: z.enum(['analisar-alertas', 'enviar-mensagem', 'gerar-resposta-ia', 'test']),
    data: z.record(z.any()).optional(),
  })
  .strict();

export const ExpertAgentSchema = z
  .object({
    // Limite adicionado como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array).
    messages: z
      .array(
        z.object({
          role: z.string(),
          content: z.string(),
        })
      )
      .max(100),
    context: z.string().optional().nullable(),
    conversationSummary: z.string().optional().nullable(),
  })
  .strict();

export const CalculoIvaSchema = z
  .object({
    faturamentoAnual: z.number(),
    ano: z.number().optional(),
    setor: z.string().optional(),
  })
  .strict();

const uuid = z.string().uuid();

export const NfeVinculoProxySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('suggest'), nfeId: uuid }).strict(),
  z.object({ action: z.literal('link'), nfeId: uuid, contaPagarId: uuid }).strict(),
  z.object({ action: z.literal('unlink'), nfeId: uuid }).strict(),
  z
    .object({
      action: z.literal('create_from_nfe'),
      nfeId: uuid,
      dataVencimento: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .nullable(),
      categoriaId: uuid.optional().nullable(),
    })
    .strict(),
]);

// Metadados de compensação que antes o cliente gravava direto em
// `transacoes_bancarias`, depois de o proxy já ter confirmado a conciliação.
// Agora viajam junto com a confirmação para serem aplicados na mesma
// transação do banco — por isso precisam ser validados aqui.
const CompensacaoMetadadosSchema = z
  .object({
    regra_id: uuid.optional().nullable(),
    compensacao_valor: z.number().optional().nullable(),
    compensacao_motivo: z.string().max(500).optional().nullable(),
    compensacao_classificacao: z.string().max(200).optional().nullable(),
    compensacao_regra: z.string().max(500).optional().nullable(),
    compensacao_evidencia_url: z.string().max(2000).optional().nullable(),
  })
  .strict();

export const ConciliacaoProxySchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('confirmar'),
      transacaoId: uuid,
      contaPagarId: uuid.optional().nullable(),
      contaReceberId: uuid.optional().nullable(),
      // Sem `.int()`: apesar do nome, o valor trafega em reais (`-0.03`), que é
      // exatamente o que a tolerância de centavos produz. Exigir inteiro fazia
      // toda conciliação com ajuste ser rejeitada com 400 antes de chegar ao RPC.
      ajusteCentavos: z.number().optional().nullable(),
      metadados: CompensacaoMetadadosSchema.optional().nullable(),
    })
    .strict(),
  z.object({ action: z.literal('desfazer'), transacaoId: uuid }).strict(),
]);

export const CategorizarDespesaSchema = z
  .object({
    // Limite adicionado como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array).
    despesas: z
      .array(
        z.object({
          id: z.string().optional(),
          descricao: z.string(),
          valor: z.number(),
          fornecedor_nome: z.string().optional(),
          data_vencimento: z.string().optional(),
        })
      )
      .max(500),
  })
  .strict();

// ============ Schemas Calculadora Tributária ============

const FaturamentoMesSchema = z
  .object({
    ano: z.number().int(),
    mes: z.number().int().min(0).max(11),
    receita_bruta: z.number().nonnegative(),
  })
  .passthrough();

const FolhaMesSchema = z
  .object({
    ano: z.number().int(),
    mes: z.number().int().min(0).max(11),
    valor: z.number().nonnegative(),
  })
  .passthrough();

export const ParametrosSimulacaoSchema = z
  .object({
    faturamentoAnual: z.number().nonnegative(),
    faturamentoMensal: z.array(FaturamentoMesSchema).optional(),
    folhaAnual: z.number().nonnegative().optional(),
    folhaMensal: z.array(FolhaMesSchema).optional(),
    percentualServicos: z.number().min(0).max(100).optional(),
    margemLucro: z.number().optional(),
    setor: z.string().optional(),
    atividade: z.string().optional(),
    cnaePrincipal: z.string().optional(),
    custos: z.number().nonnegative().optional(),
    despesas: z.number().nonnegative().optional(),
  })
  .passthrough();

export const SimularSimplesRpcSchema = z
  .object({
    faturamentoAnual: z.number().nonnegative(),
    rbt12: z.number().nonnegative().optional().nullable(),
    folha12m: z.number().nonnegative().optional().nullable(),
    percentualServicos: z.number().min(0).max(100).optional().nullable(),
    anexoForcado: z.string().optional().nullable(),
  })
  .passthrough();

export const DecidirRegimeSchema = z
  .object({
    parametros: ParametrosSimulacaoSchema,
    ano: z.number().int().optional(),
    mes: z.number().int().min(1).max(12).optional(),
    regimeAtual: z.enum(['simples', 'presumido', 'real']).optional().nullable(),
  })
  .passthrough();

export const ProjecaoReformaSchema = z
  .object({
    faturamentoAnual: z.number().nonnegative(),
    setor: z.string().optional(),
    cbsBase: z.number().optional(),
    ibsBase: z.number().optional(),
    anos: z.array(z.number().int()).optional(),
  })
  .passthrough();

export const PreverCargaSchema = z
  .object({
    empresa_id: z.string().uuid().optional().nullable(),
    meses: z.number().int().min(1).max(24).optional(),
    horizonte: z.number().int().min(1).max(24).optional(),
  })
  .passthrough();
