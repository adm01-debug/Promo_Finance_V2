// Edge: gerar-dre-tributaria — versao deterministica ancorada no faturamento real
// Substitui a versao com Lovable AI Gateway.
// Monta a DRE a partir de `faturamento_mensal` (receita + tributo apurado) e usa
// `vw_dre_mensal` so para o rateio federal/municipal, quando ela concorda com o
// faturamento do periodo. Calculo puro em ../_shared/dre-tributaria.ts
// (testado em ../_shared/dre-tributaria_test.ts).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { respostaPreflight, jsonComCors } from '../_shared/cors.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { z } from '../_shared/zod.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import {
  calcularDreTributaria,
  type DRETributariaCalculada,
  type EsferaDreMensal,
} from '../_shared/dre-tributaria.ts';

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
      let valorImpostos = 0;
      let esfera: EsferaDreMensal | null = null;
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

        const { data: fat, error: erroFat } = await supa
          .from('faturamento_mensal')
          // `total_tributos` não existe em faturamento_mensal (e nada aqui usava
          // o valor): pedir a coluna derrubava o select inteiro e a DRE saía
          // com receita bruta zero. `valor_impostos` é o tributo apurado real
          // da competência.
          .select('receita_bruta, valor_impostos')
          .eq('empresa_id', empresaId)
          .eq('ano', ano)
          .eq('mes', mes)
          .maybeSingle();

        // Erro na consulta não pode virar "sem faturamento": a tela diria que a
        // empresa não lançou nada quando na verdade a leitura falhou.
        if (erroFat) {
          console.error('gerar-dre-tributaria: falha ao ler faturamento_mensal', erroFat);
          return jsonComCors(
            {
              error: 'Erro ao consultar o faturamento do período',
              detalhe:
                'Nao foi possivel ler o faturamento mensal desta competencia. Tente novamente; se persistir, acione o suporte.',
            },
            500,
            req
          );
        }

        if (fat) {
          receitaBruta = Number(fat.receita_bruta || 0);
          valorImpostos = Number(fat.valor_impostos || 0);
        }

        // Rateio por esfera (federal/municipal) só existe na view mensal; ela é
        // aceita apenas se concordar com o faturamento do período (ver
        // `esferaConfiavel`). View indisponível/divergente não derruba a DRE.
        const { data: dreMensal } = await supa
          .from('vw_dre_mensal')
          .select('receita_bruta, impostos_federais, impostos_municipais, total_tributos')
          .eq('empresa_id', empresaId)
          .eq('ano', ano)
          .eq('mes', mes)
          .maybeSingle();

        if (dreMensal) {
          esfera = {
            receita_bruta: dreMensal.receita_bruta == null ? null : Number(dreMensal.receita_bruta),
            impostos_federais:
              dreMensal.impostos_federais == null ? null : Number(dreMensal.impostos_federais),
            impostos_municipais:
              dreMensal.impostos_municipais == null ? null : Number(dreMensal.impostos_municipais),
            total_tributos:
              dreMensal.total_tributos == null ? null : Number(dreMensal.total_tributos),
          };
        }

        const { data: emp } = await supa
          .from('empresas')
          .select('regime_tributario')
          .eq('id', empresaId)
          .maybeSingle();
        if (typeof emp?.regime_tributario === 'string') regime = emp.regime_tributario;
      }

      // Sem faturamento no periodo nao se monta DRE: a receita era substituida
      // por 285000 fixos e TODA a DRE saia dai. O painel ja trata a ausencia
      // (DRETributariaPanel.tsx -> "Sem dados para o periodo."), entao devolver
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

      const dre: DRETributariaCalculada & { periodo: string; regime_tributario: string } = {
        periodo,
        regime_tributario: regime,
        ...calcularDreTributaria({ receitaBruta, valorImpostos, esfera }),
      };

      return jsonComCors({ dre }, 200, req);
    } catch (_err) {
      return jsonComCors({ error: 'Erro interno' }, 500, req);
    }
  })
);
