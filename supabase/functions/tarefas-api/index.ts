// Edge `tarefas-api` do sistema dono das tarefas. Deploy com verify_jwt = false
// (a autenticação é a assinatura HMAC). Segredo: PROMO_TAREFAS_WEBHOOK_SECRETS.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarBancoSupabase } from '../_shared/promo-tarefas/bancoSupabase.ts';
import type { BancoTarefas } from '../_shared/promo-tarefas/banco.ts';
import { criarHandlerApi } from '../_shared/promo-tarefas/api.ts';

export interface DepsTarefasApi {
  segredos: string[];
  banco: BancoTarefas;
}

function depsPadrao(): DepsTarefasApi {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } }
  );
  return {
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
  };
}

// Exportado para o teste importar sem subir porta nem exigir SUPABASE_URL
// (E-160/EX-03); fora do guarda, os deps reais só são montados na 1ª chamada.
export function createHandler(deps?: DepsTarefasApi): (req: Request) => Promise<Response> {
  if (deps) return criarHandlerApi(deps);
  let real: ((req: Request) => Promise<Response>) | undefined;
  return (req) => (real ??= criarHandlerApi(depsPadrao()))(req);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(handler);
}
