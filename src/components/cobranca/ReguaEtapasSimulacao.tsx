import { useMemo, useState } from 'react';
import { History, Loader2, PlayCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useContasParaSimulacao,
  useHistoricoReguaEtapas,
  useSimularEtapaRegua,
} from '@/hooks/useReguaEtapas';
import {
  contaNaJanelaHoje,
  descreverOffset,
  formatarDataBr,
  hojeUtcIso,
  montarEventoSimulacao,
  type EtapaRegua,
  type TemplateRegua,
} from '@/lib/cobranca/reguaEtapas';

const formatarMoeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

interface SimularEtapaDialogProps {
  empresaId: string;
  etapa: EtapaRegua | null;
  template: TemplateRegua | null;
  onClose: () => void;
}

/** "Disparar etapa agora" em simulação: escolhe o título, mostra a mensagem e registra no histórico. */
export function SimularEtapaDialog({
  empresaId,
  etapa,
  template,
  onClose,
}: SimularEtapaDialogProps) {
  const [contaId, setContaId] = useState<string>('');
  const { data: contas, isLoading, isError } = useContasParaSimulacao(empresaId, !!etapa);
  const simular = useSimularEtapaRegua();
  const hoje = hojeUtcIso();

  const conta = useMemo(() => contas?.find((c) => c.id === contaId) ?? null, [contas, contaId]);
  const evento = useMemo(
    () =>
      etapa && template && conta
        ? montarEventoSimulacao({
            etapa,
            template,
            hoje,
            conta: {
              id: conta.id,
              valor: conta.valor,
              data_vencimento: conta.data_vencimento,
              cliente: conta.cliente,
            },
          })
        : null,
    [etapa, template, conta, hoje]
  );

  const fechar = () => {
    setContaId('');
    onClose();
  };

  return (
    <Dialog open={!!etapa} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Disparar etapa agora (simulação)</DialogTitle>
          <DialogDescription>
            {etapa && template
              ? `${descreverOffset(etapa.dias_offset)} do vencimento · ${template.nome} (${template.canal}). Nada é enviado ao cliente: a ação só fica registrada no histórico.`
              : 'Selecione uma etapa.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="simulacao-conta">Título em aberto</Label>
            {isLoading ? (
              <Skeleton className="h-9" />
            ) : isError ? (
              <p className="text-sm text-destructive">Não foi possível carregar os títulos.</p>
            ) : !contas?.length ? (
              <p className="text-sm text-muted-foreground">
                Nenhum título em aberto nesta empresa para simular.
              </p>
            ) : (
              <Select value={contaId} onValueChange={setContaId}>
                <SelectTrigger id="simulacao-conta">
                  <SelectValue placeholder="Escolha o título" />
                </SelectTrigger>
                <SelectContent>
                  {contas.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.cliente?.nome ?? c.cliente_nome ?? 'Cliente'} · {formatarMoeda(c.valor)} ·
                      venc. {formatarDataBr(c.data_vencimento)}
                      {etapa && contaNaJanelaHoje(c.data_vencimento, hoje, etapa.dias_offset)
                        ? ' · na janela de hoje'
                        : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {evento && (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{evento.canal}</Badge>
                <span className="text-muted-foreground">
                  Destinatário: {evento.destinatario ?? 'sem contato cadastrado para o canal'}
                </span>
              </div>
              <p className="whitespace-pre-wrap">{evento.mensagem || '(template sem corpo)'}</p>
              {!evento.metadata.na_janela_de_hoje && (
                <p className="text-xs text-warning">
                  Este título não está na janela de disparo de hoje desta etapa: o executor
                  automático não o cobraria hoje.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button
            disabled={!evento || simular.isPending}
            onClick={() => evento && simular.mutate(evento, { onSuccess: fechar })}
          >
            {simular.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <PlayCircle className="mr-1 h-4 w-4" />
            )}
            Registrar simulação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Histórico das ações manuais da régua da empresa. */
export function HistoricoReguaEtapas({ empresaId }: { empresaId: string }) {
  const { data, isLoading, isError } = useHistoricoReguaEtapas(empresaId);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <div>
            <CardTitle>Histórico de ações da régua</CardTitle>
            <CardDescription>Simulações de disparo registradas manualmente</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <Skeleton className="h-16" />
        ) : isError ? (
          <Alert variant="error">
            <AlertTitle>Não foi possível carregar o histórico</AlertTitle>
            <AlertDescription>Tente novamente em instantes.</AlertDescription>
          </Alert>
        ) : !data?.length ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Nenhuma simulação registrada ainda.
          </p>
        ) : (
          data.map((h) => (
            <div key={h.id} className="rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{h.canal ?? 'sem canal'}</Badge>
                {typeof h.metadata?.dias_offset === 'number' && (
                  <span className="font-medium">{descreverOffset(h.metadata.dias_offset)}</span>
                )}
                <span className="text-muted-foreground">
                  {h.created_at ? new Date(h.created_at).toLocaleString('pt-BR') : ''}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-muted-foreground">{h.mensagem}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
