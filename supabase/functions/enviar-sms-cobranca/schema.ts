import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Um título dentro do lote. `mensagem` opcional: sem ela o texto é montado. */
export const RemetenteSchema = z
  .object({
    conta_receber_id: z.string().uuid(),
    mensagem: z.string().trim().min(1).max(480).optional(),
  })
  .strict();

/** Lote de até 50 títulos da mesma empresa. */
export const RequestSchema = z
  .object({
    empresa_id: z.string().uuid(),
    contas: z.array(RemetenteSchema).min(1).max(50),
  })
  .strict();

export type LoteSms = z.infer<typeof RequestSchema>;
