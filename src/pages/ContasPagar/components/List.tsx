import React, { useEffect, useRef, useState } from 'react';
import { useVirtualRows } from '@/hooks/useVirtualRows';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { ContasPagarTableRow } from '@/components/contas-pagar/ContasPagarTableRow';
import { TableBody, TableHeader } from '@/components/ui/table';
import { Sparkles, AlertTriangle } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type ContaPagar = Database['public']['Tables']['contas_pagar']['Row'];
type Profile = Database['public']['Tables']['profiles']['Row'];
type SolicitacaoAprovacao = Pick<
  Database['public']['Tables']['solicitacoes_aprovacao']['Row'],
  | 'id'
  | 'conta_pagar_id'
  | 'status'
  | 'solicitado_em'
  | 'solicitado_por'
  | 'aprovado_em'
  | 'aprovado_por'
  | 'motivo_rejeicao'
  | 'observacoes'
>;

interface ApprovalStatus {
  estaAprovado: boolean;
  temSolicitacaoPendente: boolean;
  foiRejeitado: boolean;
  aguardandoSolicitacao: boolean;
}

interface ContasPagarListProps {
  contas: ContaPagar[];
  isLoading: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  isAllSelected: boolean;
  selectAll: (checked: boolean) => void;
  isSelected: (id: string) => boolean;
  toggleSelect: (id: string) => void;
  onEdit: (conta: ContaPagar) => void;
  onDelete: (conta: ContaPagar) => void;
  onRegistrarPagamento: (conta: ContaPagar) => void;
  onSolicitarAprovacao: (conta: ContaPagar) => void;
  onPagarViaPix: (conta: ContaPagar) => void;
  getApprovalStatus: (conta: ContaPagar) => ApprovalStatus;
  historicoAprovacaoPorConta: Map<string, SolicitacaoAprovacao[]>;
  profilesMap: Map<string, Profile>;
  valorMinimoAprovacao: number;
}

// E-069: callbacks estaveis por id. A linha memoizada (ContasPagarTableRow)
// recebe sempre os mesmos handlers para a mesma conta, mesmo que a pagina
// recrie os callbacks a cada render; eles leem a versao mais recente via ref.
interface HandlersLinha {
  onToggleSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRegistrarPagamento: () => void;
  onSolicitarAprovacao: () => void;
  onPagarViaPix: () => void;
}

type CallbacksLinha = Pick<
  ContasPagarListProps,
  | 'toggleSelect'
  | 'onEdit'
  | 'onDelete'
  | 'onRegistrarPagamento'
  | 'onSolicitarAprovacao'
  | 'onPagarViaPix'
>;

const SEM_HISTORICO: SolicitacaoAprovacao[] = [];
const ALTURA_LINHA = 100;
const TOTAL_COLUNAS = 9;

function useHandlersPorId(contas: ContaPagar[], callbacks: CallbacksLinha) {
  const atual = useRef({ contas, ...callbacks });
  useEffect(() => {
    atual.current = { contas, ...callbacks };
  });
  const [cache] = useState(() => new Map<string, HandlersLinha>());
  return (id: string): HandlersLinha => {
    let handlers = cache.get(id);
    if (!handlers) {
      const comConta = (fn: (conta: ContaPagar) => void) => {
        const conta = atual.current.contas.find((c) => c.id === id);
        if (conta) fn(conta);
      };
      handlers = {
        onToggleSelect: () => atual.current.toggleSelect(id),
        onEdit: () => comConta(atual.current.onEdit),
        onDelete: () => comConta(atual.current.onDelete),
        onRegistrarPagamento: () => comConta(atual.current.onRegistrarPagamento),
        onSolicitarAprovacao: () => comConta(atual.current.onSolicitarAprovacao),
        onPagarViaPix: () => comConta(atual.current.onPagarViaPix),
      };
      cache.set(id, handlers);
    }
    return handlers;
  };
}

interface LinhaProps {
  conta: ContaPagar;
  handlers: HandlersLinha;
  isSelected: boolean;
  approvalStatus: ApprovalStatus;
  historico: SolicitacaoAprovacao[];
  profilesMap: Map<string, Profile>;
  valorMinimoAprovacao: number;
}

// Linha em escopo de modulo: o tipo do componente nao muda a cada render, entao
// o React nao remonta as linhas visiveis.
function LinhaContaPagar({
  conta,
  handlers,
  isSelected,
  approvalStatus,
  historico,
  profilesMap,
  valorMinimoAprovacao,
}: LinhaProps) {
  return (
    <ContasPagarTableRow
      conta={conta}
      isSelected={isSelected}
      onToggleSelect={handlers.onToggleSelect}
      onEdit={handlers.onEdit}
      onDelete={handlers.onDelete}
      onRegistrarPagamento={handlers.onRegistrarPagamento}
      onSolicitarAprovacao={handlers.onSolicitarAprovacao}
      onPagarViaPix={handlers.onPagarViaPix}
      estaAprovado={approvalStatus.estaAprovado}
      temSolicitacaoPendente={approvalStatus.temSolicitacaoPendente}
      foiRejeitado={approvalStatus.foiRejeitado}
      aguardandoSolicitacao={approvalStatus.aguardandoSolicitacao}
      historico={historico}
      profilesMap={profilesMap}
      valorMinimoAprovacao={valorMinimoAprovacao}
    />
  );
}

export const ContasPagarList: React.FC<ContasPagarListProps> = ({
  contas,
  isLoading,
  isError,
  error,
  onRetry,
  isAllSelected,
  selectAll,
  isSelected,
  toggleSelect,
  onEdit,
  onDelete,
  onRegistrarPagamento,
  onSolicitarAprovacao,
  onPagarViaPix,
  getApprovalStatus,
  historicoAprovacaoPorConta,
  profilesMap,
  valorMinimoAprovacao,
}) => {
  const handlersPorId = useHandlersPorId(contas, {
    toggleSelect,
    onEdit,
    onDelete,
    onRegistrarPagamento,
    onSolicitarAprovacao,
    onPagarViaPix,
  });
  const { parentRef, virtualizer, enabled } = useVirtualRows({
    count: contas.length,
    estimateSize: ALTURA_LINHA,
  });

  if (isLoading) {
    return (
      <div className="p-12 text-center text-muted-foreground animate-pulse">
        Carregando inteligência financeira...
      </div>
    );
  }

  if (isError) {
    const message = error instanceof Error ? error.message : undefined;
    return (
      <div className="h-[400px] flex flex-col items-center justify-center space-y-4">
        <AlertTriangle className="h-12 w-12 text-destructive/40" />
        <div className="text-center space-y-1">
          <p className="text-sm text-destructive">Erro ao carregar contas a pagar</p>
          {message && <p className="text-xs text-muted-foreground">{message}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={() => onRetry?.()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (contas.length === 0) {
    return (
      <div className="h-[400px] flex flex-col items-center justify-center space-y-4">
        <Sparkles className="h-12 w-12 text-muted-foreground/20 animate-pulse" />
        <p className="text-sm text-t2">Nenhuma conta a pagar cadastrada</p>
      </div>
    );
  }

  const renderLinha = (conta: ContaPagar) => (
    <LinhaContaPagar
      key={conta.id}
      conta={conta}
      handlers={handlersPorId(conta.id)}
      isSelected={isSelected(conta.id)}
      approvalStatus={getApprovalStatus(conta)}
      historico={historicoAprovacaoPorConta.get(conta.id) ?? SEM_HISTORICO}
      profilesMap={profilesMap}
      valorMinimoAprovacao={valorMinimoAprovacao}
    />
  );

  const itens = enabled ? virtualizer.getVirtualItems() : [];
  const paddingTop = itens.length > 0 ? itens[0].start : 0;
  const paddingBottom =
    itens.length > 0 ? virtualizer.getTotalSize() - itens[itens.length - 1].end : 0;

  // Uma unica <table>: cabecalho fixo (sticky) e <tbody> virtualizado com
  // linhas de espacamento, no lugar de uma <Table> por linha.
  return (
    <div
      ref={parentRef}
      className="w-full max-h-[800px] overflow-auto custom-scrollbar rounded-[1.5rem] border border-line bg-background/5"
    >
      <table className="w-full caption-bottom text-sm min-w-[1200px]">
        <TableHeader className="sticky top-0 z-10 bg-background">
          <tr className="bg-card/[0.02] border-b border-line">
            <th className="w-16 p-6 text-center">
              <Checkbox
                checked={isAllSelected}
                onChange={() => selectAll(!isAllSelected)}
                aria-label="Selecionar todos"
              />
            </th>
            <th className="w-[300px] p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-left">
              Supplier / Entity
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-left">
              Internal Reference
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-left">
              Gross Value
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-left">
              Maturity Horizon
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-left">
              Operational Unit
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-center">
              Governance
            </th>
            <th className="p-6 font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 text-center">
              Ledger Status
            </th>
            <th className="w-20 p-6"></th>
          </tr>
        </TableHeader>
        <TableBody>
          {enabled ? (
            <>
              {paddingTop > 0 && (
                <tr aria-hidden style={{ height: paddingTop }}>
                  <td colSpan={TOTAL_COLUNAS} />
                </tr>
              )}
              {itens.map((vi) => renderLinha(contas[vi.index]))}
              {paddingBottom > 0 && (
                <tr aria-hidden style={{ height: paddingBottom }}>
                  <td colSpan={TOTAL_COLUNAS} />
                </tr>
              )}
            </>
          ) : (
            contas.map(renderLinha)
          )}
        </TableBody>
      </table>
    </div>
  );
};
