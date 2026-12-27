import { useState } from 'react';
import { CalendarOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useAusenciasDaAlcada,
  useEncerrarAusencia,
  useMarcarAusencia,
} from '@/hooks/useAusenciaAlcada';
import { formatDate, todayISOLocal } from '@/lib/formatters';

const EU = 'eu';

/** Só aparece para quem tem papel na alçada. */
export function AusenciasDaAlcadaCard() {
  const { data, isError, refetch } = useAusenciasDaAlcada();
  const marcar = useMarcarAusencia();
  const encerrar = useEncerrarAusencia();
  const hoje = todayISOLocal();
  const [quem, setQuem] = useState(EU);
  const [inicio, setInicio] = useState(hoje);
  const [fim, setFim] = useState('');
  const [motivo, setMotivo] = useState('');

  if (!isError && !data?.naAlcada) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarOff className="h-5 w-5" /> Quem vai estar fora
        </CardTitle>
        <CardDescription>
          Com a Diretora Financeira fora, um sócio aprova, ou dois substitutos assinam juntos. As
          férias do Departamento Pessoal já contam: marque aqui só o resto.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError ? (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler as ausências.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              marcar.mutate(
                { inicio, fim, motivo, userId: quem === EU ? undefined : quem },
                {
                  onSuccess: () => {
                    setQuem(EU);
                    setFim('');
                    setMotivo('');
                  },
                }
              );
            }}
          >
            {data?.registraOutros && (
              <div className="min-w-40">
                <Label id="ausencia-quem">Quem</Label>
                <Select value={quem} onValueChange={setQuem}>
                  <SelectTrigger aria-labelledby="ausencia-quem">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={EU}>Eu</SelectItem>
                    {data.outros.map((p) => (
                      <SelectItem key={p.user_id} value={p.user_id}>
                        {p.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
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
            <div className="min-w-48 flex-1">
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
              {a.minha ? 'Você' : a.nome}: de {formatDate(a.inicio)} a {formatDate(a.fim)}
              {a.motivo && `, ${a.motivo}`}
              {a.registrou && `. Marcado por ${a.registrou}`}
            </span>
            {(a.minha || data.titular) && (
              <Button
                size="sm"
                variant="outline"
                disabled={encerrar.isPending}
                onClick={() => encerrar.mutate(a.id)}
              >
                {a.minha && a.registrou
                  ? 'Estou em serviço'
                  : a.inicio <= hoje
                    ? 'Já voltou'
                    : 'Cancelar'}
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
