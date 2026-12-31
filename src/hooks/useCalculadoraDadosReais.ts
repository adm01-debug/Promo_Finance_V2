import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { valorRecebidoEfetivo } from '@/lib/financeiro/valor-recebido-efetivo';
import { toISOLocal } from '@/lib/formatters';
import { paginarTudo } from '@/lib/paginar-postgrest';

export interface DadosReaisAgregados {
  receitaBrutaAnual: number;
  folhaAnual: number;
  creditoPisCofinsInsumos: number;
  creditoIcmsCompras: number;
  irrfSofrido: number;
  csrfSofrido: number;
  rbt12: number;
  folha12m: number;
  amostragem: {
    contasReceber: number;
    folhaLinhas: number;
    nfeRecebidas: number;
  };
}

export function useCalculadoraDadosReais(empresaId: string | undefined, enabled = false) {
  return useQuery({
    queryKey: ['calculadora-dados-reais', empresaId],
    enabled: enabled && !!empresaId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<DadosReaisAgregados> => {
      const doze = new Date();
      doze.setMonth(doze.getMonth() - 12);
      const dozeIso = toISOLocal(doze);

      // Paginado: o PostgREST corta a resposta sem avisar e a soma sairia parcial.
      const [receber, folha, nfe, cancelamentos] = await Promise.all([
        paginarTudo(
          supabase
            .from('contas_receber')
            .select('valor, valor_recebido, data_emissao, status, metadata', { count: 'exact' })
            .eq('empresa_id', empresaId!)
            .gte('data_emissao', dozeIso)
            .order('id')
        ),
        paginarTudo(
          supabase
            .from('folha_pagamento')
            .select('total_folha, valor_total, salarios, encargos, mes_referencia', {
              count: 'exact',
            })
            .eq('empresa_id', empresaId!)
            .gte('mes_referencia', dozeIso)
            .order('id')
        ),
        // Só compra real: homologação é teste; nota cancelada/denegada ou que o
        // destinatário recusou não gera crédito.
        paginarTudo(
          supabase
            .from('nfe_recebidas')
            .select('chave_acesso, valor_total', { count: 'exact' })
            .eq('empresa_id', empresaId!)
            .eq('ambiente', 'producao')
            .or('situacao_nfe.is.null,situacao_nfe.eq.autorizada')
            .not('manifestacao_status', 'in', '(desconhecida,nao_realizada)')
            .gte('data_emissao', dozeIso)
            .order('id')
        ),
        // O puxador SEFAZ registra o cancelamento só como evento (110111/110112).
        paginarTudo(
          supabase
            .from('nfe_eventos')
            .select('chave_acesso', { count: 'exact' })
            .in('tipo_evento', ['110111', '110112'])
            .order('id')
        ),
      ]);
      const canceladas = new Set(cancelamentos.map((e) => e.chave_acesso));
      const comprasValidas = nfe.filter((n) => !canceladas.has(n.chave_acesso));

      // Receita efetivamente recebida: só títulos liquidados usam o helper
      // (nele 0 sem marcador de acordo = legado "não gravado" → nominal).
      // Títulos em aberto/vencidos/contribuem só pelo que já foi recebido —
      // o helper transformaria o DEFAULT 0 em nominal e pendência viraria
      // receita no rbt12/faixas.
      const receitaBrutaAnual = receber.reduce(
        (s, r) =>
          s +
          (r.status === 'pago' || r.status === 'recebido'
            ? Number(valorRecebidoEfetivo(r))
            : Number(r.valor_recebido ?? 0)),
        0
      );

      const folhaAnual = folha.reduce(
        (s, f) =>
          s + Number(f.total_folha ?? f.valor_total ?? (f.salarios ?? 0) + (f.encargos ?? 0)),
        0
      );

      // NF-e recebidas = base para créditos PIS/COFINS (insumos) e crédito ICMS
      const baseCompras = comprasValidas.reduce((s, n) => s + Number(n.valor_total ?? 0), 0);
      const creditoPisCofinsInsumos = baseCompras;
      // Estimativa conservadora de crédito ICMS 18% sobre compras
      const creditoIcmsCompras = baseCompras * 0.18;

      return {
        receitaBrutaAnual,
        folhaAnual,
        creditoPisCofinsInsumos,
        creditoIcmsCompras,
        irrfSofrido: 0,
        csrfSofrido: 0,
        rbt12: receitaBrutaAnual,
        folha12m: folhaAnual,
        amostragem: {
          contasReceber: receber.length,
          folhaLinhas: folha.length,
          nfeRecebidas: comprasValidas.length,
        },
      };
    },
  });
}
