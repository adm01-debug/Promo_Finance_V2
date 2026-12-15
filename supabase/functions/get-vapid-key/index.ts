import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
const log = createLogger('get-vapid-key');

serve(
  withEdgeObservability('get-vapid-key', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      try {
        const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');

        if (!vapidPublicKey) {
          log.error('[get-vapid-key] VAPID_PUBLIC_KEY not configured');
          return problem(req, 'INTERNAL', 'VAPID key not configured');
        }

        log.info('[get-vapid-key] Returning VAPID public key');

        return new Response(JSON.stringify({ vapidPublicKey }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
        log.error('[get-vapid-key] Erro:', {
          error_message: mensagemErro(errorMessage),
          context: contextoErro(errorMessage),
        });
        return problem(req, 'INTERNAL', errorMessage);
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
