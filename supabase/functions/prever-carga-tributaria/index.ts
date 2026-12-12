// Edge: prever-carga-tributaria — versao deterministica e ancorada no historico real
// Substitui a versao com Lovable AI Gateway (que exigia LOVABLE_API_KEY inexistente neste projeto).
// Mantem o MESMO contrato consumido por usePrevisaoTributaria.ts:
//   { empresa_id, gerado_em, historico_meses, previsao_base[], cenario_conservador_total,
//     cenario_agressivo_total, acoes_recomendadas[], resumo_executivo, origem }
// Calculo puro em ../_shared/previsao-carga.ts (testado em ../_shared/previsao-carga_test.ts).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { respostaPreflight, jsonComCors } from '../_shared/cors.ts';
import { z } from '../_shared/zod.ts';
import { exigirInternaOuUsuario } from '../_shared/auth-guard.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import {
  MESES_PROJETADOS_PADRAO,
  projetarCargaTributaria,
  type HistoricoFaturamento,
  type PrevisaoMesCarga,
} from '../_shared/previsao-carga.ts';

const ReqBodySchema = z.object({
  empresa_id: z.string().uuid(),
  meses_historico: z.number().int().min(3).max(24).default(12),
});

interface AcaoRecomendada {
  titulo: string;
  descricao: string;
  impacto_estimado_brl: number;
  prioridade: 'alta' | 'media' | 'baixa';
}

interface PrevisaoResponse {
  empresa_id: string;
  gerado_em: string;
  historico_meses: number;
  previsao_base: PrevisaoMesCarga[];
  cenario_conservador_total: number;
  cenario_agressivo_total: number;
  acoes_recomendadas: AcaoRecomendada[];
  resumo_executivo: string;
  origem: 'dados_reais' | 'sem_historico' | 'stub_deterministico';
  /** Carga efetiva apurada (% sobre receita) usada na projecao; null quando indefinida. */
  carga_efetiva_pct: number | null;
  base_mensal: number;
  dispersao_mensal: number;
}

/**
 * Oportunidades fiscais genericas. `impacto_estimado_brl` fica em 0 porque o
 * ganho depende de apuracao caso a caso (creditos a levantar, regime a simular)
 * — antes era um percentual arbitrario da base projetada (8%/5%/3%/1%), que
 * aparecia no painel como economia garantida. A UI mostra "A apurar" quando 0.
 */
const ACOES_RECOMENDADAS: AcaoRecomendada[] = [
  {
    titulo: 'Revisão de créditos PIS/COFINS sobre insumos',
    descricao:
      'Apurar créditos não-cumulativos sobre energia elétrica, insumos industriais e fretes nos últimos 5 anos (Lei 10.637/02 + Lei 10.833/03).',
    impacto_estimado_brl: 0,
    prioridade: 'alta',
  },
  {
    titulo: 'Simulação do regime tributário ótimo',
    descricao:
      'Comparar Simples Nacional vs Lucro Presumido vs Lucro Real considerando a transição CBS+IBS a partir de 2026.',
    impacto_estimado_brl: 0,
    prioridade: 'alta',
  },
  {
    titulo: 'Aproveitamento de créditos de ICMS-ST',
    descricao:
      'Recuperar ICMS pago a maior em operações com substituição tributária (Art. 166 CTN + Convênio CONFAZ 13/97).',
    impacto_estimado_brl: 0,
    prioridade: 'media',
  },
  {
    titulo: 'Adesão ao split payment voluntário',
    descricao: 'Reduzir ICMS próprio devido via programa de conformidade tributária.',
    impacto_estimado_brl: 0,
    prioridade: 'baixa',
  },
];

Deno.serve(
  withEdgeObservability('prever-carga-tributaria', async (req) => {
    if (req.method === 'OPTIONS') return respostaPreflight(req);
    if (req.method !== 'POST') return jsonComCors({ error: 'Método não permitido' }, 405, req);

    const guard = await exigirInternaOuUsuario(req);
    if (!guard.ok) return guard.resposta;

    try {
      const parsed = ReqBodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success)
        return problem(
          req,
          'VALIDATION_ERROR',
          'empresa_id ou meses_historico inválido',
          parsed.error
        );
      const { empresa_id: empresaId, meses_historico: mesesHistorico } = parsed.data;

      const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
      const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

      let historico: HistoricoFaturamento[] = [];

      if (SUPABASE_URL && SERVICE_KEY) {
        const supa = createClient(SUPABASE_URL, SERVICE_KEY);

        if (guard.dados.origem === 'usuario') {
          const { data: isAdmin } = await supa.rpc('has_role', {
            _user_id: guard.dados.userId,
            _role: 'admin',
          });
          if (!isAdmin) {
            const { data: vinculo } = await supa
              .from('user_empresas')
              .select('id')
              .eq('user_id', guard.dados.userId)
              .eq('empresa_id', empresaId)
              .eq('ativo', true)
              .maybeSingle();
            if (!vinculo)
              return jsonComCors({ error: 'Sem permissão para esta empresa' }, 403, req);
          }
        }

        const { data: fat } = await supa
          .from('faturamento_mensal')
          .select('receita_bruta, valor_impostos')
          .eq('empresa_id', empresaId)
          .order('ano', { ascending: false })
          .order('mes', { ascending: false })
          .limit(mesesHistorico);

        historico = (fat ?? []).map((r) => ({
          receita_bruta: Number(r.receita_bruta ?? 0),
          valor_impostos: Number(r.valor_impostos ?? 0),
        }));
      }

      const projecao = projetarCargaTributaria(historico, MESES_PROJETADOS_PADRAO);

      const resposta: PrevisaoResponse = {
        empresa_id: empresaId,
        gerado_em: new Date().toISOString(),
        historico_meses: projecao.historico_meses,
        previsao_base: projecao.previsao_base,
        cenario_conservador_total: projecao.cenario_conservador_total,
        cenario_agressivo_total: projecao.cenario_agressivo_total,
        acoes_recomendadas: projecao.origem === 'dados_reais' ? ACOES_RECOMENDADAS : [],
        resumo_executivo: projecao.resumo_executivo,
        origem: projecao.origem,
        carga_efetiva_pct: projecao.carga_efetiva_pct,
        base_mensal: projecao.base_mensal,
        dispersao_mensal: projecao.dispersao_mensal,
      };

      return jsonComCors(resposta, 200, req);
    } catch (err) {
      return jsonComCors({ error: err instanceof Error ? err.message : 'Erro interno' }, 500, req);
    }
  })
);
