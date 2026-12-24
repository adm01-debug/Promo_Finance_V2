// Edge `eventos-despachante`: entrega a outbox aos destinos, assinada.
// Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`.
// Segredos: o do cron (env PROMO_EVENTOS_CRON_SECRET ou integration_secrets.promo_eventos_cron)
// e um por destino (nome em evento_destinos.segredo_env); o kit 0.19.31 também
// aceita o segredo por destino vindo do Vault, por isso o `segredoDe` dele fica.
// Deploy com verify_jwt = false (a autenticação é o x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';
import { CHAVE_SEGREDO_CRON, resolverSegredoCron } from './segredo-cron.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

// O cron 68 envia `integration_secrets.promo_eventos_cron` — o banco é a fonte
// que ele já usa; a env, quando setada, tem precedência.
const lerSegredoDoBanco = async () => {
  const { data, error } = await supabase
    .from('integration_secrets')
    .select('valor')
    .eq('chave', CHAVE_SEGREDO_CRON)
    .limit(1);
  if (error) throw new Error(error.message);
  return data?.[0] ?? null;
};

Deno.serve(criarHandlerDespachante({
  segredoCron: await resolverSegredoCron(Deno.env.get('PROMO_EVENTOS_CRON_SECRET'), lerSegredoDoBanco),
  fila: criarFilaSupabase(supabase),
  segredoDe: (nome: string) => (nome.startsWith('PROMO_EVENTOS_') ? Deno.env.get(nome) : undefined),
}));
