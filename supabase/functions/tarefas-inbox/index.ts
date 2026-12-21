// Edge `tarefas-inbox` do sistema dono das tarefas. Deploy com verify_jwt = false
// (a autenticação é a assinatura HMAC). Segredo: PROMO_TAREFAS_WEBHOOK_SECRETS.
// Assinatura: PROMO_EVENTOS_ASSINATURA = estrito (padrão) | transicao (aceita
// também quem assina só o corpo cru, sem carimbo).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lerModoAssinatura, lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarBancoSupabase } from '../_shared/promo-tarefas/bancoSupabase.ts';
import type { BancoTarefas } from '../_shared/promo-tarefas/banco.ts';
import { criarHandlerInbox } from '../_shared/promo-tarefas/inbox.ts';

export interface DepsTarefasInbox {
  segredos: string[];
  banco: BancoTarefas;
  modoAssinatura: ReturnType<typeof lerModoAssinatura>;
}

function depsPadrao(): DepsTarefasInbox {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } }
  );
  return {
    segredos: lerSegredos(Deno.env.get('PROMO_TAREFAS_WEBHOOK_SECRETS')),
    banco: criarBancoSupabase(supabase),
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
  };
}

// Exportado para o teste importar sem subir porta nem exigir SUPABASE_URL
// (E-160/EX-03); fora do guarda, os deps reais só são montados na 1ª chamada.
export function createHandler(deps?: DepsTarefasInbox): (req: Request) => Promise<Response> {
  if (deps) return criarHandlerInbox(deps);
  let real: ((req: Request) => Promise<Response>) | undefined;
  return (req) => (real ??= criarHandlerInbox(depsPadrao()))(req);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(handler);
}
