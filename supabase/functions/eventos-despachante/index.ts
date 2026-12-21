// Edge `eventos-despachante`: entrega a outbox aos destinos, assinada.
// Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`.
// Segredo do cron: o valor de `promo_eventos_cron_secret` no Vault, conferido pelo banco
// (eventos_cron_valido) ? o mesmo que o job do pg_cron l?, ent?o n?o h? c?pia para
// ficar fora de sincronia. PROMO_EVENTOS_CRON_SECRET, se existir, tamb?m vale; sem env var,
// cai em `integration_secrets.promo_eventos_cron`, a fonte que o cron j? usava.
// Segredos de destino: um por destino (nome em evento_destinos.segredo_env), na env var
// ou no Vault com o mesmo nome em min?sculas (eventos_segredo_destino).
// O segredo do destino pode guardar v?rias chaves com nome ({"ativa":"...","proxima":"..."});
// a usada ? a de evento_destinos.nome_chave.
// Deploy com verify_jwt = false (a autentica??o ? o x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';
import { CHAVE_SEGREDO_CRON, resolverSegredoCron } from './segredo-cron.ts';

/** O cliente real do supabase-js no Deno n?o casa com o gen?rico do kit. */
// deno-lint-ignore no-explicit-any
type Cliente = SupabaseClient<any, any, any>;

// S? nomes com o prefixo do kit podem ser lidos como segredo de destino.
const daEnv = (nome: string) => (nome.startsWith('PROMO_EVENTOS_') ? Deno.env.get(nome) : undefined);

// O cron 68 envia o valor de `integration_secrets.promo_eventos_cron` ? o banco ? a
// fonte que ele j? usa; a env, quando setada pelo Vault, tem preced?ncia.
const lerSegredoDoBanco = async (supabase: Cliente) => {
  const { data, error } = await supabase
    .from('integration_secrets')
    .select('valor')
    .eq('chave', CHAVE_SEGREDO_CRON)
    .limit(1);
  if (error) throw new Error(error.message);
  return data?.[0] ?? null;
};

/**
 * Handler exportado para teste (E-160). A rota de verdade ? servida em
 * `import.meta.main`; `tarefas-api` monta o mesmo handler com outro fila.
 */
export const createHandler = async (supabase: Cliente) =>
  criarHandlerDespachante({
    segredoCron: await resolverSegredoCron(Deno.env.get('PROMO_EVENTOS_CRON_SECRET'), () =>
      lerSegredoDoBanco(supabase),
    ),
    validarCron: async (token) => {
      const { data, error } = await supabase.rpc('eventos_cron_valido', { p_token: token });
      return !error && data === true;
    },
    fila: criarFilaSupabase(supabase),
    // Env var primeiro; sem ela, o Vault (eventos_segredo_destino: nome do segredo
    // no Vault = segredo_env em min?sculas). Assim o projeto que n?o consegue
    // gravar env var de edge configura o destino s? pelo banco.
    segredoDe: async (nome) => {
      const env = daEnv(nome);
      if (env) return env;
      const { data, error } = await supabase.rpc('eventos_segredo_destino', { p_nome: nome });
      return !error && typeof data === 'string' && data !== '' ? data : undefined;
    },
  });

// Dentro do guarda: assim o m?dulo pode ser importado em teste sem subir porta
// nem exigir SUPABASE_URL (EX-03).
if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  Deno.serve(await createHandler(supabase));
}
