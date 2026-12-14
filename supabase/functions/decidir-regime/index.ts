import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import {
  simularSimples,
  simularPresumido,
  simularReal,
  ParametrosSimulacao,
  RegimeTributario,
  FaturamentoMes,
  FolhaMes,
} from '../_shared/tributario-logic.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
function decidirRegimeInternal(
  p: ParametrosSimulacao,
  ano: number,
  mes: number,
  regimeAtual?: RegimeTributario
) {
  const cenarios = [simularSimples(p, ano, mes), simularPresumido(p), simularReal(p)];
  const elegiveis = cenarios
    .filter((c) => c.elegivel)
    .sort((a, b) => a.totalTributos - b.totalTributos);
  const recomendado = elegiveis[0] || cenarios[2];
  const segundoLugar = elegiveis[1];
  let economia: number | undefined;
  if (regimeAtual) {
    const atual = cenarios.find((c) => c.regime === regimeAtual);
    if (atual?.elegivel) economia = atual.totalTributos - recomendado.totalTributos;
  }
  const alertas: string[] = [];
  if (segundoLugar) {
    const diff =
      ((segundoLugar.totalTributos - recomendado.totalTributos) / recomendado.totalTributos) * 100;
    if (diff < 5)
      alertas.push(
        `Diferença pequena (${diff.toFixed(1)}%) entre ${recomendado.nome} e ${segundoLugar.nome}.`
      );
  }
  const justificativa = `${recomendado.nome} apresenta a menor carga: R$ ${recomendado.totalTributos.toFixed(0)} (${recomendado.cargaEfetiva.toFixed(2)}%).`;
  return {
    cenarios,
    recomendado,
    segundoLugar,
    economiaAnualVsAtual: economia,
    alertas,
    justificativa,
  };
}

/** Converte para número finito ou `undefined` (aceita string numérica de legado). */
function numeroFinito(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max);
}

/** Campos numéricos aceitos no override, com faixa legal de saneamento. */
const CAMPOS_NUMERICOS: Record<string, [number, number]> = {
  percentualIndustria: [0, 100],
  percentualRevenda: [0, 100],
  aliquotaICMS: [0, 1],
  aliquotaISS: [0, 1],
  sublimiteEstadual: [0, Number.MAX_SAFE_INTEGER],
  issRetidoFonte: [0, Number.MAX_SAFE_INTEGER],
  aliquotaRAT: [0, 0.06],
  aliquotaTerceiros: [0, 0.08],
  presuncaoIrpjServicos: [0.08, 0.32],
  presuncaoCsllServicos: [0.12, 0.32],
  comprasComCreditoICMS: [0, Number.MAX_SAFE_INTEGER],
  prejuizoFiscalAcumulado: [0, Number.MAX_SAFE_INTEGER],
  baseNegativaCsllAcumulada: [0, Number.MAX_SAFE_INTEGER],
};

/**
 * Normaliza `parametrosOverride` preservando os campos avançados do motor
 * (periodicidade, prejuízos, alíquotas, presunções) que antes eram descartados,
 * causando divergência entre o cálculo do cliente e o do servidor.
 */
function normalizarOverride(raw: unknown): Partial<ParametrosSimulacao> {
  const out: Record<string, unknown> = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;

  for (const [campo, [min, max]] of Object.entries(CAMPOS_NUMERICOS)) {
    const n = numeroFinito(src[campo]);
    if (n !== undefined) out[campo] = clamp(n, min, max);
  }

  if (typeof src.atividadePrincipal === 'string') {
    out.atividadePrincipal = src.atividadePrincipal.slice(0, 120);
  }
  if (typeof src.cnaePrincipal === 'string') {
    out.cnaePrincipal = src.cnaePrincipal.slice(0, 120);
  }
  if (src.periodicidadeApuracao === 'anual' || src.periodicidadeApuracao === 'trimestral') {
    out.periodicidadeApuracao = src.periodicidadeApuracao;
  }
  if (Array.isArray(src.lucroTrimestral) && src.lucroTrimestral.length === 4) {
    const tri = src.lucroTrimestral.map((v) => numeroFinito(v));
    if (tri.every((v) => v !== undefined)) out.lucroTrimestral = tri as number[];
  }

  return out as Partial<ParametrosSimulacao>;
}

Deno.serve(
  withEdgeObservability('decidir-regime', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    const logger = createLogger('decidir-regime', getRequestId(req));

    try {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      // Cliente vinculado ao JWT do chamador: valida a identidade de verdade.
      const sbUser = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY')!,
        {
          global: { headers: { Authorization: authHeader } },
        }
      );
      const { data: userData, error: userError } = await sbUser.auth.getUser();
      const userId = userData?.user?.id;
      if (userError || !userId) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const sb = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      );

      // STEP 36: decisão de regime chama IA e é cara por chamada.
      const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
      const { checkRateLimit, rateLimitResponse } = await import('../_shared/rate-limit.ts');
      const rl = await checkRateLimit(sb, {
        endpoint: 'decidir-regime',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

      const raw = await req.json().catch(() => ({}));
      const { z } = await import('https://deno.land/x/zod@v3.22.4/mod.ts');
      const { validatePayload, createErrorResponse } = await import('../_shared/validation.ts');
      const DecidirBodySchema = z
        .object({
          empresaId: z.string().uuid(),
          anoReferencia: z.number().int().optional().nullable(),
          mesReferencia: z.number().int().min(1).max(12).optional().nullable(),
          parametrosOverride: z.record(z.any()).optional().nullable(),
          regimeAtual: z
            .enum(['simples_nacional', 'lucro_presumido', 'lucro_real'])
            .optional()
            .nullable(),
          persist: z.boolean().optional(),
        })
        .passthrough();
      const parsed = validatePayload(DecidirBodySchema, raw, 'decidir-regime');
      if (!parsed.success) return parsed.response;
      const {
        empresaId,
        anoReferencia,
        mesReferencia,
        parametrosOverride,
        regimeAtual,
        persist = true,
      } = parsed.data as Record<string, any>;

      // Autorização multi-tenant: a leitura passa pelo RLS do próprio usuário.
      const { data: empresaPermitida, error: empresaError } = await sbUser
        .from('empresas')
        .select('id')
        .eq('id', empresaId)
        .maybeSingle();
      if (empresaError)
        throw new Error(`Falha ao validar acesso a empresa: ${empresaError.message}`);
      if (!empresaPermitida) {
        return problem(req, 'FORBIDDEN', 'Forbidden');
      }

      const hoje = new Date();
      const ano = anoReferencia ?? hoje.getFullYear();
      const mes = mesReferencia ?? hoje.getMonth() + 1;

      // Buscar dados reais da empresa para a simulação
      const [faturamentoResult, folhaResult] = await Promise.all([
        sb
          .from('faturamento_mensal')
          .select('*')
          .eq('empresa_id', empresaId)
          .order('ano', { ascending: false })
          .order('mes', { ascending: false })
          .limit(24),
        sb
          .from('folha_pagamento')
          .select('*')
          .eq('empresa_id', empresaId)
          .order('ano', { ascending: false })
          .order('mes', { ascending: false })
          .limit(24),
      ]);
      if (faturamentoResult.error)
        throw new Error(`Falha ao carregar faturamento: ${faturamentoResult.error.message}`);
      if (folhaResult.error)
        throw new Error(`Falha ao carregar folha de pagamento: ${folhaResult.error.message}`);
      const faturamento = faturamentoResult.data;
      const folha = folhaResult.data;

      const faturamentoMensal: FaturamentoMes[] = (faturamento || []).map((f) => ({
        ano: f.ano,
        mes: f.mes,
        receita_bruta: Number(f.receita_bruta) || 0,
      }));
      const folhaMensal: FolhaMes[] = (folha || []).map((f) => ({
        ano: f.ano,
        mes: f.mes,
        salarios: Number(f.salarios) || 0,
        pro_labore: Number(f.pro_labore) || 0,
        encargos: Number(f.encargos) || 0,
        total_folha:
          Number(f.total_folha ?? (Number(f.salarios) || 0) + (Number(f.encargos) || 0)) || 0,
      }));

      const faturamentoAnual =
        faturamentoMensal.filter((f) => f.ano === ano).reduce((a, f) => a + f.receita_bruta, 0) ||
        faturamentoMensal.slice(0, 12).reduce((a, f) => a + f.receita_bruta, 0);
      const folhaAnual =
        folhaMensal.filter((f) => f.ano === ano).reduce((a, f) => a + f.total_folha, 0) ||
        folhaMensal.slice(0, 12).reduce((a, f) => a + f.total_folha, 0);

      const params: ParametrosSimulacao = {
        ...normalizarOverride(parametrosOverride),
        faturamentoAnual: numeroFinito(parametrosOverride?.faturamentoAnual) ?? faturamentoAnual,
        faturamentoMensal,
        folhaMensal,
        folhaAnual: numeroFinito(parametrosOverride?.folhaAnual) ?? folhaAnual,
        margemLucro: numeroFinito(parametrosOverride?.margemLucro) ?? 15,
        percentualServicos: numeroFinito(parametrosOverride?.percentualServicos) ?? 50,
        comprasComCredito: numeroFinito(parametrosOverride?.comprasComCredito) ?? 0,
        despesasOperacionais: numeroFinito(parametrosOverride?.despesasOperacionais) ?? 0,
      };

      // CACHE LOOKUP
      const cacheable =
        persist && (!parametrosOverride || Object.keys(parametrosOverride).length === 0);
      if (cacheable) {
        const { data: cached, error: cacheReadError } = await sb
          .from('regime_decision_cache')
          .select('decisao, expires_at')
          .eq('empresa_id', empresaId)
          .eq('ano', ano)
          .eq('mes', mes)
          .gt('expires_at', new Date().toISOString())
          .maybeSingle();
        if (cacheReadError)
          throw new Error(`Falha ao consultar cache tributario: ${cacheReadError.message}`);
        if (cached?.decisao) {
          // Log cache hit in audit trail
          const { error: auditError } = await sb.from('tax_audit_trail').insert({
            user_id: userId,
            empresa_id: empresaId,
            ano,
            mes,
            action: 'cache_hit',
            parameters: params,
          });
          if (auditError)
            throw new Error(`Falha ao registrar auditoria tributaria: ${auditError.message}`);

          return new Response(
            JSON.stringify({ ...(cached.decisao as object), params, fromCache: true }),
            {
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
      }

      const resultado = decidirRegimeInternal(params, ano, mes, regimeAtual);

      // AI Justification logic kept...
      let justificativaIA = null;
      try {
        const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
        if (OPENROUTER_API_KEY) {
          const prompt = `Analise os cenários tributários abaixo e forneça uma recomendação executiva curta (máx 3 frases) em português:
        ${JSON.stringify(resultado.cenarios)}
        
        Regime Recomendado: ${resultado.recomendado.nome}
        Economia Estimada: R$ ${resultado.economiaAnualVsAtual || 0}`;

          const { response: aiResponse, text: aiResponseText } = await fetchComTimeout(
            'https://openrouter.ai/api/v1/chat/completions',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: 'google/gemini-3-flash-preview',
                messages: [
                  { role: 'system', content: 'Você é um consultor tributário sênior.' },
                  { role: 'user', content: prompt },
                ],
              }),
            }
          );

          if (aiResponse.ok) {
            const aiData = JSON.parse(aiResponseText);
            justificativaIA = aiData.choices?.[0]?.message?.content;
          }
        }
      } catch (e) {
        logger.error('ai_error', { error_message: e instanceof Error ? e.message : String(e) });
      }

      const finalResponse = { ...resultado, justificativaIA, params };

      if (persist) {
        // A operacao so e confirmada depois que sua trilha obrigatoria foi gravada.
        const { error: auditError } = await sb.from('tax_audit_trail').insert({
          user_id: userId,
          empresa_id: empresaId,
          ano,
          mes,
          action: 'simulated',
          parameters: params,
          prompt: justificativaIA ? 'AI justification prompt' : null,
          response: justificativaIA,
          is_ai_justified: !!justificativaIA,
        });
        if (auditError)
          throw new Error(`Falha ao registrar auditoria tributaria: ${auditError.message}`);
      }

      if (cacheable) {
        const { error: cacheWriteError } = await sb.from('regime_decision_cache').upsert({
          empresa_id: empresaId,
          ano,
          mes,
          decisao: finalResponse,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });
        if (cacheWriteError) {
          logger.warn('regime_cache_write_failed', {
            error_message: cacheWriteError.message,
            context: { empresa_id: empresaId, ano, mes },
          });
          await logger.flush();
        }
      }

      // flush antes do retorno normal — um ai_error ou cache warn no buffer
      // deste logger não seria persistido pelo wrapper (instância distinta).
      await logger.flush();
      return new Response(JSON.stringify(finalResponse), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      logger.error('decidir_regime_failed', { error_message: message });
      await logger.flush();
      return problem(req, 'INTERNAL', 'Erro interno ao decidir regime');
    }
  })
);
