import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ETAPAS_COBRANCA,
  useContasVencidas,
  useReguaCobrancaStatus,
  useUpdateEtapaCobranca,
} from '@/hooks/useCobrancas';
import { useExecucoesReguaCobranca } from '@/hooks/useReguaCobranca';
import { useAuth } from '@/hooks/useAuth';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getEtapaCobrancaLabel,
} from '@/lib/formatters';

// As três consultas que alimentam o painel existiam desde a régua antiga e
// nenhuma tela as usava: dava para disparar a cobrança, mas não para ver em que
// etapa cada título está, o que venceu e o que o executor realmente enviou.
interface StatusRegua {
  id: string;
  conta_receber_id: string | null;
  etapa_atual: string | null;
  status: string | null;
  status_cobranca: string | null;
  proxima_acao_data: string | null;
  data_ultima_acao: string | null;
}

const ROTULO_STATUS: Record<string, string> = {
  pendente: 'Pendente',
  disparado: 'Disparado',
  sucesso: 'Enviado',
  falha: 'Falhou',
  erro: 'Erro',
  ignorado: 'Ignorado',
  concluido: 'Concluído',
};

const variantDoStatus = (status: string | null) => {
  if (status === 'falha' || status === 'erro') return 'destructive' as const;
  if (status === 'sucesso' || status === 'concluido') return 'default' as const;
  return 'outline' as const;
};

const Vazio = ({ texto }: { texto: string }) => (
  <p className="py-6 text-center text-sm text-muted-foreground">{texto}</p>
);

export const ReguaStatusPanel = () => {
  const { currentEmpresaId } = useAuth();
  const status = useReguaCobrancaStatus();
  const vencidas = useContasVencidas();
  const execucoes = useExecucoesReguaCobranca(currentEmpresaId ?? undefined);

  const mudarEtapa = useUpdateEtapaCobranca();

  const titulos = (status.data ?? []) as StatusRegua[];
  const contas = vencidas.data ?? [];
  const disparos = (execucoes.data ?? []).slice(0, 10);
  const totalVencido = contas.reduce(
    (soma, conta) => soma + (conta.valor - (conta.valor_recebido ?? 0)),
    0
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Régua por título</CardTitle>
            {status.isLoading ? (
              <Skeleton className="h-4 w-40" />
            ) : (
              <p className="text-xs text-muted-foreground">
                {titulos.length} título(s) com etapa registrada
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {status.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : status.isError ? (
              <Vazio texto="Não foi possível carregar o status da régua." />
            ) : titulos.length === 0 ? (
              <Vazio texto="Nenhum título na régua ainda." />
            ) : (
              titulos.map((titulo) => {
                const statusTitulo = titulo.status_cobranca ?? titulo.status;
                return (
                  <div
                    key={titulo.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {getEtapaCobrancaLabel(titulo.etapa_atual ?? 'preventiva')}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {titulo.proxima_acao_data
                          ? `Próximo disparo: ${formatDate(titulo.proxima_acao_data)}`
                          : 'Sem próximo disparo agendado'}
                      </p>
                    </div>
                    <Badge variant={variantDoStatus(statusTitulo)} className="shrink-0 text-[10px]">
                      {ROTULO_STATUS[statusTitulo ?? ''] ?? statusTitulo ?? 'Sem status'}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Contas vencidas</CardTitle>
            {vencidas.isLoading ? (
              <Skeleton className="h-4 w-40" />
            ) : (
              <p className="text-xs text-muted-foreground">
                {contas.length} título(s) · {formatCurrency(totalVencido)} em aberto
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {vencidas.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : vencidas.isError ? (
              <Vazio texto="Não foi possível carregar as contas vencidas." />
            ) : contas.length === 0 ? (
              <Vazio texto="Nenhuma conta vencida." />
            ) : (
              contas.map((conta) => (
                <div
                  key={conta.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{conta.cliente_nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(conta.valor - (conta.valor_recebido ?? 0))} ·{' '}
                      {conta.dias_atraso} dia(s) de atraso
                    </p>
                  </div>
                  <Select
                    value={conta.etapa_cobranca ?? 'preventiva'}
                    onValueChange={(valor) => {
                      const etapa = ETAPAS_COBRANCA.find((opcao) => opcao === valor);
                      if (etapa) mudarEtapa.mutate({ id: conta.id, etapa });
                    }}
                    disabled={mudarEtapa.isPending}
                  >
                    <SelectTrigger
                      className="h-8 w-36 shrink-0 text-xs"
                      aria-label={`Etapa de cobrança de ${conta.cliente_nome}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ETAPAS_COBRANCA.map((etapa) => (
                        <SelectItem key={etapa} value={etapa}>
                          {getEtapaCobrancaLabel(etapa)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Últimos disparos da régua</CardTitle>
          <p className="text-xs text-muted-foreground">
            O que o executor automático realmente enviou, com etapa, canal e erro quando houver.
          </p>
        </CardHeader>
        <CardContent className="space-y-2">
          {execucoes.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : execucoes.isError ? (
            <Vazio texto="Não foi possível carregar os disparos da régua." />
          ) : disparos.length === 0 ? (
            <Vazio texto="Nenhum disparo registrado." />
          ) : (
            disparos.map((execucao) => (
              <div
                key={execucao.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {getEtapaCobrancaLabel(execucao.etapa)}
                    {execucao.canal ? ` · ${execucao.canal}` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {execucao.contas_receber?.clientes?.nome ?? 'Cliente não identificado'} ·{' '}
                    {formatDateTime(execucao.created_at)}
                  </p>
                  {execucao.mensagem_erro && (
                    <p className="text-xs text-destructive">{execucao.mensagem_erro}</p>
                  )}
                </div>
                <Badge variant={variantDoStatus(execucao.status)} className="shrink-0 text-[10px]">
                  {ROTULO_STATUS[execucao.status] ?? execucao.status}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
};
