import { AlertTriangle } from 'lucide-react';
import type { AnaliseCredito } from '@/hooks/useAnalisesCredito';
import { formatData } from './analiseCredito.utils';

/** Margem abaixo de 2x: informa e mostra o motivo comercial; quem decide é o Financeiro. */
export function AvisoMargem({ analise }: { analise: AnaliseCredito }) {
  if (!analise.margem_abaixo_de_2x) return null;
  const comercial = analise.aprovacao_comercial;
  return (
    <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-xs">
      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
      <span>
        Venda abaixo de 2x o custo
        {analise.margem_multiplo_custo != null
          ? ` (${analise.margem_multiplo_custo.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}x)`
          : ''}
        .{' '}
        {comercial
          ? `Aprovada pelo Coordenador Comercial${comercial.aprovado_por ? ` (${comercial.aprovado_por})` : ''}${comercial.aprovado_em ? ` em ${formatData(comercial.aprovado_em)}` : ''}: ${comercial.motivo}`
          : 'Sem aprovação do Coordenador Comercial registrada.'}{' '}
        O Financeiro ainda pode recusar.
      </span>
    </div>
  );
}
