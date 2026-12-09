import { useState } from 'react';
import { CheckCircle2, ShieldCheck, ShieldX } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import {
  OBSERVACAO_MAX,
  podeResolverBloqueio,
  rotuloStatusBloqueio,
  validarResolucaoBloqueio,
  type AcaoBloqueio,
} from '@/lib/duplicidade/bloqueios';
import { formatDate } from '@/lib/formatters';
import type { BloqueioRow } from './types';
import { useResolverBloqueio } from './useResolverBloqueio';

interface Props {
  bloqueio: BloqueioRow;
  onResolvido: () => void;
}

/**
 * Revisão do bloqueio: "Liberar" diz que o lançamento é legítimo (o próximo envio idêntico
 * passa uma vez); "Confirmar duplicidade" mantém o bloqueio e fecha a revisão.
 */
export function ResolverBloqueioPanel({ bloqueio, onResolvido }: Props) {
  const { isFinanceiro } = useAuth();
  const resolver = useResolverBloqueio();
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const aguardando = podeResolverBloqueio(bloqueio.status);

  const executar = (acao: AcaoBloqueio) => {
    const validacao = validarResolucaoBloqueio(acao, observacao);
    if (!validacao.ok) return setErro(validacao.erro);
    setErro(null);
    resolver.mutate(
      { id: bloqueio.id, acao, observacao: validacao.observacao },
      { onSuccess: onResolvido }
    );
  };

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-card/[0.03] p-5">
      <div className="flex items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-primary">
          <CheckCircle2 className="h-4 w-4" /> Revisão do bloqueio
        </h4>
        <Badge variant="outline" className="text-[10px] uppercase">
          {rotuloStatusBloqueio(bloqueio.status)}
        </Badge>
      </div>

      {!aguardando ? (
        <div className="space-y-1 text-xs text-muted-foreground">
          {bloqueio.resolvido_em && <p>Revisado em {formatDate(bloqueio.resolvido_em)}.</p>}
          {bloqueio.observacao_resolucao && <p>Observação: {bloqueio.observacao_resolucao}</p>}
        </div>
      ) : !isFinanceiro ? (
        <p className="text-xs text-muted-foreground">
          Somente administrador ou financeiro pode liberar ou confirmar um bloqueio.
        </p>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="bloqueio-observacao">Observação</Label>
            <Textarea
              id="bloqueio-observacao"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              rows={2}
              maxLength={OBSERVACAO_MAX}
              placeholder="Obrigatória para liberar. Ex.: NF reemitida, parcelas distintas."
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {bloqueio.match_type === 'regra_duplicidade'
              ? 'Liberar: o próximo lançamento idêntico a este passa uma única vez.'
              : 'Liberar registra a revisão. Este tipo de bloqueio (duplicidade exata) não é contornado: para relançar, ajuste documento ou vencimento.'}
          </p>
          {erro && (
            <p role="alert" className="text-xs text-destructive">
              {erro}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              className="gap-2"
              disabled={resolver.isPending}
              onClick={() => executar('confirmar')}
            >
              <ShieldX className="h-4 w-4" /> Confirmar duplicidade
            </Button>
            <Button
              className="gap-2"
              disabled={resolver.isPending}
              onClick={() => executar('liberar')}
            >
              <ShieldCheck className="h-4 w-4" /> Liberar lançamento
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
