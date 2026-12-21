// Edge `eventos-inbox`: recebedor genérico da malha (grava em evento_inbox sem duplicar).
// Deploy com verify_jwt = false (a autenticação é a assinatura HMAC).
// Segredo: PROMO_EVENTOS_WEBHOOK_SECRETS (vários separados por vírgula = rotação).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarCaixaSupabase, criarHandlerRecebedor } from '../_shared/promo-tarefas/eventos.ts';

/** Handler exportado para teste (E-160); a rota de verdade é `servir()`. */
export const createHandler = (supabase: ReturnType<typeof createClient>) =>
  criarHandlerRecebedor({
    segredos: lerSegredos(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS')),
    caixa: criarCaixaSupabase(supabase),
  });

if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  Deno.serve(createHandler(supabase));
}