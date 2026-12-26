import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    mock_claims: z.record(z.any()),
    claim_mapping: z.record(z.any()).optional(),
    role_mappings: z.array(z.any()).optional(),
    default_role: z.string().optional(),
    allowed_domains: z.array(z.string()).optional(),
    provider_id: z.string().uuid().optional(),
  })
  .passthrough();
