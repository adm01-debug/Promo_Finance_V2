/**
 * E-162: contrato do disparo interno da sincronização do espelho (cron).
 *
 * A função não recebe payload: o corpo é vazio e a autenticação é o segredo
 * interno (`sincronizar_espelho` em `integration_secrets`). O schema existe
 * para o registry (E-163) documentar que nada é lido do corpo.
 */
import { z } from "../_shared/zod.ts";

export const RequestSchema = z.object({}).passthrough();
