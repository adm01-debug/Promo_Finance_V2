import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { descreverSituacao } from './situacao-cadastral.utils';

interface SituacaoCadastralBadgeProps {
  situacao: string | null | undefined;
  /** Data da consulta que originou a situação. */
  consultadoEm?: string | null;
  /** Provedor que respondeu a consulta (cnpja, cache…). */
  origem?: string | null;
  className?: string;
}

export function SituacaoCadastralBadge({
  situacao,
  consultadoEm,
  origem,
  className,
}: SituacaoCadastralBadgeProps) {
  const estilo = descreverSituacao(situacao);
  const detalhe = [
    consultadoEm ? `Consultado em ${new Date(consultadoEm).toLocaleString('pt-BR')}` : null,
    origem ? `Origem: ${origem}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const badge = (
    <Badge variant="outline" className={`${estilo.className} ${className ?? ''}`.trim()}>
      {estilo.rotulo}
    </Badge>
  );

  if (!detalhe) return badge;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span title={detalhe}>{badge}</span>
      </TooltipTrigger>
      <TooltipContent>{detalhe}</TooltipContent>
    </Tooltip>
  );
}
