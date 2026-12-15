import { format } from 'date-fns';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Oferta de rascunho salvo automaticamente (N-127): recuperar ou descartar. */
export function RascunhoBanner({
  em,
  onRecuperar,
  onDescartar,
}: {
  em: number | null;
  onRecuperar: () => void;
  onDescartar: () => void;
}) {
  if (!em) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"
    >
      <span className="flex items-center gap-2">
        <History className="h-4 w-4 text-primary" />
        Rascunho não salvo de {format(new Date(em), "dd/MM 'às' HH:mm")}
      </span>
      <span className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onDescartar}>
          Descartar
        </Button>
        <Button type="button" size="sm" onClick={onRecuperar}>
          Recuperar rascunho
        </Button>
      </span>
    </div>
  );
}
