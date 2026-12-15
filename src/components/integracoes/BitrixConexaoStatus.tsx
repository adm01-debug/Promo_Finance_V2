/**
 * Estado real da conexão Bitrix24 (existência e validade do token da empresa).
 *
 * Substitui o badge "Conectado" fixo de Configurações > Sistema. A fonte é
 * `bitrix_oauth_tokens` (a mesma que `bitrix24-sync` usa), lida pela edge —
 * `bitrix24_tokens` é legado sem leitor. O token nunca chega ao navegador.
 */
import { AlertTriangle, Loader2, RefreshCw, Zap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useBitrixConexao } from '@/hooks/useBitrixConexao';
import { cn } from '@/lib/utils';

function dataHora(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const data = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function BitrixConexaoBadge() {
  const { status, isLoading, isError } = useBitrixConexao();

  if (isLoading) {
    return (
      <Badge variant="secondary" className="gap-1">
        <Loader2 className="h-3 w-3 animate-spin" /> Verificando
      </Badge>
    );
  }
  if (isError || !status) {
    return (
      <Badge variant="outline" title="Não foi possível consultar a conexão agora.">
        Status indisponível
      </Badge>
    );
  }
  return (
    <Badge variant={status.variante} title={status.descricao}>
      {status.rotulo}
    </Badge>
  );
}

export function BitrixConexaoCard() {
  const { meta, status, isLoading, isError, error, refetch, isRefetching } = useBitrixConexao();

  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4 text-primary" /> Conexão com o Bitrix24
            <BitrixConexaoBadge />
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="gap-1.5"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')} />
            Atualizar
          </Button>
        </div>
        <CardDescription className="text-xs">
          Situação do token de autorização desta empresa. Os tokens ficam só no servidor.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Consultando a conexão…</p>
        ) : isError || !status ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold">Não foi possível consultar a conexão.</p>
              <p className="text-muted-foreground">
                {error instanceof Error ? error.message : 'Tente novamente em instantes.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{status.descricao}</p>
            {meta?.existe && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">Domínio</dt>
                  <dd className="font-medium">{meta.domain ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Token de acesso vence</dt>
                  <dd className="font-medium">{dataHora(status.expiraEm)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Última atualização</dt>
                  <dd className="font-medium">{dataHora(meta.atualizado_em)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Renovação automática</dt>
                  <dd className="font-medium">{meta.tem_refresh_token ? 'Sim' : 'Não'}</dd>
                </div>
              </dl>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
