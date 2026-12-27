import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  contexto_pagina: z.string().max(64).optional(),
  // N-199: recorte de empresa vindo do escopo do usuario (RLS segue mandando).
  empresa_id: z.string().uuid().optional().nullable(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant', 'tool']),
        content: z.string().max(20000).optional(),
        tool_call_id: z.string().optional(),
        tool_calls: z.array(z.unknown()).optional(),
      })
    )
    .max(50)
    .optional(),
});
