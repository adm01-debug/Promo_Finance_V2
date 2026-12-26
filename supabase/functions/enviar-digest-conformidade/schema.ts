import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  /** Restringe o digest a uma empresa. */
  empresaId: z.string().uuid().optional(),
  /** Destinatários explícitos; se ausente, usa as preferências dos usuários. */
  destinatarios: z.array(z.string().email()).max(50).optional(),
  /** Ignora as preferências e envia um digest único aos administradores. */
  forcarGlobal: z.boolean().default(false),
  /** Competência exibida no cabeçalho (AAAA-MM). */
  competencia: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
  /** Severidade mínima incluída no digest. */
  severidadeMinima: z.enum(['baixa', 'media', 'alta', 'critica']).default('media'),
  /** Quando true, não envia e não marca alertas — apenas devolve a prévia. */
  dryRun: z.boolean().default(false),
  /** Teto de alertas por execução (proteção contra payloads gigantes). */
  limite: z.number().int().min(1).max(500).default(200),
});
