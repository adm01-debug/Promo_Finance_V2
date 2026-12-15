import { CheckCheck, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useAplicarRegraCreditoElisao,
  useRegrasCreditosElisao,
} from '@/hooks/useRegrasCreditosElisao';
import { aplicarRegraAoCredito, selecionarRegra } from '@/lib/tributario/elisao/regras-creditos';

export interface CreditoComRegra {
  id: string;
  empresa_id: string;
  ncm: string | null;
  cst_csosn: string | null;
  valor_base: number;
  status_aprovacao: string;
  regra_id: string | null;
  regra?: { codigo?: string | null; nome?: string | null; descricao?: string | null } | null;
}

const EDITAVEL = ['pendente', 'em_revisao'];

/**
 * Mostra a regra do catálogo registrada na auditoria do crédito e, enquanto o crédito
 * não foi decidido, oferece aplicar a regra ativa mais específica para o NCM/CST dele.
 */
export function RegraAplicadaCredito({ credito }: { credito: CreditoComRegra }) {
  const { ativas } = useRegrasCreditosElisao();
  const aplicar = useAplicarRegraCreditoElisao();

  const editavel = EDITAVEL.includes(credito.status_aprovacao);
  const sugerida = editavel ? selecionarRegra(ativas, credito) : null;
  const sugestaoNova = sugerida && sugerida.regra.id !== credito.regra_id ? sugerida : null;

  const aplicarSugerida = () => {
    const aplicacao = aplicarRegraAoCredito(credito, ativas);
    if (aplicacao) aplicar.mutate({ id: credito.id, empresaId: credito.empresa_id, aplicacao });
  };

  return (
    <div className="space-y-1">
      {credito.regra ? (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <CheckCheck className="h-3 w-3 text-success" />
          <span>
            Regra: {credito.regra.codigo ? `${credito.regra.codigo} — ` : ''}
            {credito.regra.nome ?? credito.regra.descricao}
          </span>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">Nenhuma regra registrada neste crédito.</div>
      )}
      {sugestaoNova && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            Regra do catálogo que casa com NCM/CST: {sugestaoNova.regra.codigo} —{' '}
            {sugestaoNova.regra.nome}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1"
            disabled={aplicar.isPending}
            onClick={aplicarSugerida}
          >
            <Wand2 className="h-3 w-3" />
            Aplicar regra
          </Button>
        </div>
      )}
    </div>
  );
}
