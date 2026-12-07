/** Schema do evento `venda.aprovada` (Champions -> Finance). */
import { z } from '../zod.ts';

export const VendaAprovadaSchema = z
  .object({
    event: z.literal('venda.aprovada'),
    correlation_key: z.string().min(1).max(128),
    payload: z
      .object({
        pedido_id: z.string().min(1).max(64),
        pedido_numero: z.string().max(64).optional().nullable(),
        valor_total: z.union([z.number().nonnegative(), z.string()]),
        vencimento: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .nullable(),
        cliente: z
          .object({
            nome: z.string().max(200).optional().nullable(),
            cnpj: z.string().max(20).optional().nullable(),
            email: z.string().max(200).optional().nullable(),
          })
          .passthrough()
          .optional(),
        vendedor_email: z.string().max(200).optional().nullable(),
        origem: z.string().max(40).optional().nullable(),
      })
      .passthrough(),
  })
  .strict();
