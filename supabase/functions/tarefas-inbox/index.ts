// Edge `tarefas-inbox` do sistema dono das tarefas. Deploy com verify_jwt = false
// (a autenticação é a assinatura HMAC). Segredo: PROMO_TAREFAS_WEBHOOK_SECRETS.
// Assinatura: PROMO_EVENTOS_ASSINATURA = estrito (padrão) | transicao (aceita
// também quem assina só o corpo cru, sem carimbo).
import { createClient } from 'npm:@supabase/supabase-js@2';
<<<<<<< HEAD
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** O cliente real do supabase-js no Deno nao casa com o generico do kit. */
// deno-lint-ignore no-explicit-any
type Cliente = SupabaseClient<any, any, any>;

=======
>>>>>>> origin/main
import { lerModoAssinatura, lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarBancoSupabase } from '../_shared/promo-tarefas/bancoSupabase.ts';
import { criarHandlerInbox } from '../_shared/promo-tarefas/inbox.ts';

<<<<<<< HEAD
/** Handler exportado para teste (E-160); a rota de verdade é `servir()`. */
export const createHandler = (supabase: Cliente) =>
  criarHandlerInbox({
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
  });

// Dentro do guarda: assim o módulo pode ser importado em teste sem subir porta
// nem exigir SUPABASE_URL (EX-03).
if (import.meta.main) {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  );

  Deno.serve(createHandler(supabase));
=======
// Dentro do guarda: assim o módulo pode ser importado em teste sem subir porta
// nem exigir SUPABASE_URL (EX-03).
if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  Deno.serve(criarHandlerInbox({
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
  }));
>>>>>>> origin/main
}
