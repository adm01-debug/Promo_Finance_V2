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
import { z } from "../zod.ts";

/** ISO-8601 (`YYYY-MM-DD`) ou data-hora completa. */
const dataIso = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/,
    "data ISO inválida",
  );

export const VendaAprovadaSchema = z
  .object({
    event: z.literal("pedido.criado"),
    correlation_key: z.string().min(1).max(128),
    payload: z
      .object({
        /** Id do item do pedido no Champions; é a chave de idempotência. */
        os_id: z.string().min(1).max(64),
        /** Número do pedido no Champions (ordem legível). */
        os_number: z.string().min(1).max(64),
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
      .passthrough(),
  })
  .strict();

export type VendaAprovada = z.infer<typeof VendaAprovadaSchema>;
