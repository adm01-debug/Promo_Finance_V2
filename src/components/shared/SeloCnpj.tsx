import { BotaoBuscarCnpj } from '@/components/shared/BotaoBuscarCnpj';
import { SituacaoCadastralBadge } from '@/components/shared/SituacaoCadastralBadge';
import { descreverSituacao } from '@/components/shared/situacao-cadastral.utils';
import type { CnpjaLookupResult } from '@/hooks/useCnpjaLookup';
import { useSituacaoCadastral } from '@/hooks/useSituacaoCadastral';

interface SeloCnpjProps {
  cnpj: string;
  consulta: CnpjaLookupResult | null;
  onResultado: (resultado: CnpjaLookupResult) => void;
}

/**
 * Selo de situação cadastral + busca de CNPJ do cadastro.
 * A situação aparece já na abertura do formulário (lida do cache) e passa a
 * refletir a consulta manual assim que ela responde.
 */
export function SeloCnpj({ cnpj, consulta, onResultado }: SeloCnpjProps) {
  const conhecida = useSituacaoCadastral(cnpj);
  const situacao = consulta?.data.situacaoCadastral ?? conhecida.data?.situacao ?? null;
  const consultadoEm = consulta?.cachedAt ?? conhecida.data?.consultadoEm ?? null;
  const origem = consulta ? (consulta.cached ? 'cache' : null) : 'cache';
  const estilo = descreverSituacao(situacao);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} />
        {situacao && (
          <SituacaoCadastralBadge situacao={situacao} consultadoEm={consultadoEm} origem={origem} />
        )}
        {consulta && <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} forcarReconsulta />}
      </div>
      {estilo.grupo === 'encerrada' && (
        <p className="text-sm text-destructive">
          Situação “{estilo.rotulo}” na Receita: não faturar nem emitir nota para este documento sem
          confirmar antes a regularização.
        </p>
      )}
    </div>
  );
}
