// Edge `eventos-inbox`: recebedor genérico da malha (grava em evento_inbox sem duplicar).
// Deploy com verify_jwt = false (a autenticação é a assinatura HMAC).
// Segredo: PROMO_EVENTOS_WEBHOOK_SECRETS — texto (vários por vírgula = rotação) ou
// chaves com nome: {"ativa":"...","proxima":"..."} / {"champions":{"ativa":"..."}}.
// Contrato: PROMO_EVENTOS_CONTRATO = off (padrão) | avisar | exigir (contratos/registro.json).
// Envelope: PROMO_EVENTOS_ENVELOPE = v1 (padrão) | v2 (cobra correlacao_id).
// Assinatura: PROMO_EVENTOS_ASSINATURA = estrito (padrão, só HMAC com x-timestamp)
//   | transicao (aceita também quem assina só o corpo cru, sem carimbo — sem
//   proteção contra réplica; é o dialeto de Champions, Gifts, Design e Estoki).
import { createClient } from 'npm:@supabase/supabase-js@2';
<<<<<<< HEAD
import { lerModoAssinatura } from '../_shared/promo-tarefas/assinatura.ts';
import { lerChaves, lerModoEnvelope, todasAsChaves } from '../_shared/promo-tarefas/envelope.ts';
import { criarCaixaSupabase, criarHandlerRecebedor, lerModoContrato } from '../_shared/promo-tarefas/eventos.ts';

// Dentro do guarda: assim o módulo pode ser importado em teste sem subir porta
// nem exigir SUPABASE_URL (EX-03).
if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  Deno.serve(criarHandlerRecebedor({
    segredos: todasAsChaves(lerChaves(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS'))),
    caixa: criarCaixaSupabase(supabase),
    // PROMO_EVENTOS_CONTRATO: off (padrao, nada muda) | avisar (log) | exigir (422).
    modoContrato: lerModoContrato(Deno.env.get('PROMO_EVENTOS_CONTRATO')),
    // PROMO_EVENTOS_ENVELOPE: v1 (padrao, nada muda) | v2 (correlacao obrigatoria).
    modoEnvelope: lerModoEnvelope(Deno.env.get('PROMO_EVENTOS_ENVELOPE')),
    // PROMO_EVENTOS_ASSINATURA: estrito (padrao, nada muda) | transicao (aceita
    // tambem o dialeto sem carimbo, que e o que os emissores de hoje mandam).
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
  }));
=======
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** O cliente real do supabase-js no Deno nao casa com o generico do kit. */
// deno-lint-ignore no-explicit-any
type Cliente = SupabaseClient<any, any, any>;

import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarCaixaSupabase, criarHandlerRecebedor } from '../_shared/promo-tarefas/eventos.ts';

/** Handler exportado para teste (E-160); a rota de verdade é `servir()`. */
export const createHandler = (supabase: Cliente) =>
  criarHandlerRecebedor({
    segredos: lerSegredos(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS')),
    caixa: criarCaixaSupabase(supabase),
  });

if (import.meta.main) {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  Deno.serve(createHandler(supabase));
>>>>>>> c9434cbbe (fix(tarefas): registra tarefas-api/tarefas-inbox no padrao das edges e no deploy)
}
