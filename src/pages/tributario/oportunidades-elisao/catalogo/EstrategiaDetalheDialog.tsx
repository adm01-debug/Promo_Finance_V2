import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/formatters';
import {
  RISCO_LABEL,
  formatarRequisitos,
  rotuloCategoria,
  rotuloRegime,
  type EstrategiaRow,
} from './catalogo-schema';
import { formatarEconomia, riscoBadgeClasse } from './catalogo-visual';

interface EstrategiaDetalheDialogProps {
  estrategia: EstrategiaRow | null;
  onOpenChange: (open: boolean) => void;
}

export function EstrategiaDetalheDialog({
  estrategia,
  onOpenChange,
}: EstrategiaDetalheDialogProps) {
  const requisitos = estrategia ? formatarRequisitos(estrategia.requisitos) : [];
  return (
    <Dialog open={estrategia !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {estrategia && (
          <>
            <DialogHeader>
              <DialogTitle>{estrategia.nome}</DialogTitle>
              <DialogDescription>
                <span className="font-mono">{estrategia.codigo}</span> ·{' '}
                {rotuloCategoria(estrategia.categoria)}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className={riscoBadgeClasse(estrategia.risco)}>
                Risco {RISCO_LABEL[estrategia.risco]}
              </Badge>
              <Badge variant={estrategia.ativo ? 'default' : 'secondary'}>
                {estrategia.ativo ? 'Ativa' : 'Inativa'}
              </Badge>
              <Badge variant="outline">
                Economia estimada: {formatarEconomia(estrategia.economia_estimada_percentual)}
              </Badge>
            </div>

            <section className="space-y-1">
              <h4 className="text-sm font-semibold">Descrição</h4>
              <p className="text-sm text-muted-foreground">
                {estrategia.descricao || 'Sem descrição.'}
              </p>
            </section>
            <section className="space-y-1">
              <h4 className="text-sm font-semibold">Base legal</h4>
              <p className="text-sm text-muted-foreground">
                {estrategia.base_legal || 'Não informada.'}
              </p>
            </section>
            <section className="space-y-1">
              <h4 className="text-sm font-semibold">Regimes aplicáveis</h4>
              <div className="flex flex-wrap gap-2">
                {estrategia.regimes_aplicaveis.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Nenhum.</span>
                ) : (
                  estrategia.regimes_aplicaveis.map((r) => (
                    <Badge key={r} variant="secondary">
                      {rotuloRegime(r)}
                    </Badge>
                  ))
                )}
              </div>
            </section>
            <section className="space-y-1">
              <h4 className="text-sm font-semibold">Requisitos</h4>
              {requisitos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum requisito cadastrado.</p>
              ) : (
                <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4 gap-y-1 text-sm">
                  {requisitos.map((l) => (
                    <div key={l.rotulo} className="contents">
                      <dt className="text-muted-foreground">{l.rotulo}</dt>
                      <dd>{l.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
            <p className="text-xs text-muted-foreground">
              Criada em {formatDateTime(estrategia.created_at)} · atualizada em{' '}
              {formatDateTime(estrategia.updated_at)}
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
