// HOOK: AUDITORIA DE COMPLIANCE
// Verificação automática de inconsistências

import { useState, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { idsDoEscopo, type EscopoEmpresas } from '@/lib/escopoEmpresa';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { ALIQUOTAS_TRANSICAO } from '@/types/reforma-tributaria';
import { parseDateOnly } from '@/lib/formatters';
import { lerMarcacoes } from '@/lib/tributario/marcacoes';

export interface AchamentoAuditoria {
  id: string;
  categoria: 'tributario' | 'fiscal' | 'contabil' | 'documental' | 'processual';
  tipo: string;
  titulo: string;
  descricao: string;
  severidade: 'info' | 'aviso' | 'erro' | 'critico';
  status: 'pendente' | 'em_analise' | 'resolvido' | 'ignorado';
  recomendacao: string;
  impactoFinanceiro?: number;
  entidadeId?: string;
  entidadeTipo?: string;
  empresaId?: string | null;
  fundamentoLegal?: string;
  dataIdentificacao: Date;
  dataResolucao?: Date;
}

export interface ResumoAuditoria {
  totalAchamentos: number;
  criticos: number;
  erros: number;
  avisos: number;
  info: number;
  pendentes: number;
  resolvidos: number;
  impactoFinanceiroTotal: number;
  scoreCompliance: number;
}

/**
 * `empresaId`: uma empresa, ou a lista de empresas da visão "Todas"
 * (DashboardReformaTributaria). Sem empresa, nenhuma requisição (E-051).
 */
export function useAuditoriaCompliance(empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  const [isExecutando, setIsExecutando] = useState(false);
  const [achamentos, setAchamentos] = useState<AchamentoAuditoria[]>([]);

  // Buscar dados para auditoria
  const { data: notasFiscais } = useQuery({
    queryKey: ['notas-auditoria', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      let query = supabase.from('notas_fiscais').select('*');
      if (ids.length === 0) throw new Error('Empresa não selecionada');
      query = query.in('empresa_id', ids);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: apuracoes } = useQuery({
    queryKey: ['apuracoes-auditoria', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      let query = supabase.from('apuracoes_tributarias').select('*');
      if (ids.length === 0) throw new Error('Empresa não selecionada');
      query = query.in('empresa_id', ids);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: creditos } = useQuery({
    queryKey: ['creditos-auditoria', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      let query = supabase.from('creditos_tributarios').select('*');
      if (ids.length === 0) throw new Error('Empresa não selecionada');
      query = query.in('empresa_id', ids);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Executar auditoria completa
  const executarAuditoria = async () => {
    setIsExecutando(true);
    const novosAchamentos: AchamentoAuditoria[] = [];
    const ano = new Date().getFullYear();
    const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === ano) || ALIQUOTAS_TRANSICAO[0];

    try {
      // 1. Verificar NF-e sem tributos calculados
      notasFiscais?.forEach((nf) => {
        if ((nf.valor_total ?? 0) > 0 && (!nf.valor_icms || nf.valor_icms === 0)) {
          novosAchamentos.push({
            id: `nf-sem-tributos-${nf.id}`,
            categoria: 'fiscal',
            tipo: 'NF_SEM_TRIBUTOS',
            titulo: 'NF-e sem tributos calculados',
            descricao: `A NF-e ${nf.numero} não possui tributos calculados`,
            severidade: 'erro',
            status: 'pendente',
            recomendacao: 'Recalcular tributos da NF-e',
            impactoFinanceiro: (nf.valor_total || 0) * ((aliquotas.cbs + aliquotas.ibs) / 100),
            entidadeId: nf.id,
            empresaId: nf.empresa_id,
            entidadeTipo: 'nota_fiscal',
            dataIdentificacao: new Date(),
          });
        }
      });

      // 2. Verificar apurações sem transmissão
      apuracoes?.forEach((ap) => {
        const competencia = new Date(ap.competencia + '-01');
        const hoje = new Date();
        const diasDesdeCompetencia = Math.floor(
          (hoje.getTime() - competencia.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (ap.status !== 'transmitido' && diasDesdeCompetencia > 30) {
          novosAchamentos.push({
            id: `apuracao-atrasada-${ap.id}`,
            categoria: 'tributario',
            tipo: 'APURACAO_ATRASADA',
            titulo: 'Apuração não transmitida',
            descricao: `Apuração de ${ap.competencia} não foi transmitida`,
            severidade: 'critico',
            status: 'pendente',
            recomendacao: 'Transmitir apuração imediatamente',
            impactoFinanceiro: (ap.total_geral || 0) * 0.2,
            entidadeId: ap.id,
            empresaId: ap.empresa_id,
            entidadeTipo: 'apuracao',
            fundamentoLegal: 'Art. 44 da Lei 9.430/96',
            dataIdentificacao: new Date(),
          });
        }
      });

      // 3. Verificar créditos próximos a expirar
      creditos?.forEach((cr) => {
        const dataOrigem = parseDateOnly(cr.data_origem);
        const dataExpiracao = new Date(dataOrigem);
        dataExpiracao.setMonth(dataExpiracao.getMonth() + 60);
        const hoje = new Date();
        const diasParaExpirar = Math.floor(
          (dataExpiracao.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (diasParaExpirar < 90 && diasParaExpirar > 0 && cr.status === 'disponivel') {
          novosAchamentos.push({
            id: `credito-expirar-${cr.id}`,
            categoria: 'tributario',
            tipo: 'CREDITO_EXPIRANDO',
            titulo: 'Crédito próximo a expirar',
            descricao: `Crédito ${cr.tipo_tributo} de R$ ${(cr.saldo_disponivel || 0).toFixed(2)} expira em ${diasParaExpirar} dias`,
            severidade: 'aviso',
            status: 'pendente',
            recomendacao: 'Utilizar ou compensar o crédito antes da expiração',
            impactoFinanceiro: cr.saldo_disponivel || 0,
            entidadeId: cr.id,
            empresaId: cr.empresa_id,
            entidadeTipo: 'credito',
            dataIdentificacao: new Date(),
          });
        }
      });

      // 4. Verificar NF-e sem crédito gerado
      notasFiscais?.forEach((nf) => {
        const creditoAssociado = creditos?.find((c) => c.nota_fiscal_id === nf.id);
        if (!creditoAssociado && nf.valor_total && nf.valor_total > 1000) {
          novosAchamentos.push({
            id: `nf-sem-credito-${nf.id}`,
            categoria: 'fiscal',
            tipo: 'CREDITO_NAO_GERADO',
            titulo: 'Verificar apropriação de crédito',
            descricao: `NF-e ${nf.numero} pode ter crédito não apropriado`,
            severidade: 'info',
            status: 'pendente',
            recomendacao: 'Verificar se há créditos de CBS/IBS a apropriar',
            impactoFinanceiro: (nf.valor_total || 0) * ((aliquotas.cbs + aliquotas.ibs) / 100),
            entidadeId: nf.id,
            empresaId: nf.empresa_id,
            entidadeTipo: 'nota_fiscal',
            dataIdentificacao: new Date(),
          });
        }
      });

      try {
        const marcas = await lerMarcacoes(ids);
        for (const achado of novosAchamentos) {
          const marca = marcas.get(achado.id);
          if (marca) {
            achado.status = 'resolvido';
            achado.dataResolucao = marca.marcadoEm;
          }
        }
      } catch (error: unknown) {
        toast.error('Não foi possível ler o que já foi resolvido');
        logger.error('Erro ao ler marcações da auditoria:', error);
      }

      setAchamentos(novosAchamentos);
      toast.success(`Auditoria concluída: ${novosAchamentos.length} achamentos`);
    } catch (error: unknown) {
      toast.error('Erro ao executar auditoria');
      logger.error('Erro ao executar auditoria:', error);
    } finally {
      setIsExecutando(false);
    }
  };

  // Resolver achamento: só muda na tela depois de gravar na trilha da empresa.
  const gravando = useRef(new Set<string>());
  const resolverAchamento = async (id: string) => {
    const empresa = achamentos.find((a) => a.id === id)?.empresaId;
    if (!empresa || gravando.current.has(id)) return;
    gravando.current.add(id);
    const { error } = await supabase.rpc('registrar_auditoria_config', {
      _tipo_acao: 'achado_auditoria_resolvido',
      _empresa_id: empresa,
      _detalhes: {
        entidade_tipo: 'auditoria_compliance_achado',
        novo: { achado_id: id, status: 'resolvido' },
      },
    });
    gravando.current.delete(id);
    if (error) {
      toast.error('Não foi possível gravar a resolução: ' + error.message);
      return;
    }
    setAchamentos((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: 'resolvido' as const, dataResolucao: new Date() } : a
      )
    );
    toast.success('Achamento marcado como resolvido');
  };

  // Ignorar achamento
  const ignorarAchamento = (id: string) => {
    setAchamentos((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'ignorado' as const } : a))
    );
  };

  // Resumo
  const resumo = useMemo((): ResumoAuditoria => {
    const criticos = achamentos.filter((a) => a.severidade === 'critico').length;
    const erros = achamentos.filter((a) => a.severidade === 'erro').length;
    const avisos = achamentos.filter((a) => a.severidade === 'aviso').length;
    const info = achamentos.filter((a) => a.severidade === 'info').length;
    const pendentes = achamentos.filter((a) => a.status === 'pendente').length;
    const resolvidos = achamentos.filter((a) => a.status === 'resolvido').length;
    const impacto = achamentos.reduce((acc, a) => acc + (a.impactoFinanceiro || 0), 0);

    const penalidade = criticos * 25 + erros * 10 + avisos * 5;
    const score = Math.max(0, 100 - penalidade);

    return {
      totalAchamentos: achamentos.length,
      criticos,
      erros,
      avisos,
      info,
      pendentes,
      resolvidos,
      impactoFinanceiroTotal: impacto,
      scoreCompliance: score,
    };
  }, [achamentos]);

  return {
    achamentos,
    resumo,
    isExecutando,
    executarAuditoria,
    resolverAchamento,
    ignorarAchamento,
  };
}

export default useAuditoriaCompliance;
