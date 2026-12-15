import { ArrowDown, ArrowUp, Edit2, PlayCircle, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { descreverOffset, type EtapaRegua, type TemplateRegua } from '@/lib/cobranca/reguaEtapas';

interface ReguaEtapaLinhaProps {
  etapa: EtapaRegua;
  /** Posição (0-based) na lista ordenada. */
  indice: number;
  total: number;
  template: TemplateRegua | undefined;
  podeEditar: boolean;
  ocupado: boolean;
  onAtivar: (ativo: boolean) => void;
  onMover: (direcao: 'cima' | 'baixo') => void;
  onEditar: () => void;
  onExcluir: () => void;
  onSimular: () => void;
}

/** Uma etapa na lista da régua: deslocamento, template/canal e ações. */
export function ReguaEtapaLinha({
  etapa,
  indice,
  total,
  template,
  podeEditar,
  ocupado,
  onAtivar,
  onMover,
  onEditar,
  onExcluir,
  onSimular,
}: ReguaEtapaLinhaProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-semibold">
          {indice + 1}
        </span>
        <div>
          <p className="font-medium">{descreverOffset(etapa.dias_offset)}</p>
          <p className="text-sm text-muted-foreground">
            {template ? (
              <>
                {template.nome} ·{' '}
                <Badge variant="outline" className="align-middle">
                  {template.canal}
                </Badge>
                {!template.ativo && ' · template inativo'}
              </>
            ) : (
              'Template não encontrado'
            )}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={onSimular} disabled={!template}>
          <PlayCircle className="mr-1 h-4 w-4" />
          Simular disparo
        </Button>
        <span className="text-xs text-muted-foreground">Ativa</span>
        <Switch
          aria-label={`Ativar etapa ${indice + 1}`}
          checked={etapa.ativo}
          disabled={!podeEditar || ocupado}
          onCheckedChange={onAtivar}
        />
        {podeEditar && (
          <>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Mover para cima"
              disabled={indice === 0 || ocupado}
              onClick={() => onMover('cima')}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Mover para baixo"
              disabled={indice === total - 1 || ocupado}
              onClick={() => onMover('baixo')}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Editar etapa" onClick={onEditar}>
              <Edit2 className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Excluir etapa" onClick={onExcluir}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
