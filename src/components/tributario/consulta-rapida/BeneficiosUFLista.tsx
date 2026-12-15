import { Badge } from '@/components/ui/badge';
import {
  formatarPercentualBeneficio,
  normalizarBeneficio,
  rotuloTipoBeneficio,
} from '@/lib/tributario/beneficios/beneficio-fiscal';
import { formatDate } from '@/lib/formatters';

interface Props {
  /** Linhas de `beneficios_fiscais` devolvidas por `consulta-tributaria` (já vigentes). */
  itens: readonly unknown[];
}

const ehRegistro = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lista dos benefícios fiscais vigentes da UF consultada (Consulta Rápida). */
export function BeneficiosUFLista({ itens }: Props) {
  const beneficios = itens.filter(ehRegistro).map((linha) => normalizarBeneficio(linha));

  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">
        {beneficios.length} incentivo(s) vigente(s) mapeado(s) para a UF
      </p>
      <ul className="space-y-3">
        {beneficios.map((b) => (
          <li key={b.id} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{b.nome}</span>
              <Badge variant="outline" className="font-normal">
                {rotuloTipoBeneficio(b.tipo)}
              </Badge>
              {b.percentual !== null && (
                <span className="tabular-nums">{formatarPercentualBeneficio(b.percentual)}</span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {b.codigo}
              {b.base_legal ? ` · ${b.base_legal}` : ''}
              {` · vigente desde ${formatDate(b.vigente_de)}`}
              {b.vigente_ate ? ` até ${formatDate(b.vigente_ate)}` : ''}
            </div>
            {b.descricao && <p className="mt-0.5 text-xs">{b.descricao}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
