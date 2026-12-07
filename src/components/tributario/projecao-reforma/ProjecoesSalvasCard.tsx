// Seção "Projeções salvas": listar, abrir (recarregar parâmetros), excluir e comparar duas.
import { useState } from 'react';
import { FolderOpen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useProjecoesReformaSalvas } from '@/hooks/useProjecoesReformaSalvas';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import type { ParametrosProjecao } from '@/lib/tributario/projecao-reforma';
import type { ProjecaoSalva } from '@/lib/tributario/projecao-reforma-salva';
import { ComparativoProjecoes } from './ComparativoProjecoes';

interface Props {
  empresaId: string | null | undefined;
  onAbrir: (params: ParametrosProjecao, rotulo: string) => void;
}

export function ProjecoesSalvasCard({ empresaId, onAbrir }: Props) {
  const { projecoes, isLoading, isError, error, excluir } = useProjecoesReformaSalvas(empresaId);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [paraExcluir, setParaExcluir] = useState<ProjecaoSalva | null>(null);

  const alternar = (chave: string) =>
    setSelecionadas((atual) =>
      atual.includes(chave)
        ? atual.filter((c) => c !== chave)
        : atual.length >= 2
          ? [atual[1], chave]
          : [...atual, chave]
    );

  const confirmarExclusao = () => {
    if (!paraExcluir) return;
    const alvo = paraExcluir;
    excluir.mutate(alvo, {
      onSuccess: () => {
        toast.success('Projeção excluída.');
        setSelecionadas((s) => s.filter((c) => c !== alvo.chave));
        setParaExcluir(null);
      },
      onError: (err) => {
        toast.error(`Não foi possível excluir: ${err.message}`);
        setParaExcluir(null);
      },
    });
  };

  const comparar = selecionadas
    .map((c) => projecoes.find((p) => p.chave === c))
    .filter((p): p is ProjecaoSalva => !!p);

  let corpo;
  if (!empresaId) {
    corpo = (
      <p className="text-sm text-muted-foreground">Selecione uma empresa para ver as projeções.</p>
    );
  } else if (isLoading) {
    corpo = <Skeleton data-testid="projecoes-loading" className="h-24 w-full" />;
  } else if (isError) {
    corpo = (
      <Alert variant="error">
        <AlertDescription>
          Não foi possível carregar as projeções salvas: {(error as Error)?.message}
        </AlertDescription>
      </Alert>
    );
  } else if (projecoes.length === 0) {
    corpo = (
      <p className="text-sm text-muted-foreground">
        Nenhuma projeção salva para esta empresa. Use &quot;Salvar projeção&quot; para guardar o
        cálculo atual.
      </p>
    );
  } else {
    corpo = (
      <ul className="divide-y">
        {projecoes.map((p) => {
          const ultimo = p.anos[p.anos.length - 1];
          return (
            <li key={p.chave} className="flex flex-wrap items-center gap-3 py-3">
              <Checkbox
                aria-label={`Comparar ${p.rotulo}`}
                checked={selecionadas.includes(p.chave)}
                onChange={() => alternar(p.chave)}
              />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.rotulo}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDateTime(p.criadaEm)} · {p.anos.length} anos
                  {p.parametros &&
                    ` · faturamento ${formatCurrency(p.parametros.faturamentoAnual)}`}
                  {ultimo &&
                    ` · carga ${ultimo.ano}: ${Number(ultimo.carga_percentual).toFixed(2)}%`}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!p.parametros}
                title={p.parametros ? undefined : 'Parâmetros não disponíveis nesta projeção'}
                onClick={() => p.parametros && onAbrir(p.parametros, p.rotulo)}
              >
                <FolderOpen className="mr-2 h-4 w-4" />
                Abrir
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Excluir ${p.rotulo}`}
                onClick={() => setParaExcluir(p)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Projeções salvas</CardTitle>
          <CardDescription>
            Abra para recarregar os parâmetros no formulário ou marque duas para comparar.
          </CardDescription>
        </CardHeader>
        <CardContent>{corpo}</CardContent>
      </Card>
      {comparar.length === 2 && <ComparativoProjecoes a={comparar[0]} b={comparar[1]} />}
      <ConfirmDialog
        open={!!paraExcluir}
        onOpenChange={(o) => !o && !excluir.isPending && setParaExcluir(null)}
        onConfirm={confirmarExclusao}
        title="Excluir projeção?"
        description={`A projeção "${paraExcluir?.rotulo ?? ''}" (todos os anos) será removida, sem volta.`}
        confirmText="Excluir"
        variant="danger"
        isLoading={excluir.isPending}
      />
    </>
  );
}
