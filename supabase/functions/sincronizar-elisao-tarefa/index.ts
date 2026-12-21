// Edge Function: sincronizar-elisao-tarefa
// RB-023: a tarefa de recuperacao fiscal (oportunidade de elisao) vira Tarefa no
// modulo de tarefas do proprio sistema. O Bitrix24 nao participa mais deste fluxo.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validatePayload, parseJsonBody } from '../_shared/validation.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';

interface ReqBody {
  tarefaId?: string;
}

const TIME_ID = 'finance';
const REF_TIPO = 'elisao_tarefa_acionavel';

Deno.serve(
  withEdgeObservability('sincronizar-elisao-tarefa', async (req) => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    const logger = createLogger('sincronizar-elisao-tarefa', getRequestId(req));
    logger.info('fn_start');

    try {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
      const supabaseAuth = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace('Bearer ', '');
      const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(token);
      if (claimsErr || !claimsData?.claims) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }
      const atorId = String(claimsData.claims.sub ?? '') || null;

      const __json = await parseJsonBody(req, 'sincronizar-elisao-tarefa');
      if (!__json.success) return __json.response;
      const body = __json.data as ReqBody;
      const __contract = validatePayload(
        z.object({ tarefaId: z.string().uuid() }).passthrough(),
        (typeof body === 'object' ? body : {}) as unknown,
        'sincronizar-elisao-tarefa',
        req
      );
      if (!__contract.success) return __contract.response;
      const tarefaId = String(body.tarefaId);

      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabaseAdmin = createClient(supabaseUrl, serviceKey);
      const { data: tarefa, error: tarefaErr } = await supabaseAdmin
        .from('elisao_tarefas_acionaveis')
        .select('*, tarefa_id')
        .eq('id', tarefaId)
        .maybeSingle();
      if (tarefaErr) throw new Error(`elisao_tarefas_acionaveis: ${tarefaErr.message}`);
      if (!tarefa) return problem(req, 'NOT_FOUND', 'Tarefa de elisao nao encontrada');

      const valor = Number((tarefa as { valor_envolvido?: number | null }).valor_envolvido ?? 0);
      const valorFmt = valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
      const descricao =
        `${(tarefa as { descricao?: string | null }).descricao ?? (tarefa as { titulo: string }).titulo}\n\n` +
        `Valor estimado: R$ ${valorFmt}\n` +
        `Prazo: ${(tarefa as { prazo?: string | null }).prazo ?? 'N/D'}\n` +
        `Tipo: ${(tarefa as { tipo_oportunidade?: string | null }).tipo_oportunidade ?? (tarefa as { tipo?: string | null }).tipo ?? 'N/D'}`;

      const campos = {
        titulo: `[RECUPERACAO FISCAL] ${(tarefa as { titulo: string }).titulo}`,
        descricao,
        prioridade: valor >= 50_000 ? 'high' : 'medium',
        etiquetas: ['elisao', 'recuperacao-fiscal'],
      };

      let taskId = ((tarefa as { tarefa_id?: string | null }).tarefa_id ?? null) as string | null;
      let action: 'created' | 'updated' = 'updated';

      if (taskId) {
        const { error: errUpd } = await supabaseAdmin.from('tarefas').update(campos).eq('id', taskId);
        if (errUpd) throw new Error(`tarefas(update): ${errUpd.message}`);
      } else {
        const { data: nova, error: errIns } = await supabaseAdmin
          .from('tarefas')
          .insert({
            sistema: 'finance',
            tipo: 'recuperacao_fiscal',
            ...campos,
            criado_por_id: atorId,
            time_id: TIME_ID,
            status: 'todo',
            origem_evento: 'elisao.tarefa_criada',
            ref_tipo: REF_TIPO,
            ref_id: tarefaId,
            conclusao: 'manual',
            chave_idempotencia: `${REF_TIPO}:${tarefaId}`,
          })
          .select('id')
          .single();
        if (errIns || !nova) throw new Error(`tarefas(insert): ${errIns?.message ?? 'sem id'}`);
        taskId = (nova as { id: string }).id;
        action = 'created';

        const { error: errVinc } = await supabaseAdmin
          .from('elisao_tarefas_acionaveis')
          .update({ tarefa_id: taskId, sincronizado_em: new Date().toISOString() })
          .eq('id', tarefaId);
        if (errVinc) throw new Error(`vinculo: ${errVinc.message}`);
      }

      logger.info('ok', { action, task_id: taskId });
      return new Response(JSON.stringify({ success: true, taskId, action }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      logger.error('falha', { error_message: mensagemErro(err) });
      await segundoPlano(logger.flush());
      return problem(req, 'INTERNAL', 'Erro ao registrar a tarefa de elisao');
    }
  })
);