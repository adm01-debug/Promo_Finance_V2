import { useMemo, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { TabsContent } from '@/components/ui/tabs';
import { AlertCircle, Scale } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import {
  CODIGOS_AVALIADOS_PELO_MOTOR,
  mensagemDeErroCatalogo,
  requisitosDaEstrategia,
  resumirCatalogoElisao,
  useCatalogoEstrategiasElisao,
} from '@/hooks/useCatalogoEstrategiasElisao';

const RISCO_BADGE: Record<string, string> = {
  BAIXO: 'bg-success/10 text-success border-success/30',
  MEDIO: 'bg-warning/10 text-warning border-warning/30',
  ALTO: 'bg-destructive/10 text-destructive border-destructive/30',
};

function percentual(valor: number | null): string {
  if (typeof valor !== 'number') return '—';
  return `${(valor * 100).toFixed(1).replace('.', ',')}%`;
}

export function CatalogoTab() {
  const { data, isLoading, error } = useCatalogoEstrategiasElisao();
  const [busca, setBusca] = useState('');
  const [soManuais, setSoManuais] = useState(false);

  const estrategias = useMemo(() => data ?? [], [data]);
  const resumo = useMemo(() => resumirCatalogoElisao(estrategias), [estrategias]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return estrategias.filter((e) => {
      if (soManuais && CODIGOS_AVALIADOS_PELO_MOTOR.includes(e.codigo)) return false;
      if (!termo) return true;
      return [e.codigo, e.nome, e.categoria ?? '', e.base_legal ?? '', e.descricao ?? '']
        .join(' ')
        .toLowerCase()
        .includes(termo);
    });
  }, [estrategias, busca, soManuais]);

  return (
    <TabsContent value="catalogo" className="space-y-4 mt-4">
      {isLoading ? (
        <div className="space-y-2" data-testid="catalogo-elisao-carregando">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : error ? (
        <Alert variant="error">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Catálogo indisponível</AlertTitle>
          <AlertDescription>{mensagemDeErroCatalogo(error)}</AlertDescription>
        </Alert>
      ) : estrategias.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
          Nenhuma estratégia cadastrada no catálogo.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Estratégias catalogadas
                </CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">{resumo.total}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Avaliadas automaticamente
                </CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {resumo.avaliadasPeloMotor}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Exigem análise manual
                </CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">{resumo.somenteManuais}</CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Input
              aria-label="Filtrar estratégias do catálogo"
              placeholder="Filtrar por nome, código, categoria ou base legal"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="max-w-sm"
            />
            <div className="flex items-center gap-2 text-sm">
              <Switch
                id="catalogo-so-manuais"
                checked={soManuais}
                onCheckedChange={setSoManuais}
                aria-label="Só as que exigem análise manual"
              />
              <span>Só análise manual</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {visiveis.length} de {estrategias.length}
            </span>
          </div>

          {visiveis.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
              Nenhuma estratégia corresponde ao filtro.
            </div>
          ) : (
            <div className="space-y-3">
              {visiveis.map((e) => {
                const req = requisitosDaEstrategia(e.requisitos);
                const automatica = CODIGOS_AVALIADOS_PELO_MOTOR.includes(e.codigo);
                return (
                  <Card key={e.id} className={e.ativo ? undefined : 'opacity-60'}>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                        <Scale className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span>{e.nome}</span>
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {e.codigo}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-[10px] uppercase ${RISCO_BADGE[e.risco] ?? ''}`}
                        >
                          risco {e.risco.toLowerCase()}
                        </Badge>
                        <Badge
                          variant={automatica ? 'default' : 'secondary'}
                          className="text-[10px]"
                        >
                          {automatica ? 'Avaliada automaticamente' : 'Análise manual'}
                        </Badge>
                        {!e.ativo && (
                          <Badge variant="outline" className="text-[10px]">
                            inativa
                          </Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      {e.descricao && <p className="text-muted-foreground">{e.descricao}</p>}
                      <div className="grid gap-2 sm:grid-cols-4">
                        <div>
                          <div className="text-[10px] uppercase text-muted-foreground">
                            Economia estimada
                          </div>
                          <div className="font-medium">
                            {percentual(e.economia_estimada_percentual)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted-foreground">
                            Prazo de implantação
                          </div>
                          <div className="font-medium">
                            {req.prazoMeses === null
                              ? '—'
                              : `${req.prazoMeses} ${req.prazoMeses === 1 ? 'mês' : 'meses'}`}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted-foreground">
                            Custo estimado
                          </div>
                          <div className="font-medium">
                            {req.custoEstimado === null ? '—' : formatCurrency(req.custoEstimado)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted-foreground">
                            Regimes aplicáveis
                          </div>
                          <div className="font-medium">
                            {e.regimes_aplicaveis.length > 0
                              ? e.regimes_aplicaveis.join(', ')
                              : '—'}
                          </div>
                        </div>
                      </div>
                      {e.base_legal && (
                        <div>
                          <span className="text-[10px] uppercase text-muted-foreground">
                            Base legal:{' '}
                          </span>
                          {e.base_legal}
                        </div>
                      )}
                      {req.formula && (
                        <div>
                          <span className="text-[10px] uppercase text-muted-foreground">
                            Cálculo:{' '}
                          </span>
                          <code className="text-xs">{req.formula}</code>
                        </div>
                      )}
                      {req.reforma && (
                        <div>
                          <span className="text-[10px] uppercase text-muted-foreground">
                            Reforma Tributária:{' '}
                          </span>
                          {req.reforma}
                        </div>
                      )}
                      {req.criterios.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {req.criterios.map(([chave, valor]) => (
                            <Badge key={chave} variant="secondary" className="text-[10px]">
                              {chave.replace(/_/g, ' ')}: {valor}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </TabsContent>
  );
}
