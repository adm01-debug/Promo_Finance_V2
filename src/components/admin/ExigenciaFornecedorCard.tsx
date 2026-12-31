import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import {
  useDefinirExigenciaFornecedor,
  useExigenciaFornecedor,
  type MudancaExigencia,
} from '@/hooks/useExigenciaFornecedor';
import { formatCurrency, formatDateTime } from '@/lib/formatters';

const autoria = (m: MudancaExigencia) =>
  `${m.quem ?? 'Regra inicial do sistema'}, ${formatDateTime(m.alterado_em)}`;

/** Pagar exige fornecedor cadastrado: bloqueio, categorias dispensadas e quem mudou. */
export function ExigenciaFornecedorCard() {
  const { data, isPending, isError, refetch } = useExigenciaFornecedor();
  const definir = useDefinirExigenciaFornecedor();
  const [confirmandoBloqueio, setConfirmandoBloqueio] = useState(false);
  const nomeCategoria = (id: string | null) =>
    data?.categorias.find((c) => c.id === id)?.nome ?? 'Categoria';

  return (
    <Card className="bg-card/5 border-border backdrop-blur-xl">
      <CardHeader>
        <CardTitle className="text-foreground">Fornecedor cadastrado para pagar</CardTitle>
        <CardDescription>
          Conta sem fornecedor cadastrado gera aviso no pagamento. Quem recebe tributo, salário ou
          tarifa já é conhecido: essas categorias ficam fora do aviso, mas seguem na soma do dia e
          na aprovação. Só a tarifa bancária, até R$ 5.000, é paga sem aprovação.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isPending && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {isError && (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler a regra.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {data && (
          <>
            <p className="text-sm">
              {data.avisos.quantidade === 0
                ? 'Nenhum pagamento sem cadastro nos últimos 30 dias.'
                : `Últimos 30 dias: ${data.avisos.quantidade} pagamento(s) sem cadastro, ${formatCurrency(data.avisos.valor)}.`}
            </p>
            {data.tarifas.quantidade > 0 && (
              <p className="text-sm">
                Tarifas bancárias pagas sem aprovação: {data.tarifas.quantidade},{' '}
                {formatCurrency(data.tarifas.valor)}.
              </p>
            )}

            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div>
                <p className="font-medium">Bloquear pagamento sem cadastro</p>
                <p className="text-sm text-muted-foreground">
                  {data.bloqueio ? 'Ligado: sem cadastro não paga.' : 'Desligado: só avisa.'}
                </p>
              </div>
              <Switch
                aria-label="Bloquear pagamento sem cadastro"
                checked={data.bloqueio}
                disabled={definir.isPending}
                onCheckedChange={(ligado) =>
                  ligado ? setConfirmandoBloqueio(true) : definir.mutate({ ligado: false })
                }
              />
            </div>

            <div>
              <p className="mb-2 font-medium">Categorias dispensadas</p>
              <ul className="divide-y rounded-lg border">
                {data.categorias.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-4 p-3">
                    <div className="min-w-0">
                      <p className="truncate">
                        {c.nome} <span className="text-muted-foreground">· {c.empresa}</span>
                      </p>
                      {c.ultimaMudanca && (
                        <p className="text-xs text-muted-foreground">{autoria(c.ultimaMudanca)}</p>
                      )}
                    </div>
                    <Switch
                      aria-label={`Dispensar ${c.nome} (${c.empresa})`}
                      checked={c.isenta}
                      disabled={definir.isPending}
                      onCheckedChange={(ligado) => definir.mutate({ categoriaId: c.id, ligado })}
                    />
                  </li>
                ))}
              </ul>
            </div>

            {data.historico.length > 0 && (
              <details>
                <summary className="cursor-pointer text-sm text-muted-foreground">
                  Quem mudou e quando
                </summary>
                <ul className="mt-2 space-y-1 text-sm">
                  {data.historico.map((m) => (
                    <li key={m.id}>
                      {m.tipo === 'bloqueio' ? 'Bloqueio' : nomeCategoria(m.categoria_id)}:{' '}
                      {m.tipo === 'bloqueio'
                        ? m.ligado
                          ? 'ligado'
                          : 'desligado'
                        : m.ligado
                          ? 'dispensada'
                          : 'volta a exigir cadastro'}{' '}
                      <span className="text-muted-foreground">({autoria(m)})</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </CardContent>

      <AlertDialog open={confirmandoBloqueio} onOpenChange={setConfirmandoBloqueio}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear pagamento sem cadastro?</AlertDialogTitle>
            <AlertDialogDescription>
              Conta sem fornecedor cadastrado deixa de ser paga, menos nas categorias dispensadas.
              Dá para desligar aqui a qualquer momento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => definir.mutate({ ligado: true })}>
              Ligar bloqueio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
