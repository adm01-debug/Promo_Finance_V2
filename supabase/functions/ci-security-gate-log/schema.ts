import { z } from '../_shared/zod.ts';

/**
 * E-162: relatório do gate de segurança do CI.
 */
export const bodySchema = z.object({
  git_sha: z.string().optional(),
  git_ref: z.string().optional(),
  workflow_run_url: z.string().optional(),
  migration_revision: z.string().optional(),
  failures: z
    .array(
      z.object({
        matrix: z.string().optional(),
        function_name: z.string().optional(),
        role_tested: z.enum(['anon', 'authenticated', 'service_role']),
        expected_state: z.enum(['allow', 'deny']),
        observed_status: z.number().int().optional(),
        observed_code: z.string().nullable().optional(),
        observed_message: z.string().nullable().optional(),
        exception_notes: z.string().nullable().optional(),
        severity: z.enum(['info', 'warning', 'error', 'critical']).optional(),
        raw: z.record(z.unknown()).optional(),
      })
    )
    .max(500),
});

/** Contrato da função (E-162). */
export const RequestSchema = bodySchema;
