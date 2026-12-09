// Edge `eventos-despachante`: entrega a outbox aos destinos, assinada.
// Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`.
// Segredos: PROMO_EVENTOS_CRON_SECRET e um por destino (nome em evento_destinos.segredo_env).
// Deploy com verify_jwt = false (a autenticação é o x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';

/** E-160: dependências injetáveis (`segredoDe` é o filtro de prefixo do env). */
export function createHandler(deps: {
  segredoDe: (nomeEnv: string) => string | undefined;
  fetch?: typeof fetch;
}) {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: { persistSession: false },
    }
  );
  return criarHandlerDespachante({
    segredoCron: Deno.env.get('PROMO_EVENTOS_CRON_SECRET'),
    fila: criarFilaSupabase(supabase),
    segredoDe: deps.segredoDe,
    fetch: deps.fetch,
  });
}

// Só variáveis com o prefixo do kit podem ser lidas como segredo de destino.
const segredoDe = (nome: string) =>
  nome.startsWith('PROMO_EVENTOS_') ? Deno.env.get(nome) : undefined;

if (import.meta.main) {
  Deno.serve(createHandler({ segredoDe }));
}
