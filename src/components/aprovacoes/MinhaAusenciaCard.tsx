import { useState } from 'react';
import { CalendarOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useEncerrarAusencia,
  useMarcarAusencia,
  useMinhaAusencia,
} from '@/hooks/useAusenciaAlcada';
import { formatDate, todayISOLocal } from '@/lib/formatters';

/** Só aparece para quem tem papel na alçada. */
export function MinhaAusenciaCard() {
  const { data, isError, refetch } = useMinhaAusencia();
  const marcar = useMarcarAusencia();
  const encerrar = useEncerrarAusencia();
  const hoje = todayISOLocal();
  const [inicio, setInicio] = useState(hoje);
  const [fim, setFim] = useState('');
  const [motivo, setMotivo] = useState('');

  if (!isError && !data?.papeis.length) return null;
  const aprovaSozinho = data?.papeis.includes('diretora_financeira');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarOff className="h-5 w-5" /> Vou estar fora
        </CardTitle>
        <CardDescription>
          {aprovaSozinho
            ? 'Nesses dias, dois substitutos também podem liberar juntos o que é da sua alçada.'
            : 'Nesses dias você não é chamado para assinar.'}{' '}
          As férias do Departamento Pessoal já contam: marque aqui só o resto.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError ? (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler as suas ausências.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <form
            className="grid gap-3 sm:grid-cols-[auto_auto_1fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              marcar.mutate(
                { inicio, fim, motivo },
                {
                  onSuccess: () => {
                    setFim('');
                    setMotivo('');
                  },
                }
              );
            }}
          >
            <div>
              <Label htmlFor="ausencia-inicio">De</Label>
              <Input
                id="ausencia-inicio"
                type="date"
                required
                min={hoje}
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ausencia-fim">Até</Label>
              <Input
                id="ausencia-fim"
                type="date"
                required
                min={inicio || hoje}
                value={fim}
                onChange={(e) => setFim(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ausencia-motivo">Motivo (opcional)</Label>
              <Input
                id="ausencia-motivo"
                maxLength={120}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={marcar.isPending}>
              {marcar.isPending ? 'Marcando...' : 'Marcar'}
            </Button>
          </form>
        )}
        {data?.ausencias.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
          >
            <span>
              De {formatDate(a.inicio)} a {formatDate(a.fim)}
              {a.motivo && `, ${a.motivo}`}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={encerrar.isPending}
              onClick={() => encerrar.mutate(a.id)}
            >
              {a.inicio <= hoje ? 'Já voltei' : 'Cancelar'}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
