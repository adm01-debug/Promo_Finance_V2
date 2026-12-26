import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    sql: z.string().optional(),
    sql_b64: z.string().optional(),
    stmts_b64: z.string().optional(),
    limit: z.number().int().optional(),
    allow_all_rows: z.boolean().optional(),
    admin: z
      .object({
        path: z.string(),
        method: z.string().optional(),
        body: z.unknown().optional(),
      })
      .optional(),
  })
  .strict();
