import { useState } from 'react';
import { BellRing, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useConfirm } from '@/hooks/useConfirm';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import {
  useAlternarRegraAlerta,
  useExcluirRegraAlerta,
  usePapeisAlerta,
  useRegrasAlerta,
} from '@/hooks/useRegrasAlerta';
import type { RegraAlerta } from './regras-alerta/regraAlertaModel';
import { RegraAlertaFormDialog } from './regras-alerta/RegraAlertaFormDialog';
import { RegrasAlertaLista } from './regras-alerta/RegrasAlertaLista';
import { HistoricoEnviosTab } from './regras-alerta/HistoricoEnviosTab';

/**
 * Regras de alertas por empresa (public.alert_configurations) e histórico de
 * entregas (public.alerts_sent, somente leitura). As ações exibidas seguem as
 * policies: criar/editar/ativar = admin|financeiro|operacional; excluir =
 * admin|financeiro. Os rótulos legados (manager/operator) chegam normalizados
 * por `normalizeRole`.
 */
export function RegrasAlertaPanel() {
  const { currentEmpresaId } = useEmpresaScope();
  const { data: regras = [], isLoading, isError, error, refetch } = useRegrasAlerta();
  const papeis = usePapeisAlerta();
  const alternar = useAlternarRegraAlerta();
  const excluir = useExcluirRegraAlerta();
  const { confirmar, confirmDialog } = useConfirm();
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<RegraAlerta | null>(null);

  const abrirForm = (regra: RegraAlerta | null) => {
    setEditando(regra);
    setFormAberto(true);
  };

  const onAlternar = (regra: RegraAlerta, ativa: boolean) =>
    alternar.mutate(
      { id: regra.id, ativa },
      {
        onSuccess: () => toast.success(ativa ? 'Regra ativada' : 'Regra desativada'),
        onError: (e) => toast.error(e.message),
      }
    );

  const onExcluir = (regra: RegraAlerta) =>
    confirmar(
      {
        title: 'Excluir regra de alerta?',
        description: `A regra "${regra.name?.trim() || regra.alert_type}" deixa de existir e os alertas desse tipo param de usá-la. Esta ação não pode ser desfeita.`,
        confirmText: 'Excluir',
      },
      async () => {
        try {
          await excluir.mutateAsync(regra.id);
          toast.success('Regra excluída');
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Erro ao excluir a regra');
        }
      }
    );

  const corpo = () => {
    if (!currentEmpresaId) {
      return (
        <p className="text-sm text-muted-foreground">Selecione uma empresa para ver as regras.</p>
      );
    }
    if (isLoading) return <Skeleton className="h-24 w-full" />;
    if (isError) {
      return (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>
            Não foi possível carregar as regras: {error instanceof Error ? error.message : 'erro'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      );
    }
    if (regras.length === 0) {
      return (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nenhuma regra de alerta cadastrada para esta empresa.
        </p>
      );
    }
    return (
      <RegrasAlertaLista
        regras={regras}
        podeEscrever={papeis.podeEscrever}
        podeExcluir={papeis.podeExcluir}
        alternando={alternar.isPending ? (alternar.variables?.id ?? null) : null}
        onAlternar={onAlternar}
        onEditar={abrirForm}
        onExcluir={onExcluir}
      />
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <BellRing className="h-4 w-4 text-primary" />
          Regras de alertas
        </CardTitle>
        {papeis.podeEscrever && currentEmpresaId && (
          <Button size="sm" onClick={() => abrirForm(null)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Nova regra
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="regras">
          <TabsList>
            <TabsTrigger value="regras">Regras</TabsTrigger>
            <TabsTrigger value="historico">Histórico de envios</TabsTrigger>
          </TabsList>
          <TabsContent value="regras" className="pt-3">
            {corpo()}
          </TabsContent>
          <TabsContent value="historico" className="pt-3">
            <HistoricoEnviosTab habilitado={papeis.podeLer} />
          </TabsContent>
        </Tabs>
      </CardContent>
      <RegraAlertaFormDialog open={formAberto} regra={editando} onOpenChange={setFormAberto} />
      {confirmDialog}
    </Card>
  );
}
