// Edge: gerar-dre-tributaria — versão determinística (stub)
// Substitui a versão com Lovable AI Gateway.
// Calcula DRE com decomposição fiscal: CBS+IBS+PIS+COFINS+ICMS+ISS+IRPJ+CSLL.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { respostaPreflight, jsonComCors } from '../_shared/cors.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { z } from '../_shared/zod.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';

const ReqBodySchema = z.object({
  empresa_id: z.string().uuid(),
  periodo: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

Deno.serve(
  withEdgeObservability('gerar-dre-tributaria', async (req) => {
    if (req.method === 'OPTIONS') return respostaPreflight(req);
    if (req.method !== 'POST') return jsonComCors({ error: 'Método não permitido' }, 405, req);

    // [auth-guard] Funcao chamada pelo app com o JWT do usuario logado (Authorization
    // validado via getUser). Fail-closed: sem sessao valida -> 401.
    const guard = await exigirUsuario(req);
    if (!guard.ok) return guard.resposta;

    try {
      const parsed = ReqBodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success)
        if (!parsed.success)
          return problem(
            req,
            'VALIDATION_ERROR',
            'empresa_id e periodo YYYY-MM são obrigatórios',
            parsed.error
          );
      const { empresa_id: empresaId, periodo } = parsed.data;

      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

      let receitaBruta = 0;
      let regime = 'simples';

      if (supabaseUrl && serviceKey) {
        const supa = createClient(supabaseUrl, serviceKey);

        // service_role ignora RLS: valida o vínculo do usuário com a empresa
        // antes de ler dados fiscais (mesmo padrão de comparar-benchmark-setorial).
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
          if (!vinculo) return jsonComCors({ error: 'Sem permissão para esta empresa' }, 403, req);
        }

        const [ano, mes] = periodo.split('-').map(Number);

        const { data: fat } = await supa
          .from('faturamento_mensal')
          // `total_tributos` não existe em faturamento_mensal (e nada aqui usava
          // o valor): pedir a coluna derrubava o select inteiro e a DRE saía
          // com receita bruta zero
          .select('receita_bruta')
          .eq('empresa_id', empresaId)
          .eq('ano', ano)
          .eq('mes', mes)
          .maybeSingle();

        if (fat) {
          receitaBruta = Number(fat.receita_bruta || 0);
        }

        const { data: emp } = await supa
          .from('empresas')
          .select('regime_tributario')
          .eq('id', empresaId)
          .maybeSingle();
        if (typeof emp?.regime_tributario === 'string') regime = emp.regime_tributario;
      }

      // Sem faturamento no periodo nao se monta DRE: a receita era substituida
      // por 285000 fixos e TODA a DRE saia dai -- PIS, COFINS, ICMS, ISS,
      // CBS, IBS, imposto seletivo, IRPJ, CSLL e lucro liquido. O usuario via
      // uma DRE tributaria completa e plausivel construida sobre um numero que
      // nao existe. O painel ja trata a ausencia
      // (DRETributariaPanel.tsx:74 -> "Sem dados para o periodo."), entao devolver
      // nada e o comportamento honesto e nao quebra tela.
      if (receitaBruta === 0) {
        return jsonComCors(
          {
            dre: null,
            motivo: 'sem_faturamento_no_periodo',
            detalhe:
              'Nao ha faturamento lancado para o periodo informado. Lance o faturamento mensal para a DRE tributaria ser calculada.',
          },
          200,
          req
        );
      }

      // Decomposição fiscal proporcional à carga média brasileira
      const pis = receitaBruta * 0.0165;
      const cofins = receitaBruta * 0.076;
      const icms = receitaBruta * 0.04;
      const iss = receitaBruta * 0.025;
      // CBS+IBS já vigentes em 2026 (transição Reforma Tributária)
      const cbs = receitaBruta * 0.012; // 12% CBS em 2026
      const ibs = receitaBruta * 0.017; // IBS estadual+ municipal parcial
      const impostoSeletivo = receitaBruta * 0.004;

      const totalDeducoes = pis + cofins + icms + iss + cbs + ibs + impostoSeletivo;
      const receitaLiquida = receitaBruta - totalDeducoes;
      const custos = receitaLiquida * 0.55;
      const lucroBruto = receitaLiquida - custos;
      const irpj = lucroBruto * 0.15;
      const csll = lucroBruto * 0.09;
      const lucroLiquido = lucroBruto - irpj - csll;
      const cargaTributariaPct =
        receitaBruta > 0 ? Math.round((totalDeducoes / receitaBruta) * 1000) / 10 : 0;

      // Simulação regime ótimo: Lucro Real quando carga > 20%
      let comparativoRegimeOtimo = null;
      if (regime !== 'real') {
        const tributosReais = receitaBruta * 0.22;
        comparativoRegimeOtimo = {
          regime: 'real',
          tributos_estimados: Math.round(tributosReais),
          economia_potencial: Math.round(totalDeducoes - tributosReais),
        };
      }

      return jsonComCors(
        {
          dre: {
            periodo,
            receita_bruta: Math.round(receitaBruta),
            deducoes: {
              cbs: Math.round(cbs),
              ibs: Math.round(ibs),
              imposto_seletivo: Math.round(impostoSeletivo),
              pis: Math.round(pis),
              cofins: Math.round(cofins),
              icms: Math.round(icms),
              iss: Math.round(iss),
              total: Math.round(totalDeducoes),
            },
            receita_liquida: Math.round(receitaLiquida),
            custos: Math.round(custos),
            lucro_bruto: Math.round(lucroBruto),
            irpj: Math.round(irpj),
            csll: Math.round(csll),
            lucro_liquido: Math.round(lucroLiquido),
            carga_tributaria_pct: cargaTributariaPct,
            comparativo_regime_otimo: comparativoRegimeOtimo,
          },
        },
        200,
        req
      );
    } catch (err) {
      return jsonComCors({ error: 'Erro interno' }, 500, req);
    }
  })
);
