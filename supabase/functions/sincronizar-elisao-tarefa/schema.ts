import { z } from '../_shared/zod.ts';

/** E-162: contrato de `sincronizar-elisao-tarefa` (RB-023). */
export const bodySchema = z.object({
  tarefaId: z.string().uuid(),
});

export type SyncElisaoBody = z.infer<typeof bodySchema>;

/** Contrato da funcao (E-162). */
export const RequestSchema = bodySchema;
