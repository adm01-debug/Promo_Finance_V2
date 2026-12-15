import { z } from './zod.ts';
import { createValidationErrorResponse } from './contract-response.ts';
import { corsHeaders, corsHeadersPara } from './cors.ts';

/**
 * Standard schemas for common entities
 */
export const CommonSchemas = {
  UUID: z.string().uuid(),
  ISO_DATE: z.string().datetime(),
  CURRENCY: z.string().regex(/^\d+(\.\d{1,2})?$/),
  BRAZIL_STATE: z.enum([
    'AC',
    'AL',
    'AP',
    'AM',
    'BA',
    'CE',
    'DF',
    'ES',
    'GO',
    'MA',
    'MT',
    'MS',
    'MG',
    'PA',
    'PB',
    'PR',
    'PE',
    'PI',
    'RJ',
    'RN',
    'RS',
    'RO',
    'RR',
    'SC',
    'SP',
    'SE',
    'TO',
  ]),
};

/**
 * Validates a payload against a schema and returns a consistent error response if it fails.
 *
 * O 422 precisa sair com CORS: sem `Access-Control-Allow-Origin` o navegador
 * descarta a resposta e o front só vê "Failed to fetch" — o `fields[]` da
 * validação nunca chegava à tela. Quando o `req` é passado, os headers CORS
 * são resolvidos para aquela origem; sem ele, usa-se o conjunto da origem
 * primária. Handlers que já reaplicam CORS por fora (`withCors`) continuam
 * funcionando: a sobrescrita é idempotente.
 */
export async function validateContract<T>(
  schema: z.ZodSchema<T>,
  payload: unknown,
  req?: Request
): Promise<{ success: true; data: T } | { success: false; response: Response }> {
  const headersCors = req ? corsHeadersPara(req) : corsHeaders;

  try {
    const data = await schema.parseAsync(payload);
    return { success: true, data };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        response: createValidationErrorResponse(error, headersCors),
      };
    }

    return {
      success: false,
      response: new Response(
        JSON.stringify({ error: 'Internal Validation Error', timestamp: new Date().toISOString() }),
        {
          status: 500,
          headers: { ...headersCors, 'Content-Type': 'application/json' },
        }
      ),
    };
  }
}

/**
 * Standard response helper
 */
export function contractSuccess(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
