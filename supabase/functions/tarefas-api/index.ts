// Edge `tarefas-api` do sistema dono das tarefas. Deploy com verify_jwt = false
// (a autenticação é a assinatura HMAC). Segredo: PROMO_TAREFAS_WEBHOOK_SECRETS.
import { createClient } from 'npm:@supabase/supabase-js@2';
<<<<<<< HEAD
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** O cliente real do supabase-js no Deno nao casa com o generico do kit. */
// deno-lint-ignore no-explicit-any
type Cliente = SupabaseClient<any, any, any>;

=======
>>>>>>> origin/main
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarBancoSupabase } from '../_shared/promo-tarefas/bancoSupabase.ts';
import { criarHandlerApi } from '../_shared/promo-tarefas/api.ts';

<<<<<<< HEAD
/** Handler exportado para teste (E-160); a rota de verdade é `servir()`. */
export const createHandler = (supabase: Cliente) =>
  criarHandlerApi({
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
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

  Deno.serve(criarHandlerApi({
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
  }));
>>>>>>> origin/main
}
