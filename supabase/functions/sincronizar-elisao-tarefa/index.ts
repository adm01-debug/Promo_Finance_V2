// Edge Function: sincronizar-elisao-tarefa
// RB-023: a tarefa de recuperacao fiscal (oportunidade de elisao) vira Tarefa no
// modulo de tarefas do proprio sistema. O Bitrix24 nao participa mais deste fluxo
// (a antiga edge `bitrix24-sync` foi removida na substituicao do Bitrix24).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
import { respostaJsonMalformado } from '../_shared/webhook-pipeline.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { RequestSchema } from './schema.ts';

const log = createLogger('sincronizar-elisao-tarefa');

const TIME_ID = 'financeiro';
const REF_TIPO = 'elisao_tarefa_acionavel';
const NAO_ENCONTRADA = 'Tarefa de elisao nao encontrada';

export interface HandlerDeps {
  verifyJwt: (token: string) => Promise<{ userId: string | null }>;
  admin: SupabaseLike;
  agora: () => Date;
}

/** Superficie do client usada aqui (o fake do harness tambem satisfaz). */
export interface SupabaseLike {
  // deno-lint-ignore no-explicit-any
  from: (tabela: string) => any;
}

interface LinhaElisao {
  id: string;
  titulo: string;
  descricao: string | null;
  valor_envolvido: number | null;
  prazo: string | null;
  tipo: string | null;
  tipo_oportunidade: string | null;
  tarefa_id?: string | null;
}

const moedaBr = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function montarCamposTarefa(tarefa: LinhaElisao) {
  const valor = Number(tarefa.valor_envolvido ?? 0);
  const descricao =
    `${tarefa.descricao ?? tarefa.titulo}\n\n` +
    `Valor estimado: R$ ${moedaBr(valor)}\n` +
    `Prazo: ${tarefa.prazo ?? 'N/D'}\n` +
    `Tipo: ${tipoOportunidade(tarefa)}`;
  return {
    titulo: `[RECUPERACAO FISCAL] ${tarefa.titulo}`,
    descricao,
    prioridade: valor >= 50_000 ? 'high' : 'medium',
    etiquetas: ['elisao', 'recuperacao-fiscal'],
  };
}

function tipoOportunidade(tarefa: LinhaElisao): string {
  return tarefa.tipo_oportunidade ?? tarefa.tipo ?? 'N/D';
}

export function createHandler(deps: HandlerDeps) {
  return async (req: Request): Promise<Response> => {
    const corsHeaders = corsHeadersPara(req);
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    if (req.method !== 'POST') {
      return problem(req, 'METHOD_NOT_ALLOWED', 'Metodo nao permitido', undefined, undefined, 405);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return problem(req, 'UNAUTHORIZED', 'Unauthorized');
    }
    const { userId } = await deps.verifyJwt(authHeader.replace('Bearer ', ''));
    if (!userId) return problem(req, 'UNAUTHORIZED', 'Unauthorized');

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return respostaJsonMalformado(corsHeaders);
    }
    const validacao = await validateContract(RequestSchema, raw, req);
    if (!validacao.success) return validacao.response;
    const { tarefaId } = validacao.data;

    // `tarefas.criado_por_id` guarda o COLABORADOR (dp_colaborador_id), não o id
    // de auth, e a leitura passa por `tarefas_pode`. Sem esta conversão a tarefa
    // nasce invisível para quem a criou e para o time.
    const { data: vinculo, error: erroVinculoUsuario } = await deps.admin
      .from('acesso_usuario')
      .select('colaborador_id')
      .eq('auth_user_id', userId)
      .maybeSingle();
    if (erroVinculoUsuario) throw new Error(`acesso_usuario: ${erroVinculoUsuario.message}`);
    const colaboradorId = (vinculo as { colaborador_id?: string } | null)?.colaborador_id ?? null;

    try {
      const { data: tarefa, error: erroBusca } = await deps.admin
        .from('elisao_tarefas_acionaveis')
        .select('*')
        .eq('id', tarefaId)
        .maybeSingle();
      if (erroBusca) throw new Error(`elisao_tarefas_acionaveis: ${erroBusca.message}`);
      if (!tarefa) return problem(req, 'NOT_FOUND', NAO_ENCONTRADA);

      const linha = tarefa as LinhaElisao;
      const campos = montarCamposTarefa(linha);
      let taskId = linha.tarefa_id ?? null;
      let action: 'created' | 'updated' = 'updated';

      if (taskId) {
        const { error: erroUpdate } = await deps.admin
          .from('tarefas')
          .update(campos)
          .eq('id', taskId);
        if (erroUpdate) throw new Error(`tarefas(update): ${erroUpdate.message}`);
      } else {
        const { data: nova, error: erroInsert } = await deps.admin
          .from('tarefas')
          .insert({
            sistema: 'finance',
            tipo: 'recuperacao_fiscal',
            ...campos,
            criado_por_id: colaboradorId,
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
        if (erroInsert || !nova) {
          // Insert anterior pode ter passado e só o vinculo falhado. A chave de
          // idempotencia e unica, entao o retry precisa achar a tarefa existente
          // em vez de estourar 409 para sempre e exigir conserto manual.
          const { data: existente } = await deps.admin
            .from('tarefas')
            .select('id')
            .eq('chave_idempotencia', `${REF_TIPO}:${tarefaId}`)
            .maybeSingle();
          const idExistente = (existente as { id?: string } | null)?.id;
          if (!idExistente) {
            throw new Error(`tarefas(insert): ${erroInsert?.message ?? 'sem id'}`);
          }
          taskId = idExistente;
        } else {
          taskId = (nova as { id: string }).id;
        }

        const { error: erroVinculo } = await deps.admin
          .from('elisao_tarefas_acionaveis')
          .update({ sincronizado_em: deps.agora().toISOString(), tarefa_id: taskId })
          .eq('id', tarefaId);
        if (erroVinculo) throw new Error(`vinculo: ${erroVinculo.message}`);
        action = 'created';
      }

      log.info('ok', { context: { action, task_id: taskId } });
      return json({ success: true, taskId, action, sistema: 'finance' });
    } catch (erro) {
      log.error('falha', { error_message: mensagemErro(erro) });
      return problem(req, 'INTERNAL', 'Erro ao registrar a tarefa de elisao');
    }
  };
}

function defaultDeps(): HandlerDeps {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return {
    verifyJwt: async (token) => {
      const { data, error } = await anon.auth.getClaims(token);
      if (error || !data?.claims?.sub) return { userId: null };
      return { userId: String(data.claims.sub) };
    },
    admin: admin as unknown as SupabaseLike,
    agora: () => new Date(),
  };
}

if (import.meta.main && !Deno.env.get('DENO_TESTING')) {
  Deno.serve(withEdgeObservability('sincronizar-elisao-tarefa', createHandler(defaultDeps())));
}
