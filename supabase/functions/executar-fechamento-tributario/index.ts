// ============================================
// EDGE: executar-fechamento-tributario (P10)
// 6 etapas validadas + auditoria + bloqueio
// ============================================
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { exigirVinculoEmpresa } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';

// Timeout do envio: mesmo fornecedor (Resend) e mesma ordem de grandeza do
// `TIMEOUT_CANAL_MS` de monitor-health; evita um lote inteiro travar num envio.
const RESEND_TIMEOUT_MS = 10000;
const _FechamentoSchema = z.object({
  empresa_id: z.string().uuid(),
  ano: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
});

interface CheckResult {
  id: string;
  label: string;
  ok: boolean;
  critical: boolean;
  detail: string;
}

interface ReqBody {
  empresa_id: string;
  ano: number;
  mes: number;
  forcar?: boolean;
  justificativa?: string;
  observacoes?: string;
}

Deno.serve(
  withEdgeObservability('executar-fechamento-tributario', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    const log = createLogger('executar-fechamento-tributario', getRequestId(req));
    const startedAt = Date.now();

    try {
      const url = Deno.env.get('SUPABASE_URL')!;
      const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
      const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const authHeader = req.headers.get('Authorization');
      if (!authHeader) {
        return problem(req, 'UNAUTHORIZED', 'missing_auth');
      }

      const userClient = createClient(url, anon, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData.user) {
        return problem(req, 'UNAUTHORIZED', 'invalid_token');
      }
      const uid = userData.user.id;

      // RBAC: admin ou financeiro
      const admin = createClient(url, service);
      const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', uid);
      const hasRole = (roles ?? []).some((r) => r.role === 'admin' || r.role === 'financeiro');
      if (!hasRole) {
        return problem(req, 'FORBIDDEN', 'forbidden');
      }
      const isAdmin = (roles ?? []).some((r) => r.role === 'admin');

      const _raw = await req.json();
      const _v = await validateContract(_FechamentoSchema, _raw, req);
      if (!_v.success) return _v.response;
      const body = _v.data as unknown as ReqBody;
      if (!body.empresa_id || !body.ano || !body.mes) {
        return problem(req, 'VALIDATION_ERROR', 'invalid_payload');
      }

      // O RBAC acima é global (user_roles não tem empresa_id): ser "financeiro"
      // não diz em qual empresa. Sem este vínculo, o body.empresa_id permitiria
      // ler e ESCREVER o fechamento tributário de outro tenant via service-role.
      const escopo = await exigirVinculoEmpresa(uid, body.empresa_id, req);
      if (!escopo.ok) return escopo.resposta;

      log.info('fechamento_iniciado', {
        context: { empresa_id: body.empresa_id, ano: body.ano, mes: body.mes },
      });

      const checks: CheckResult[] = [];

      // 1. Apuração consolidada
      const { data: apur } = await admin
        .from('apuracoes_tributarias')
        .select('id, total_geral, status')
        .eq('empresa_id', body.empresa_id)
        .eq('ano', body.ano)
        .eq('mes', body.mes)
        .maybeSingle();
      checks.push({
        id: 'apuracao',
        label: 'Apuração tributária consolidada',
        ok: !!apur,
        critical: true,
        detail: apur
          ? `Total apurado: R$ ${Number(apur.total_geral || 0).toFixed(2)}`
          : 'Não encontrada',
      });
      const totalApurado = Number(apur?.total_geral ?? 0);

      // 2. Conformidade ≥ 70
      const { data: conf } = await admin
        .from('verificacoes_conformidade' as never)
        .select('score')
        .eq('empresa_id', body.empresa_id)
        // verificacoes_conformidade não tem `verificado_em` (nem é declarada
        // em nenhuma migration); a coluna de data é `created_at`, como já
        // usam useConformidadeFiscal e useComplianceKpis. Com o nome errado o
        // select falhava, score caía para 0 e o check crítico de conformidade
        // reprovava todo fechamento
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      const score = Number((conf as { score?: number } | null)?.score ?? 0);
      checks.push({
        id: 'conformidade',
        label: 'Conformidade fiscal ≥ 70',
        ok: score >= 70,
        critical: true,
        detail: `Score atual: ${score.toFixed(0)}/100`,
      });

      // 3. DARFs gerados. A tabela é `darfs`: `relatorios_tributarios` não existe
      // em nenhuma migration nem nos tipos gerados, então a consulta antiga
      // falhava com 42P01. Como o `error` não era checado, o `?? 0` transformava
      // a falha em "0 guia(s) registrada(s)" sem ter medido nada.
      const periodo = `${body.ano}-${String(body.mes).padStart(2, '0')}`;
      const { count: darfsCount, error: erroDarfs } = await admin
        .from('darfs')
        .select('*', { count: 'exact', head: true })
        .eq('empresa_id', body.empresa_id)
        .like('competencia', `${periodo}%`);
      checks.push({
        id: 'darfs',
        label: 'DARFs/guias geradas',
        ok: !erroDarfs && (darfsCount ?? 0) > 0,
        critical: false,
        detail: erroDarfs
          ? `Falha ao consultar guias: ${erroDarfs.message}`
          : `${darfsCount ?? 0} guia(s) registrada(s)`,
      });

      // 4. Conciliação bancária do período (movimentações conciliadas)
      const inicio = `${body.ano}-${String(body.mes).padStart(2, '0')}-01`;
      const fimDate = new Date(body.ano, body.mes, 0);
      const fim = `${body.ano}-${String(body.mes).padStart(2, '0')}-${String(fimDate.getDate()).padStart(2, '0')}`;
      // transacoes_bancarias não tem empresa_id: o escopo por empresa passa por
      // conta_bancaria_id. Com o filtro antigo a consulta falhava (42703), e
      // `count` vinha nulo — o `?? 0` fazia este controle passar como ok sem ter
      // medido transação nenhuma.
      const { data: contasDaEmpresa, error: erroContas } = await admin
        .from('contas_bancarias')
        .select('id')
        .eq('empresa_id', body.empresa_id);
      if (erroContas) throw erroContas;
      const idsContas = (contasDaEmpresa ?? []).map((c) => c.id);

      const { count: pendentes, error: erroPendentes } = await admin
        .from('transacoes_bancarias')
        .select('*', { count: 'exact', head: true })
        .in('conta_bancaria_id', idsContas)
        .gte('data', inicio)
        .lte('data', fim)
        .eq('conciliada', false);
      if (erroPendentes) throw erroPendentes;
      checks.push({
        id: 'conciliacao',
        label: 'Conciliação bancária do período',
        ok: (pendentes ?? 0) === 0,
        critical: false,
        detail: `${pendentes ?? 0} transação(ões) pendente(s)`,
      });

      // 5. Decisão de regime cacheada
      const { data: regime } = await admin
        .from('regime_decision_cache' as never)
        .select('decisao, expires_at')
        .eq('empresa_id', body.empresa_id)
        .eq('ano', body.ano)
        .eq('mes', body.mes)
        .maybeSingle();
      checks.push({
        id: 'regime',
        label: 'Decisão de regime cacheada',
        ok: !!regime,
        critical: false,
        detail: regime ? 'Cache válido encontrado' : 'Recomendação não calculada',
      });

      // 6. SPED preliminar. A tabela é `sped_contabil_arquivos` (mesmo 42P01 do
      // check de DARFs). O filtro é pelo período que o arquivo cobre: `competencia`
      // é derivada do período e pode vir nula nos arquivos gerados pelas edges.
      const { count: spedCount, error: erroSped } = await admin
        .from('sped_contabil_arquivos')
        .select('*', { count: 'exact', head: true })
        .eq('empresa_id', body.empresa_id)
        .lte('periodo_inicio', fim)
        .gte('periodo_fim', inicio);
      checks.push({
        id: 'sped',
        label: 'SPED preliminar gerado',
        ok: !erroSped && (spedCount ?? 0) > 0,
        critical: false,
        detail: erroSped
          ? `Falha ao consultar arquivos SPED: ${erroSped.message}`
          : `${spedCount ?? 0} arquivo(s) SPED`,
      });

      // Avaliação
      const criticalFails = checks.filter((c) => c.critical && !c.ok);
      const allOk = checks.every((c) => c.ok);
      const podeFechar =
        criticalFails.length === 0 || (body.forcar && isAdmin && body.justificativa);

      if (!podeFechar && body.forcar && !isAdmin) {
        return problem(req, 'FORBIDDEN', 'force_requires_admin', undefined, { checks });
      }

      if (!podeFechar) {
        // Apenas registra status em_revisao
        const { data: upserted } = await admin
          .from('fechamentos_tributarios')
          .upsert(
            {
              empresa_id: body.empresa_id,
              ano: body.ano,
              mes: body.mes,
              status: 'em_revisao',
              checklist: checks,
              score_conformidade: score,
              total_apurado: totalApurado,
              observacoes: body.observacoes,
              created_by: uid,
            },
            { onConflict: 'empresa_id,ano,mes' }
          )
          .select()
          .maybeSingle();

        log.warn('fechamento_bloqueado', {
          duration_ms: Date.now() - startedAt,
          context: { criticos: criticalFails.length },
        });
        await log.flush();

        return new Response(
          JSON.stringify({
            success: false,
            status: 'em_revisao',
            fechamento: upserted,
            checks,
            critical_fails: criticalFails,
            message: 'Etapas críticas falharam. Resolva ou solicite admin para forçar.',
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Fechar
      const { data: fechamento, error: errFech } = await admin
        .from('fechamentos_tributarios')
        .upsert(
          {
            empresa_id: body.empresa_id,
            ano: body.ano,
            mes: body.mes,
            status: 'fechado',
            checklist: checks,
            score_conformidade: score,
            total_apurado: totalApurado,
            observacoes: body.observacoes,
            forcado: !!body.forcar && criticalFails.length > 0,
            justificativa_forcado: body.forcar ? (body.justificativa ?? null) : null,
            fechado_por: uid,
            fechado_em: new Date().toISOString(),
            created_by: uid,
          },
          { onConflict: 'empresa_id,ano,mes' }
        )
        .select()
        .maybeSingle();

      if (errFech) throw errFech;

      // Opcional: notificar via Resend (best-effort)
      try {
        const resendKey = Deno.env.get('RESEND_API_KEY');
        if (resendKey) {
          const { data: empresa } = await admin
            .from('empresas')
            .select('razao_social, email')
            .eq('id', body.empresa_id)
            .maybeSingle();
          const dest = empresa?.email;
          if (dest) {
            await fetchComTimeout(
              'https://api.resend.com/emails',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${resendKey}`,
                },
                body: JSON.stringify({
                  from:
                    Deno.env.get('RESEND_FROM') ?? 'Fechamento Tributário <onboarding@resend.dev>',
                  to: [dest],
                  subject: `Fechamento ${periodo} concluído — ${empresa?.razao_social ?? ''}`,
                  html: `<h2>Fechamento tributário concluído</h2>
                <p>Período: <strong>${periodo}</strong></p>
                <p>Score conformidade: <strong>${score.toFixed(0)}/100</strong></p>
                <p>Total apurado: <strong>R$ ${totalApurado.toFixed(2)}</strong></p>
                <p>Status: <strong>${allOk ? 'Concluído com sucesso' : 'Concluído com ressalvas'}</strong></p>`,
                }),
              },
              RESEND_TIMEOUT_MS
            );
          }
        }
      } catch (e) {
        log.warn('notificacao_falha', {
          error_message: e instanceof Error ? e.message : String(e),
        });
      }

      log.info('fechamento_concluido', {
        duration_ms: Date.now() - startedAt,
        status_code: 200,
      });
      await log.flush();

      return new Response(
        JSON.stringify({
          success: true,
          status: 'fechado',
          fechamento,
          checks,
          score,
          total_apurado: totalApurado,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log.error('erro_fechamento', { error_message: msg, duration_ms: Date.now() - startedAt });
      await log.flush();
      return problem(req, 'INTERNAL', 'Erro interno no fechamento tributário');
    }
  })
);
