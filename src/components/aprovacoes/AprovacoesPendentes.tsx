import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  X,
  Clock,
  AlertCircle,
  User,
  Calendar,
  DollarSign,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  useSolicitacoesPendentes,
  useAprovarSolicitacao,
  useRejeitarSolicitacao,
  useComentariosAprovacao,
  useAdicionarComentario,
  SolicitacaoAprovacao,
} from '@/hooks/useAprovacoes';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters';
import { EmptyState } from '@/components/ui/micro-interactions';
import { useCelebrations } from '@/components/wrappers/CelebrationActions';
import { AprovacoesPendentesConteudo } from './AprovacoesPendentesConteudo';
import { QuemAssina } from './QuemAssina';
import { nomeDe, useProfilesByIds } from '@/hooks/useProfilesByIds';
import { useQuemPediu } from '@/hooks/useQuemPediu';
import { useUserEmpresas } from '@/hooks/useUserEmpresas';
import { iniciarTarefa, concluirTarefa } from '@/lib/task-funnel';

export const AprovacoesPendentes = () => {
  const { data: solicitacoes, isLoading } = useSolicitacoesPendentes();
  const { data: nomes } = useProfilesByIds((solicitacoes ?? []).map((s) => s.solicitado_por));
  const { data: quemPediu } = useQuemPediu((solicitacoes ?? []).map((s) => s.id));
  const pediu = (s: SolicitacaoAprovacao | null) =>
    (s && quemPediu?.get(s.id)) || nomeDe(nomes, s?.solicitado_por);
  const aprovarMutation = useAprovarSolicitacao();
  const rejeitarMutation = useRejeitarSolicitacao();
  const addComentarioMutation = useAdicionarComentario();
  const { celebrateApproval } = useCelebrations();

  const [rejectDialog, setRejectDialog] = useState<{
    open: boolean;
    solicitacao: SolicitacaoAprovacao | null;
  }>({
    open: false,
    solicitacao: null,
  });
  const [detailsDialog, setDetailsDialog] = useState<{
    open: boolean;
    solicitacao: SolicitacaoAprovacao | null;
  }>({
    open: false,
    solicitacao: null,
  });
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [novoComentario, setNovoComentario] = useState('');
  const [confirmAprovar, setConfirmAprovar] = useState<{
    id: string;
    descricao?: string;
    valor?: number;
    fornecedor?: string;
    empresaId?: string | null;
  } | null>(null);
  const { data: vinculos } = useUserEmpresas();
  // Aprovar libera dinheiro: a confirmação mostra valor, fornecedor e
  // empresa no momento da decisão (N-133).
  const empresaDaAprovacao = (() => {
    const v = vinculos?.find((l) => l.empresa_id === confirmAprovar?.empresaId);
    return v ? v.empresa.nome_fantasia || v.empresa.razao_social : null;
  })();
  const textoConfirmarAprovacao = confirmAprovar
    ? `Aprovar ${formatCurrency(confirmAprovar.valor ?? 0)} para ${
        confirmAprovar.fornecedor || 'fornecedor não informado'
      }${empresaDaAprovacao ? ` — ${empresaDaAprovacao}` : ''}${
        confirmAprovar.descricao ? ` ("${confirmAprovar.descricao}")` : ''
      }? Essa ação libera o pagamento.`
    : '';

  const { data: comentarios } = useComentariosAprovacao(detailsDialog.solicitacao?.id || '');

  const handleAprovar = (solicitacaoId: string, descricao?: string) => {
    aprovarMutation.mutate(solicitacaoId, {
      onSuccess: (data) => {
        if ((data as { status?: string } | null)?.status === 'pendente') return;
        concluirTarefa('aprovacao');
        celebrateApproval(descricao);
        if (detailsDialog.open) setDetailsDialog({ open: false, solicitacao: null });
      },
    });
  };

  const handleRejeitar = () => {
    if (!rejectDialog.solicitacao || !motivoRejeicao.trim()) return;

    rejeitarMutation.mutate(
      {
        solicitacaoId: rejectDialog.solicitacao.id,
        motivo: motivoRejeicao,
      },
      {
        onSuccess: () => {
          setRejectDialog({ open: false, solicitacao: null });
          setMotivoRejeicao('');
          if (detailsDialog.open) setDetailsDialog({ open: false, solicitacao: null });
        },
      }
    );
  };

  const handleAddComentario = () => {
    if (!detailsDialog.solicitacao || !novoComentario.trim()) return;
    addComentarioMutation.mutate(
      {
        solicitacaoId: detailsDialog.solicitacao.id,
        texto: novoComentario,
      },
      {
        onSuccess: () => setNovoComentario(''),
      }
    );
  };

  if (isLoading) {
    return (
      <Card className="border-border/50">
        <CardContent className="pt-6">
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }
  // N-157: com pendências na tela, o relógio da tarefa "aprovar" começa.
  if (solicitacoes?.length) iniciarTarefa('aprovacao');
  if (!solicitacoes?.length) {
    return (
      <Card className="border-border/50">
        <CardContent className="pt-6">
          <EmptyState
            icon={<Check className="h-8 w-8 text-success" />}
            title="Nenhuma aprovação pendente"
            description="Todos os pagamentos estão em dia"
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="border-border/50 shadow-md">
        <CardHeader className="bg-muted/30">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl font-bold">
                <Clock className="h-5 w-5 text-warning animate-pulse" />
                Painel de Aprovações Elite
              </CardTitle>
              <CardDescription>
                {solicitacoes.length} solicitações aguardando sua governança
              </CardDescription>
            </div>
            <Badge variant="warning" className="text-lg px-4 py-1.5 shadow-sm">
              {solicitacoes.length} PENDENTES
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {solicitacoes.map((solicitacao, index) => (
                <motion.div
                  key={solicitacao.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ delay: index * 0.05 }}
                  className="group border border-border/50 rounded-xl p-5 hover:bg-muted/20 hover:border-primary/20 transition-all duration-300 relative overflow-hidden"
                >
                  {/* Gradiente sutil lateral */}
                  <div className="absolute left-0 top-0 h-full w-1 bg-warning/40 group-hover:bg-warning group-hover:w-1.5 transition-all" />

                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
                    <div className="space-y-4 flex-1">
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-xl bg-warning/10 flex items-center justify-center flex-shrink-0 shadow-inner group-hover:scale-110 transition-transform">
                          <AlertCircle className="h-6 w-6 text-warning" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h4 className="font-bold text-lg leading-none">
                              {solicitacao.conta_pagar?.descricao || 'Pagamento'}
                            </h4>
                            <Badge variant="outline" className="text-[10px] font-mono">
                              ID: {solicitacao.id.split('-')[0]}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {solicitacao.conta_pagar?.fornecedor_nome}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-x-6 gap-y-3 bg-background/50 p-3 rounded-lg border border-border/30 whitespace-nowrap">
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                            Valor
                          </p>
                          <div className="flex items-center gap-1.5 text-primary font-bold">
                            <DollarSign className="h-4 w-4" />
                            {formatCurrency(solicitacao.conta_pagar?.valor || 0)}
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                            Vencimento
                          </p>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium text-sm">
                              {solicitacao.conta_pagar?.data_vencimento
                                ? formatDate(solicitacao.conta_pagar.data_vencimento)
                                : '-'}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                            Solicitante
                          </p>
                          <div className="flex items-center gap-1.5">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm whitespace-normal">{pediu(solicitacao)}</span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                            Aguardando há
                          </p>
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">
                              {formatDateTime(solicitacao.solicitado_em)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <QuemAssina contaId={solicitacao.conta_pagar_id} pendente />
                    </div>

                    <div className="flex gap-2 lg:flex-col shrink-0 lg:w-40">
                      <Button
                        onClick={() => setDetailsDialog({ open: true, solicitacao })}
                        variant="secondary"
                        className="flex-1 gap-2 border border-border/50 hover:bg-muted"
                      >
                        <Info className="h-4 w-4" />
                        Detalhes
                      </Button>
                      <Button
                        onClick={() =>
                          setConfirmAprovar({
                            id: solicitacao.id,
                            descricao: solicitacao.conta_pagar?.descricao,
                            valor: solicitacao.conta_pagar?.valor,
                            fornecedor: solicitacao.conta_pagar?.fornecedor_nome,
                            empresaId: solicitacao.conta_pagar?.empresa_id,
                          })
                        }
                        disabled={aprovarMutation.isPending}
                        className="flex-1 gap-2 bg-success hover:bg-success/90"
                      >
                        <Check className="h-4 w-4" />
                        Aprovar
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </CardContent>
      </Card>

      {/* Dialog de Detalhes e Workflow */}
      <Dialog
        open={detailsDialog.open}
        onOpenChange={(open) => {
          if (!open) setDetailsDialog({ open: false, solicitacao: null });
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
              <ShieldCheck className="h-6 w-6 text-primary" />
              Governança de Aprovação
            </DialogTitle>
            <DialogDescription>
              Análise completa do fluxo de aprovação para este desembolso
            </DialogDescription>
          </DialogHeader>

          <AprovacoesPendentesConteudo
            detailsDialog={detailsDialog}
            pediu={pediu(detailsDialog.solicitacao)}
            comentarios={comentarios}
            novoComentario={novoComentario}
            setNovoComentario={setNovoComentario}
            handleAddComentario={handleAddComentario}
          />

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() =>
                setRejectDialog({ open: true, solicitacao: detailsDialog.solicitacao })
              }
              className="text-destructive hover:bg-destructive hover:text-primary-foreground"
            >
              Rejeitar Título
            </Button>
            <Button
              onClick={() =>
                handleAprovar(
                  detailsDialog.solicitacao?.id || '',
                  detailsDialog.solicitacao?.conta_pagar?.descricao
                )
              }
              disabled={aprovarMutation.isPending}
              className="bg-success hover:bg-success/90"
            >
              Confirmar Aprovação (Hash SHA-256)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Rejeição */}
      <Dialog
        open={rejectDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setRejectDialog({ open: false, solicitacao: null });
            setMotivoRejeicao('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="h-5 w-5 text-destructive" />
              Rejeitar Pagamento
            </DialogTitle>
            <DialogDescription>
              Informe o motivo da rejeição do pagamento de{' '}
              <strong>{formatCurrency(rejectDialog.solicitacao?.conta_pagar?.valor || 0)}</strong>{' '}
              para <strong>{rejectDialog.solicitacao?.conta_pagar?.fornecedor_nome}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo da Rejeição *</Label>
              <Textarea
                id="motivo"
                placeholder="Descreva o motivo da rejeição..."
                value={motivoRejeicao}
                onChange={(e) => setMotivoRejeicao(e.target.value)}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectDialog({ open: false, solicitacao: null })}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejeitar}
              disabled={!motivoRejeicao.trim() || rejeitarMutation.isPending}
            >
              {rejeitarMutation.isPending ? 'Rejeitando...' : 'Confirmar Rejeição'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmAprovar}
        onOpenChange={(open) => !open && setConfirmAprovar(null)}
        title="Aprovar pagamento"
        description={textoConfirmarAprovacao}
        confirmText="Aprovar"
        variant="warning"
        isLoading={aprovarMutation.isPending}
        onConfirm={() => {
          if (confirmAprovar) handleAprovar(confirmAprovar.id, confirmAprovar.descricao);
          setConfirmAprovar(null);
        }}
      />
    </>
  );
};
