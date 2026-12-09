// Edge `eventos-despacho`: despachante da outbox do barramento (kit promo-tarefas).
//
// Por que existe: `criarHandlerDespachante`/`despacharLote` estão em
// `_shared/promo-tarefas/eventos.ts` desde a adoção do kit (RB-004), mas nenhuma
// function os montava — medido em 09/12/2026: `grep -rn criarHandlerDespachante
// supabase` só achava a definição. O barramento recebia (`eventos-inbox`) e nunca
// enviava: outbox com 0 linhas e outbox_entregas com 0 entregas no banco oficial.
//
// Deploy com verify_jwt = false: quem chama é o cron, autenticado pelo
// `x-cron-secret` conferido em tempo constante dentro de criarHandlerDespachante.
//
// Segredos:
//  - CRON_SECRET ................ autoriza a chamada do cron (mesmo env das outras).
//  - PROMO_EVENTOS_<DESTINO> .... segredo HMAC de cada destino. O banco guarda só
//    o NOME da variável (evento_destinos.segredo_env), nunca o valor; aqui o nome
//    é conferido contra o prefixo PROMO_EVENTOS_ antes de ler o ambiente, para
//    que uma rota adulterada no banco não consiga ler outra variável da edge
//    (SUPABASE_SERVICE_ROLE_KEY, por exemplo).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';

const PREFIXO_SEGREDO = /^PROMO_EVENTOS_[A-Z0-9_]+$/;

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

/** Lê o segredo do destino — e só variáveis do kit. */
export function segredoDoDestino(nomeEnv: string): string | undefined {
  if (!PREFIXO_SEGREDO.test(nomeEnv)) return undefined;
  return Deno.env.get(nomeEnv) ?? undefined;
}

// `import.meta.main && !DENO_TESTING`: o teste importa este modulo para exercitar
// segredoDoDestino sem subir servidor (mesmo padrao de conciliacao-proxy).
if (import.meta.main && !Deno.env.get('DENO_TESTING')) {
  Deno.serve(criarHandlerDespachante({
    segredoCron: Deno.env.get('CRON_SECRET'),
    fila: criarFilaSupabase(supabase),
    segredoDe: segredoDoDestino,
  }));
}
