// O vigia grava em `alertas` e, até aqui, ninguém via: as policies antigas só
// liberavam o dono da linha. Esta é a tela do que ele detectou.
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { useVigiaSaude } from '@/hooks/useVigiaSaude';

const JANELAS = [7, 30, 90] as const;

// Erro de PostgREST chega como objeto simples, não `Error`: sem isto o motivo
// real ("permission denied for table alertas") sumiria atrás de um genérico.
function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VigiaSaudePanel() {
  const [dias, setDias] = useState<number>(30);
  const { alertas, naoLidos, isLoading, error, refetch } = useVigiaSaude(dias);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4" aria-hidden />
            Vigia de saúde
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Verificação automática a cada 30 minutos: cron com 2 falhas seguidas e webhooks com mais
            de 20% de erro nas últimas 2 horas.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {JANELAS.map((janela) => (
            <Button
              key={janela}
              size="sm"
              variant={dias === janela ? 'default' : 'outline'}
              onClick={() => setDias(janela)}
            >
              {janela}d
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void refetch()}
            aria-label="Atualizar alertas do vigia"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <Skeleton className="h-24 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler os alertas do vigia: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && alertas.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
            Nenhuma falha de cron ou de webhook detectada nos últimos {dias} dias.
          </p>
        )}

        {!isLoading && !error && alertas.length > 0 && (
          <>
            <p className="text-sm">
              <span className="font-semibold">{alertas.length}</span> alerta(s) em {dias} dias
              {naoLidos > 0 && <span className="text-destructive"> · {naoLidos} não lido(s)</span>}
            </p>
            <ul className="space-y-2">
              {alertas.map((alerta) => (
                <li key={alerta.id} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
                      {alerta.titulo}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {quando(alerta.created_at)}
                    </span>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-muted-foreground">
                    {alerta.mensagem}
                  </pre>
                  <div className="mt-2 flex gap-2">
                    <Badge variant="destructive">{alerta.prioridade}</Badge>
                    {!alerta.lido && <Badge variant="outline">não lido</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
