/**
 * Schemas Zod da venda aprovada (Champions -> Finance), ADR-0005.
 *
 * O pedido nasce no Promo_Gifts_V4 como orçamento, é aprovado no
 * Promo_Champions_V2.1 e vira venda. O Champions publica `pedido.criado` no
 * envelope do `supply-dispatch`; aqui ele vira título a receber.
 *
 * `.passthrough()` no payload de propósito: o Champions pode acrescentar campo
 * sem quebrar o Financeiro. `.strict()` no envelope porque envelope errado é
 * bug de integração, não evolução de contrato.
 */
import { z } from '../zod.ts';
import { DEPRECACAO_V1_CALLBACKS, defineContract } from '../versioned-contract.ts';
import { converterValor } from './regras.ts';

/** ISO-8601 (`YYYY-MM-DD`) ou data-hora completa. */
const dataIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/, 'data ISO inválida');

export const VendaAprovadaSchema = z
  .object({
    // Duas grafias chegaram dos agentes que tocaram este fluxo: `pedido.criado`
    // (dispatch de produto do Champions) e `venda.aprovada` (PR #770). As duas
    // descrevem o mesmo fato de negócio e são aceitas.
    event: z.union([z.literal('pedido.criado'), z.literal('venda.aprovada')]),
    correlation_key: z.string().min(1).max(128),
    payload: z
      .object({
        /** Id do item do pedido no Champions; é a chave de idempotência. */
        os_id: z.string().min(1).max(64).optional().nullable(),
        /** Número do pedido no Champions (ordem legível). */
        os_number: z.string().min(1).max(64).optional().nullable(),
        // Aliases do envelope `venda.aprovada` (PR #770).
        pedido_id: z.string().min(1).max(64).optional().nullable(),
        pedido_numero: z.string().max(64).optional().nullable(),
        // Grafias que o dispatcher do Champions realmente enfileira
        // (sales_outbox: order_id, order_number, cliente_nome, total).
        order_id: z.string().min(1).max(64).optional().nullable(),
        order_number: z.string().max(64).optional().nullable(),
        cliente_nome: z.string().max(200).optional().nullable(),
        total: z.union([z.number(), z.string()]).optional().nullable(),
        /** Cliente aninhado, como o `venda.aprovada` entrega. */
        cliente: z
          .object({
            nome: z.string().max(200).optional().nullable(),
            cnpj: z.string().max(20).optional().nullable(),
            email: z.string().max(200).optional().nullable(),
          })
          .passthrough()
          .optional()
          .nullable(),
        vendedor_email: z.string().max(200).optional().nullable(),
        produto: z.string().max(200).optional().nullable(),
        quantidade: z.number().int().positive().optional().nullable(),
        /** Razão social do cliente como o vendedor digitou. */
        empresa: z.string().max(200).optional().nullable(),
        /** CNPJ do cliente, quando a venda traz. */
        cnpj: z.string().max(20).optional().nullable(),
        valor_total: z.union([z.number(), z.string()]).optional().nullable(),
        /** Valor líquido (sem imposto retido) quando o Champions manda. */
        valor_liquido: z.union([z.number(), z.string()]).optional().nullable(),
        /** Data em que o cliente espera pagar. */
        vencimento: dataIso.optional().nullable(),
        /** Condição de pagamento em dias, usada quando não há vencimento. */
        prazo_dias: z.number().int().min(0).max(3650).optional().nullable(),
        observacoes: z.string().max(2000).optional().nullable(),
        solicitar_credito: z.boolean().optional().nullable(),
        source: z.string().max(40).optional().nullable(),
        solicitante_email: z.string().max(200).optional().nullable(),
      })
      .passthrough()
      // Identificador obrigatório em uma das duas grafias. O erro sai com
      // `path: payload.os_id` (e não `payload`) porque é esse o campo que o
      // chamador precisa mandar.
      .superRefine((p, ctx) => {
        if (p.os_id ?? p.pedido_id ?? p.order_id) return;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['os_id'],
          message: 'informe os_id, pedido_id ou order_id',
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pedido_id'],
          message: 'informe os_id, pedido_id ou order_id',
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['order_id'],
          message: 'informe os_id, pedido_id ou order_id',
        });
      }),
  })
  .strict();

export type VendaAprovada = z.infer<typeof VendaAprovadaSchema>;

const valorV2 = z.number().nonnegative().optional().nullable();

/**
 * v2: uma grafia só do identificador (`os_id` obrigatório) e valores em número.
 * Os aliases da v1 continuam passando pelo `.passthrough()`, mas não substituem
 * o `os_id`.
 */
export const VendaAprovadaV2Schema = VendaAprovadaSchema.extend({
  payload: VendaAprovadaSchema.shape.payload.innerType().extend({
    os_id: z.string().min(1).max(64),
    valor_total: valorV2,
    valor_liquido: valorV2,
    total: valorV2,
  }),
}).strict();

/**
 * Converte a v1 validada para a v2 sem mudar o título gerado: `converterValor`
 * é a mesma conversão que `valorDoTitulo` aplica.
 */
export function upgradeVendaV1(venda: VendaAprovada): unknown {
  const { payload } = venda;
  const valores: Record<string, number | null> = {};
  for (const campo of ['valor_total', 'valor_liquido', 'total'] as const) {
    if (payload[campo] !== undefined) valores[campo] = converterValor(payload[campo]);
  }
  return {
    ...venda,
    payload: {
      ...payload,
      ...valores,
      os_id: payload.os_id ?? payload.pedido_id ?? payload.order_id,
    },
  };
}

export const contratoVenda = defineContract({
  functionName: 'receber-venda-aprovada',
  versions: { v1: VendaAprovadaSchema, v2: VendaAprovadaV2Schema },
  current: 'v2',
  upgrade: { v1: upgradeVendaV1 },
  deprecatedSince: { v1: DEPRECACAO_V1_CALLBACKS },
});
