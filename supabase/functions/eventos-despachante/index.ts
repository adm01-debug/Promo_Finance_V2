// Edge `eventos-despachante`: entrega a outbox aos destinos, assinada.
// Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`.
// Segredos: o do cron (env PROMO_EVENTOS_CRON_SECRET ou integration_secrets.promo_eventos_cron)
// e um por destino (nome em evento_destinos.segredo_env).
// Deploy com verify_jwt = false (a autenticação é o x-cron-secret).
import { createClient } from "npm:@supabase/supabase-js@2";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

/** O cliente real do supabase-js no Deno nao casa com o generico do kit. */
type Cliente = SupabaseClient<any, any, any>;

import {
  criarFilaSupabase,
  criarHandlerDespachante,
} from "../_shared/promo-tarefas/eventos.ts";
import { CHAVE_SEGREDO_CRON, resolverSegredoCron } from "./segredo-cron.ts";

// Só variáveis com o prefixo do kit podem ser lidas como segredo de destino.
const segredoDe = (
  nome: string,
) => (nome.startsWith("PROMO_EVENTOS_") ? Deno.env.get(nome) : undefined);

// O cron 68 envia `integration_secrets.promo_eventos_cron` — o banco é a fonte
// que ele já usa; a env, quando setada, tem precedência.
const lerSegredoDoBanco = async (supabase: Cliente) => {
  const { data, error } = await supabase
    .from("integration_secrets")
    .select("valor")
    .eq("chave", CHAVE_SEGREDO_CRON)
    .limit(1);
  if (error) throw new Error(error.message);
  return data?.[0] ?? null;
};

/** Handler exportado para teste (E-160); a rota de verdade é `servir()`. */
export const createHandler = async (supabase: Cliente) =>
  criarHandlerDespachante({
    segredoCron: await resolverSegredoCron(
      Deno.env.get("PROMO_EVENTOS_CRON_SECRET"),
      () => lerSegredoDoBanco(supabase),
    ),
    fila: criarFilaSupabase(supabase),
    segredoDe,
  });

if (import.meta.main) {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {
      auth: { persistSession: false },
    },
  );

  Deno.serve(await createHandler(supabase));
}
