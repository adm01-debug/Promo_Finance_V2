/**
 * Painel de retenção de dados — o que o sistema apaga, de qual tabela e depois
 * de quantos dias.
 *
 * `retencao_politicas` governa o expurgo em produção (job `cleanup_log_tables`
 * + Gate #35 do CI) e não tinha nenhuma tela: a regra que apaga dado do
 * cliente era invisível. Painel somente de leitura, porque a tabela só tem
 * policy de SELECT para admin — não há caminho de escrita a expor sem mudança
 * de banco.
 */
import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, DatabaseZap, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useRetencaoPoliticas,
  resumirRetencao,
  mensagemDeErroRetencao,
} from '@/hooks/useRetencaoPoliticas';

export function RetencaoDadosPanel() {
  // Papel GLOBAL (`user_roles`), igual ao `has_role(auth.uid(),'admin')` que a
  // RPC e a policy de `retencao_politicas` usam. O papel da empresa não vale
  // aqui — mesmo motivo documentado em WebhookDlqPanel.tsx.
  const { role } = useAuth();
  const podeLer = role === 'admin';

  const [busca, setBusca] = useState('');
  const [somenteSemPrazo, setSomenteSemPrazo] = useState(false);

  const {
    data = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useRetencaoPoliticas(podeLer);

  const resumo = useMemo(() => resumirRetencao(data), [data]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return data.filter((p) => {
      if (somenteSemPrazo && p.dias != null) return false;
      if (!termo) return true;
      return (
        p.tabela.toLowerCase().includes(termo) ||
        (p.motivo ?? '').toLowerCase().includes(termo) ||
        (p.coluna ?? '').toLowerCase().includes(termo)
      );
    });
  }, [data, busca, somenteSemPrazo]);

  if (!podeLer) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <DatabaseZap className="h-4 w-4 text-primary" />
            Retenção de dados
          </CardTitle>
          <CardDescription>
            O que o sistema apaga automaticamente, de onde e depois de quantos dias. É a mesma regra
            usada pela rotina de expurgo e pela verificação de conformidade do CI.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isRefetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2" data-testid="retencao-carregando">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : isError ? (
          <Alert variant="error">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{mensagemDeErroRetencao(error)}</AlertDescription>
          </Alert>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma política de retenção cadastrada. Nada é expurgado automaticamente.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Tabelas cobertas</p>
                <p className="text-lg font-semibold">{resumo.total}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Regras ativas</p>
                <p className="text-lg font-semibold">{resumo.ativas}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Sem prazo (guarda para sempre)</p>
                <p className="text-lg font-semibold">{resumo.semPrazo}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Prazo ativo</p>
                <p className="text-lg font-semibold">
                  {resumo.menorPrazo == null
                    ? '—'
                    : `${resumo.menorPrazo}–${resumo.maiorPrazo} dias`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="Filtrar políticas de retenção"
                placeholder="Filtrar por tabela, coluna ou motivo"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="max-w-xs"
              />
              <Button
                type="button"
                variant={somenteSemPrazo ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSomenteSemPrazo((v) => !v)}
              >
                Só sem prazo
              </Button>
              <span className="text-xs text-muted-foreground">
                {visiveis.length} de {data.length}
              </span>
            </div>

            {visiveis.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma política corresponde ao filtro.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">Tabela</th>
                      <th className="py-2">Campo de data</th>
                      <th className="py-2 text-right">Guarda por</th>
                      <th className="py-2">Situação</th>
                      <th className="py-2">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map((p) => (
                      <tr key={p.tabela} className="border-b last:border-0">
                        <td className="py-2 font-mono text-xs">{p.tabela}</td>
                        <td className="py-2 font-mono text-xs text-muted-foreground">
                          {p.coluna ?? '—'}
                        </td>
                        <td className="py-2 text-right">
                          {p.dias == null ? (
                            <Badge variant="secondary">sem prazo</Badge>
                          ) : (
                            `${p.dias} dias`
                          )}
                        </td>
                        <td className="py-2">
                          <Badge variant={p.ativo ? 'default' : 'outline'}>
                            {p.ativo ? 'ativa' : 'inativa'}
                          </Badge>
                        </td>
                        <td className="py-2 text-muted-foreground">{p.motivo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
