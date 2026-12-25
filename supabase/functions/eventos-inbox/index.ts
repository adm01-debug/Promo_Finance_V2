// Edge `eventos-inbox`: recebedor gen?rico da malha (grava em evento_inbox sem duplicar).
// Deploy com verify_jwt = false (a autentica??o ? a assinatura HMAC).
// Segredo: PROMO_EVENTOS_WEBHOOK_SECRETS ? texto (v?rios por v?rgula = rota??o) ou
// chaves com nome: {"ativa":"...","proxima":"..."} / {"champions":{"ativa":"..."}}.
// Contrato: PROMO_EVENTOS_CONTRATO = off (padr?o) | avisar | exigir (contratos/registro.json).
// Envelope: PROMO_EVENTOS_ENVELOPE = v1 (padr?o) | v2 (cobra correlacao_id).
// Assinatura: PROMO_EVENTOS_ASSINATURA = estrito (padr?o, s? HMAC com x-timestamp)
//   | transicao (aceita tamb?m quem assina s? o corpo cru, sem carimbo ? sem
//   prote??o contra r?plica; ? o dialeto de Champions, Gifts, Design e Estoki).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { lerModoAssinatura } from '../_shared/promo-tarefas/assinatura.ts';
import { lerChaves, lerModoEnvelope, todasAsChaves } from '../_shared/promo-tarefas/envelope.ts';
import { criarCaixaSupabase, criarHandlerRecebedor, lerModoContrato } from '../_shared/promo-tarefas/eventos.ts';

/** O cliente real do supabase-js no Deno n?o casa com o gen?rico do kit. */
// deno-lint-ignore no-explicit-any
type Cliente = SupabaseClient<any, any, any>;

/**
 * Handler exportado para teste (E-160). A rota de verdade ? servida em
 * `import.meta.main`; `tarefas-api` monta o mesmo handler com outro caixa.
 */
export const createHandler = (supabase: Cliente) =>
  criarHandlerRecebedor({
    segredos: todasAsChaves(lerChaves(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS'))),
    caixa: criarCaixaSupabase(supabase),
    modoContrato: lerModoContrato(Deno.env.get('PROMO_EVENTOS_CONTRATO')),
    modoEnvelope: lerModoEnvelope(Deno.env.get('PROMO_EVENTOS_ENVELOPE')),
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
  });

// Dentro do guarda: assim o m?dulo pode ser importado em teste sem subir porta
// nem exigir SUPABASE_URL (EX-03).
if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  Deno.serve(createHandler(supabase));
}
