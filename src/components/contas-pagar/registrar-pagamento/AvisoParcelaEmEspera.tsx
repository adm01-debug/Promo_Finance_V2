import { Clock } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/** Parcela de compra que espera a mercadoria: diz o que falta, antes de a pessoa tentar pagar. */
export function AvisoParcelaEmEspera({ motivo }: { motivo: string | null | undefined }) {
  if (!motivo) return null;
  return (
    <Alert variant="warning">
      <Clock className="h-4 w-4" />
      <AlertTitle>Esta parcela ainda não pode ser paga</AlertTitle>
      <AlertDescription>{motivo}</AlertDescription>
    </Alert>
  );
}
