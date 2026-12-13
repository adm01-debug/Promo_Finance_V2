/**
 * Salvar / recarregar o cenário de projeção da Reforma Tributária.
 *
 * Fecha o fluxo de `projecoes_reforma`: antes a projeção era calculada na tela
 * e descartada. Aqui o usuário grava o cenário e consegue trazer de volta os
 * parâmetros do último salvamento.
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Save, RotateCcw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { formatCurrency } from '@/lib/formatters';
import type { ParametrosProjecao, ProjecaoAno } from '@/lib/tributario/projecao-reforma';
import { useProjecaoReformaSalva, useSalvarProjecaoReforma } from '@/hooks/useProjecoesReforma';

interface ProjecaoReformaPersistenciaProps {
  parametros: ParametrosProjecao;
  cargaAtual: number;
  projecoes: ProjecaoAno[];
  economiaAcumulada: number;
  /** Repõe na tela os parâmetros do último cenário salvo. */
  onCarregarParametros: (parametros: ParametrosProjecao) => void;
}

export function ProjecaoReformaPersistencia({
  parametros,
  cargaAtual,
  projecoes,
  economiaAcumulada,
  onCarregarParametros,
}: ProjecaoReformaPersistenciaProps) {
  const { currentEmpresaId } = useAuth();
  const { data: salva, isLoading, error } = useProjecaoReformaSalva(currentEmpresaId || undefined);
  const salvar = useSalvarProjecaoReforma();
  // O resultado do hook chega pelo cache do React Query: qualquer valor fora do
  // formato esperado (ex.: lista crua do banco) cai no estado vazio em vez de
  // derrubar a página inteira com `salva.linhas` indefinido.
  const linhas = Array.isArray(salva?.linhas) ? salva.linhas : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Save className="h-4 w-4 text-primary" />
          Cenário salvo
        </CardTitle>
        <CardDescription>
          Grava a projeção desta empresa para comparar depois. Cada salvamento guarda um ano por
          linha, sem apagar o anterior.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!currentEmpresaId ? (
          <Alert variant="error">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Escolha uma empresa no seletor superior para salvar a projeção.
            </AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="space-y-2" data-testid="cenario-salvo-carregando">
            <Skeleton className="h-5 w-64" />
            <Skeleton className="h-5 w-40" />
          </div>
        ) : error ? (
          <Alert variant="error">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Não foi possível ler o cenário salvo
              {error instanceof Error ? `: ${error.message}` : '.'}
            </AlertDescription>
          </Alert>
        ) : salva && linhas.length > 0 ? (
          <div className="space-y-1 text-sm">
            <p>
              Último salvamento:{' '}
              <span className="font-medium">{new Date(salva.salvoEm).toLocaleString('pt-BR')}</span>{' '}
              · {linhas.length} anos
            </p>
            <p className="text-muted-foreground">
              Carga atual {salva.cargaAtual?.toFixed(2) ?? '—'}% · carga em{' '}
              {linhas[linhas.length - 1]?.ano ?? '—'} {salva.cargaProjetadaIva?.toFixed(2) ?? '—'}%
              · impacto{' '}
              {salva.impactoPercentual != null
                ? `${salva.impactoPercentual > 0 ? '+' : ''}${salva.impactoPercentual.toFixed(2)} p.p.`
                : '—'}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum cenário salvo para esta empresa ainda.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {salva?.parametros && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onCarregarParametros(salva.parametros as ParametrosProjecao)}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Recarregar parâmetros salvos
            </Button>
          )}
          <Button
            type="button"
            disabled={!currentEmpresaId || salvar.isPending || projecoes.length === 0}
            onClick={() =>
              salvar.mutate({
                empresaId: currentEmpresaId as string,
                parametros,
                cargaAtual,
                projecoes,
                economiaAcumulada,
                anoReferencia: projecoes[0]?.ano ?? new Date().getFullYear(),
              })
            }
          >
            <Save className="mr-2 h-4 w-4" />
            {salvar.isPending ? 'Salvando...' : 'Salvar este cenário'}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Economia acumulada do cenário em tela: {formatCurrency(economiaAcumulada)}
        </p>
      </CardContent>
    </Card>
  );
}
