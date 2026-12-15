// Edge: gerar-heatmap-tributario — mapa de calor da carga tributária real.
// Fonte: `apuracoes_tributarias` (tributo gerado por competência). Nenhuma
// alíquota é aplicada aqui: os valores vêm do que foi apurado, mês a mês.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { respostaPreflight, jsonComCors } from '../_shared/cors.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { z } from '../_shared/zod.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';

interface CelulaHeatmap {
  mes: number;
  tributo: string;
  valor: number;
  intensidade: number;
  variacao_mom: number | null;
}

/**
 * Espécies que existem em `apuracoes_tributarias`. IRPJ/CSLL sai de outra
 * tabela (`apuracoes_irpj_csll`) porque tem apuração própria por trimestre.
 *
 * PIS/COFINS usam as colunas `*_residual`: na transição da reforma a apuração
 * guarda o resíduo dessas duas, não um débito próprio.
 */
const TRIBUTOS = [
  'cbs',
  'ibs',
  'imposto_seletivo',
  'pis',
  'cofins',
  'icms',
  'iss',
  'irpj_csll',
] as const;
type Tributo = (typeof TRIBUTOS)[number];
const COLUNA_POR_TRIBUTO: Record<string, string> = {
  cbs: 'cbs_debitos',
  ibs: 'ibs_debitos',
  imposto_seletivo: 'is_debitos',
  pis: 'pis_residual',
  cofins: 'cofins_residual',
  icms: 'icms_debitos',
  iss: 'iss_debitos',
};
// Precisa listar toda coluna de COLUNA_POR_TRIBUTO: o select é literal porque o
// cliente sem generics devolve GenericStringError quando a string é composta.
const SELECT_APURACAO =
  'mes, cbs_debitos, ibs_debitos, is_debitos, pis_residual, cofins_residual, icms_debitos, iss_debitos' as const;

function respostaVazia(
  ano: number,
  empresaId: string,
  motivo: 'sem_faturamento_no_ano' | 'sem_apuracao_no_ano',
  detalhe: string
) {
  return {
    success: true as const,
    ano,
    empresa_id: empresaId,
    celulas: [] as CelulaHeatmap[],
    meses_com_lancamento: [] as number[],
    total_por_mes: Array.from({ length: 12 }, () => 0),
    total_ano: 0,
    max_valor: 0,
    insights: { mes_pico: null as number | null, mes_vale: null as number | null },
    motivo,
    detalhe,
  };
}

/**
 * Contrato COMPLETO (com zeros) para ano sem nenhum lancamento de faturamento.
 *
 * Exportado para o teste Deno deste diretorio assertar o contrato de verdade:
 * a primeira versao desta correcao devolvia so `{ celulas: [], motivo }`, e o
 * cabecalho do painel le `data.insights?.mes_pico` dentro de `{data && ...}`
 * (HeatmapTributarioAnual.tsx:83) ANTES da guarda de vazio -- a resposta curta
 * trocava o numero inventado por TypeError na renderizacao. `mes_pico` e
 * `mes_vale` vao nulos de proposito: nao existe pico num ano sem lancamento.
 */
export function respostaSemFaturamento(ano: number, empresaId: string) {
  return respostaVazia(
    ano,
    empresaId,
    'sem_faturamento_no_ano',
    'Nao ha faturamento lancado para o ano informado. Lance o faturamento mensal para o mapa de calor ser calculado.'
  );
}

/**
 * Há faturamento no ano, mas a apuração por tributo não foi calculada: sem ela
 * as células seriam receita × alíquota fixa, ou seja, número inventado.
 */
export function respostaSemApuracao(ano: number, empresaId: string) {
  return respostaVazia(
    ano,
    empresaId,
    'sem_apuracao_no_ano',
    'Ha faturamento no ano, mas nenhuma apuracao tributaria por tributo foi calculada. Rode a apuracao mensal para o mapa de calor ser preenchido.'
  );
}

const ReqBodySchema = z.object({
  empresa_id: z.string().uuid(),
  ano: z
    .number()
    .int()
    .min(2000)
    .max(2100)
    .default(() => new Date().getFullYear()),
});


Deno.serve(
  withEdgeObservability('gerar-heatmap-tributario', async (req) => {
    if (req.method === 'OPTIONS') return respostaPreflight(req);
    if (req.method !== 'POST') return jsonComCors({ error: 'Método não permitido' }, 405, req);

    // [auth-guard] Funcao chamada pelo app com o JWT do usuario logado (Authorization
    // validado via getUser). Fail-closed: sem sessao valida -> 401.
    const guard = await exigirUsuario(req);
    if (!guard.ok) return guard.resposta;

    try {
      const parsed = ReqBodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success)
        return problem(req, 'VALIDATION_ERROR', 'empresa_id ou ano inválido', parsed.error);
      const { empresa_id: empresaId, ano } = parsed.data;

      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

      // Tributo apurado por mês (`mes` -> espécie -> valor). Vazio quando não há
      // apuração ou quando a função roda sem service key.
      const valoresPorMes = new Map<number, Record<string, number>>();
      if (supabaseUrl && serviceKey) {
        const supa = createClient(supabaseUrl, serviceKey);

        // service_role ignora RLS: valida o vínculo do usuário com a empresa
        // antes de ler o faturamento (mesmo padrão de comparar-benchmark-setorial).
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

        // Faturamento real do ano: só serve para explicar a ausência de apuração
        // (mensagem diferente de "não há faturamento").
        const { data: fat, error: erroFat } = await supa
          .from('faturamento_mensal')
          .select('mes')
          .eq('empresa_id', empresaId)
          .eq('ano', ano);
        if (erroFat) {
          console.error('gerar-heatmap-tributario: falha ao ler faturamento_mensal', erroFat);
          return jsonComCors(
            { error: 'Erro ao consultar o faturamento do ano' },
            500,
            req
          );
        }

        // Apuração por tributo — a única fonte real de valor por espécie. Aqui
        // não existe alíquota: o que entrou na apuração é o que aparece.
        const { data: apuracoes, error: erroApuracao } = await supa
          .from('apuracoes_tributarias')
          .select(SELECT_APURACAO)
          .eq('empresa_id', empresaId)
          .eq('ano', ano);
        if (erroApuracao) {
          console.error('gerar-heatmap-tributario: falha ao ler apuracoes_tributarias', erroApuracao);
          return jsonComCors(
            { error: 'Erro ao consultar a apuracao tributaria do ano' },
            500,
            req
          );
        }

        for (const row of apuracoes ?? []) {
          const reg = row as unknown as Record<string, unknown>;
          const mes = Number(reg.mes);
          if (!(mes >= 1 && mes <= 12)) continue;
          const porTributo: Record<string, number> = {};
          for (const t of TRIBUTOS)
            porTributo[t] =
              t === 'irpj_csll' ? (porTributo[t] ?? 0) : Number(reg[COLUNA_POR_TRIBUTO[t]] ?? 0);
          valoresPorMes.set(mes, porTributo);
        }

        // IRPJ/CSLL tem apuração própria. Apuração trimestral não tem `mes`: ela
        // é lançada no mês de fechamento do período (`periodo_fim`), que é quando
        // o tributo é devido -- mapeamento determinístico, sem rateio inventado.
        const { data: irpj, error: erroIrpj } = await supa
          .from('apuracoes_irpj_csll')
          .select('mes, periodo_fim, total_tributos')
          .eq('empresa_id', empresaId)
          .eq('ano', ano);
        if (erroIrpj) {
          console.error('gerar-heatmap-tributario: falha ao ler apuracoes_irpj_csll', erroIrpj);
          return jsonComCors(
            { error: 'Erro ao consultar a apuracao de IRPJ/CSLL do ano' },
            500,
            req
          );
        }

        for (const row of irpj ?? []) {
          const reg = row as unknown as Record<string, unknown>;
          const mesProprio = Number(reg.mes);
          const mes =
            mesProprio >= 1 && mesProprio <= 12
              ? mesProprio
              : Number(String(reg.periodo_fim ?? '').slice(5, 7));
          if (!(mes >= 1 && mes <= 12)) continue;
          const atual = valoresPorMes.get(mes) ?? {};
          atual.irpj_csll = Number(reg.total_tributos ?? 0);
          valoresPorMes.set(mes, atual);
        }

        if (valoresPorMes.size === 0) {
          const temFaturamento = (fat ?? []).length > 0;
          return jsonComCors(
            temFaturamento
              ? respostaSemApuracao(ano, empresaId)
              : respostaSemFaturamento(ano, empresaId),
            200,
            req
          );
        }
      }

      // Mês sem apuração não é tributo zero: ele é desconhecido. Preencher com
      // zero fazia a ausência virar vale do ano e variação de -100% no mês
      // seguinte. O painel lê `meses_com_lancamento` para desenhar a célula
      // tracejada de "sem dado".
      const mesesComLancamento = [...valoresPorMes.keys()].sort((a, b) => a - b);

      // Sem service key não houve leitura: devolve o contrato vazio em vez de
      // estourar no reduce de pico/vale.
      if (mesesComLancamento.length === 0) {
        return jsonComCors(respostaSemFaturamento(ano, empresaId), 200, req);
      }

      // Gerar células
      const celulas: CelulaHeatmap[] = [];
      let maxValor = 0;

      for (const mes of mesesComLancamento) {
        const porTributo = valoresPorMes.get(mes)!;
        for (const t of TRIBUTOS) {
          const valor = porTributo[t] ?? 0;
          if (valor > maxValor) maxValor = valor;
          celulas.push({
            mes,
            tributo: t,
            valor: Math.round(valor),
            intensidade: 0, // preenchido depois
            variacao_mom: null,
          });
        }
      }

      // Calcula intensidade (0-1 normalizado pelo máximo do mês+tributo) e variação MoM
      for (const c of celulas) {
        c.intensidade = maxValor > 0 ? Math.round((c.valor / maxValor) * 100) / 100 : 0;
        // variação MoM: pegar célula do mês anterior do mesmo tributo
        if (c.mes > 1) {
          const anterior = celulas.find((x) => x.mes === c.mes - 1 && x.tributo === c.tributo);
          if (anterior && anterior.valor > 0) {
            c.variacao_mom = Math.round(((c.valor - anterior.valor) / anterior.valor) * 1000) / 10;
          }
        }
      }

      const totalPorMes = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        return celulas.filter((c) => c.mes === m).reduce((acc, c) => acc + c.valor, 0);
      });

      const totalAno = totalPorMes.reduce((a, b) => a + b, 0);

      // Pico e vale so entre meses COM lancamento. Antes o indexOf percorria os 12
      // e um mes sem dado, valendo zero, era eleito vale do ano.
      const comDado = mesesComLancamento.map((m) => ({ mes: m, total: totalPorMes[m - 1] }));
      const mesPico = comDado.reduce((a, b) => (b.total > a.total ? b : a)).mes;
      // Com um unico mes lancado, pico e vale seriam o mesmo mes: vale fica nulo.
      const mesVale =
        comDado.length > 1 ? comDado.reduce((a, b) => (b.total < a.total ? b : a)).mes : null;

      return jsonComCors(
        {
          success: true,
          ano,
          empresa_id: empresaId,
          celulas,
          meses_com_lancamento: mesesComLancamento,
          total_por_mes: totalPorMes.map((v) => Math.round(v)),
          total_ano: Math.round(totalAno),
          max_valor: Math.round(maxValor),
          insights: { mes_pico: mesPico, mes_vale: mesVale },
        },
        200,
        req
      );
    } catch (err) {
      return jsonComCors({ error: err instanceof Error ? err.message : 'Erro interno' }, 500, req);
    }
  })
);
