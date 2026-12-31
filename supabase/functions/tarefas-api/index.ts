// Edge `tarefas-api` do sistema dono das tarefas. Deploy com verify_jwt = false
// (a autenticação é a assinatura HMAC). Segredo: PROMO_TAREFAS_WEBHOOK_SECRETS.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { lerSegredos } from '../_shared/promo-tarefas-volta/assinatura.ts';
import { criarBancoSupabase } from '../_shared/promo-tarefas-volta/bancoSupabase.ts';
import { criarHandlerApi } from '../_shared/promo-tarefas-volta/api.ts';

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
}
