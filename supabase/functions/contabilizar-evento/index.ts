// Edge function: contabilizar-evento
// Aplica regras de contabilização automática a um evento financeiro
// (conta_pagar / conta_receber / movimentacao) gerando um lançamento
// contábil em partidas dobradas.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import {
  ContabilizarEventoSchema,
  validatePayload,
  createErrorResponse,
} from '../_shared/validation.ts';
import { problem } from '../_shared/http-errors.ts';

// Body interface removed in favor of Zod schema

function renderTemplate(tpl: string | null | undefined, data: Record<string, unknown>): string {
  // Regra de automação sem historico_template (insert legado/null) cai no
  // default histórico do schema ({descricao}) em vez de derrubar a função.
  return (tpl ?? '{descricao}').replace(/\{(\w+)\}/g, (_, k) => String(data[k] ?? ''));
}

export function handler(req: Request): Promise<Response> {
  return withEdgeObservability('contabilizar-evento', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const auth = req.headers.get('Authorization');
    if (!auth) {
      return problem(req, 'UNAUTHORIZED', 'unauthorized');
    }

    // Validar JWT
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: auth } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return problem(req, 'UNAUTHORIZED', 'invalid token');
    }
    const userId = userData.user.id;

    const rawBody = await req.json().catch(() => ({}));
    const validation = validatePayload(ContabilizarEventoSchema, rawBody, 'contabilizar-evento');
    if (!validation.success) {
      return validation.response;
    }
    const body = validation.data;

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Qualquer authenticated passava sem checar role nem vínculo com a
    // empresa — este client usa service_role e ignora RLS, então sem esta
    // checagem qualquer usuário logado grava lançamento contábil em
    // QUALQUER empresa via empresa_id arbitrário no body. Admin (role ativa)
    // tem acesso global, igual ao resto do sistema (empresa_acessivel) — só
    // financeiro exige vínculo ativo com a empresa do evento.
    const { data: isAdmin } = await admin.rpc('has_role', { _user_id: userId, _role: 'admin' });
    if (!isAdmin) {
      const [{ data: papeis }, { data: vinculo }] = await Promise.all([
        admin
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .eq('role', 'financeiro')
          .eq('is_active', true),
        admin
          .from('user_empresas')
          .select('id')
          .eq('user_id', userId)
          .eq('empresa_id', body.empresa_id)
          .eq('ativo', true)
          .maybeSingle(),
      ]);
      if (!papeis?.length || !vinculo) {
        return problem(req, 'FORBIDDEN', 'Sem permissão para contabilizar eventos desta empresa');
      }
    }

    // Idempotência: já contabilizado?
    const { data: existente, error: existenteErr } = await admin
      .from('eventos_contabilizacao_log')
      .select('id, lancamento_id')
      .eq('tipo_evento', body.tipo_evento)
      .eq('evento_id', body.evento_id)
      .eq('status', 'sucesso')
      .maybeSingle();

    // Ignorar este erro transformava falha de leitura em "nunca contabilizado"
    // e gerava lançamento duplicado no plano de contas.
    if (existenteErr) {
      console.error('[contabilizar-evento] falha ao consultar idempotência:', existenteErr.message);
      return problem(req, 'INTERNAL', `Falha na checagem de idempotência: ${existenteErr.message}`);
    }

    if (existente) {
      return new Response(
        JSON.stringify({
          status: 'duplicado',
          lancamento_id: existente.lancamento_id,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Buscar regras aplicáveis
    const { data: regras, error: regrasErr } = await admin
      .from('regras_contabilizacao_automatica')
      .select('*')
      .eq('empresa_id', body.empresa_id)
      .eq('tipo_evento', body.tipo_evento)
      .eq('ativo', true)
      .order('prioridade', { ascending: true });

    if (regrasErr) {
      return problem(req, 'INTERNAL', regrasErr.message);
    }

    // Selecionar regra: prioriza categoria match
    const regra = body.ignore_rules
      ? null
      : (regras?.find((r) => r.categoria_id === body.categoria_id) ??
        regras?.find((r) => !r.categoria_id));

    if (!regra) {
      // Simulação (dry_run) não grava no histórico: o painel lê os últimos eventos
      // e o contador "Sem regra" desta tabela.
      if (!body.dry_run) {
        const { error: semRegraErr } = await admin.from('eventos_contabilizacao_log').insert({
          evento: `${body.tipo_evento}.manual`,
          empresa_id: body.empresa_id,
          tipo_evento: body.tipo_evento,
          evento_id: body.evento_id,
          status: 'sem_regra',
          detalhe: 'Nenhuma regra ativa encontrada',
        });
        if (semRegraErr) {
          console.error('[contabilizar-evento] falha ao registrar sem_regra:', semRegraErr.message);
        }
      }
      return new Response(JSON.stringify({ status: 'sem_regra' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.dry_run) {
      return new Response(
        JSON.stringify({
          status: 'simulado',
          regra: { id: regra.id, nome: regra.nome },
          debito: regra.conta_debito_id,
          credito: regra.conta_credito_id,
          valor: body.valor,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Criar lançamento + 2 partidas
    const historico = renderTemplate(regra.historico_template, {
      descricao: body.descricao ?? '',
      valor: body.valor.toFixed(2),
      data: body.data,
    });

    const { data: lanc, error: lancErr } = await admin
      .from('lancamentos_contabeis')
      .insert({
        empresa_id: body.empresa_id,
        data_lancamento: body.data,
        historico,
        origem: body.tipo_evento,
        origem_id: body.evento_id,
        valor_total: body.valor,
        status: 'confirmado',
        created_by: userId,
      })
      .select('id')
      .single();

    if (lancErr || !lanc) {
      await admin.from('eventos_contabilizacao_log').insert({
        evento: `${body.tipo_evento}.manual`,
        empresa_id: body.empresa_id,
        tipo_evento: body.tipo_evento,
        evento_id: body.evento_id,
        regra_id: regra.id,
        status: 'erro',
        detalhe: lancErr?.message ?? 'falha lancamento',
      });
      return problem(req, 'INTERNAL', lancErr?.message ?? 'falha lancamento');
    }

    const { error: partErr } = await admin.from('partidas_contabeis').insert([
      {
        lancamento_id: lanc.id,
        empresa_id: body.empresa_id,
        conta_contabil_id: regra.conta_debito_id,
        tipo: 'debito',
        valor: body.valor,
        historico_complementar: historico,
      },
      {
        lancamento_id: lanc.id,
        empresa_id: body.empresa_id,
        conta_contabil_id: regra.conta_credito_id,
        tipo: 'credito',
        valor: body.valor,
        historico_complementar: historico,
      },
    ]);

    if (partErr) {
      await admin.from('lancamentos_contabeis').delete().eq('id', lanc.id);
      await admin.from('eventos_contabilizacao_log').insert({
        evento: `${body.tipo_evento}.manual`,
        empresa_id: body.empresa_id,
        tipo_evento: body.tipo_evento,
        evento_id: body.evento_id,
        regra_id: regra.id,
        status: 'erro',
        detalhe: partErr.message,
      });
      return problem(req, 'INTERNAL', partErr.message);
    }

    const { error: logErr } = await admin.from('eventos_contabilizacao_log').insert({
      evento: `${body.tipo_evento}.manual`,
      empresa_id: body.empresa_id,
      tipo_evento: body.tipo_evento,
      evento_id: body.evento_id,
      regra_id: regra.id,
      lancamento_id: lanc.id,
      status: 'sucesso',
    });

    // Este registro é o marcador de idempotência: sem ele, reprocessar o mesmo
    // evento cria um segundo lançamento. O lançamento é preservado (não é dado
    // inválido), mas o chamador precisa saber que a marcação falhou.
    if (logErr) {
      console.error('[contabilizar-evento] falha ao registrar idempotência:', logErr.message);
      return problem(
        req,
        'INTERNAL',
        `Lançamento ${lanc.id} criado, mas o registro de idempotência falhou: ${logErr.message}`
      );
    }

    return new Response(
      JSON.stringify({
        status: 'sucesso',
        lancamento_id: lanc.id,
        regra: { id: regra.id, nome: regra.nome },
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  })(req);
}

if (import.meta.main) {
  Deno.serve(handler);
}
