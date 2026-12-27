import { useState } from 'react';
import { Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCancelarLiberacao, useLiberadosPelaDupla } from '@/hooks/useAusenciaAlcada';
import { formatCurrency, formatDateTime } from '@/lib/formatters';

/** O que dois substitutos liberaram e ainda não saiu. Só a Diretora e os sócios recebem linhas. */
export function LiberadosPelaDuplaCard() {
  const { data = [], isError, refetch } = useLiberadosPelaDupla();
  const cancelar = useCancelarLiberacao();
  const [aberto, setAberto] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  if (!isError && data.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" /> Liberados por dois substitutos
        </CardTitle>
        <CardDescription>Ainda não saíram: você pode cancelar.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isError && (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler os pagamentos liberados.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {data.map((c) => (
          <div key={c.conta_pagar_id} className="space-y-2 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">
                  {formatCurrency(c.valor)}, {c.fornecedor_nome || c.descricao}
                </p>
                <p className="text-muted-foreground">
                  Assinaram {c.assinaram}.
                  {c.libera_em && ` Sai depois de ${formatDateTime(c.libera_em)}.`}
                </p>
              </div>
              {aberto !== c.conta_pagar_id && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAberto(c.conta_pagar_id);
                    setMotivo('');
                  }}
                >
                  Cancelar liberação
                </Button>
              )}
            </div>
            {aberto === c.conta_pagar_id && (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  cancelar.mutate(
                    { contaId: c.conta_pagar_id, motivo },
                    { onSuccess: () => setAberto(null) }
                  );
                }}
              >
                <Input
                  aria-label="Motivo do cancelamento"
                  placeholder="Motivo"
                  required
                  minLength={5}
                  className="min-w-48 flex-1"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
                <Button type="submit" size="sm" variant="destructive" disabled={cancelar.isPending}>
                  Confirmar
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAberto(null)}>
                  Voltar
                </Button>
              </form>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
