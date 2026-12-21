/**
 * Hook para Ações em Massa
 *
 * @module hooks/useBulkActions
 */

import { useState, useCallback, useMemo } from 'react';
import { notify } from '@/lib/notify';
import { Trash2, CheckCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

// Valid table names that can be used with Supabase
type ValidTableName =
  | 'contas_pagar'
  | 'contas_receber'
  | 'clientes'
  | 'fornecedores'
  | 'boletos'
  | 'notas_fiscais'
  | 'alertas'
  | 'empresas'
  | 'centros_custo';

/**
 * Status que significa "concluído" em cada tabela com coluna `status`.
 *
 * Os vocabulários divergem e são validados por CHECK no banco, então usar
 * 'pago' para todas corromperia dados: `contas_receber` grava 'recebido' e
 * `notas_fiscais` não tem estado de quitação.
 */
const STATUS_CONCLUIDO_TABELAS = {
  contas_pagar: 'pago',
  contas_receber: 'recebido',
  boletos: 'pago',
} as const satisfies Record<string, string>;

type TabelaComStatus = keyof typeof STATUS_CONCLUIDO_TABELAS;

/**
 * Tabelas de negócio: apagar de vez significa reescrever o histórico de
 * dinheiro. Nelas a ação de massa é arquivar (soft delete), nunca `DELETE`.
 */
const TABELAS_DE_NEGOCIO: ReadonlySet<ValidTableName> = new Set<ValidTableName>([
  'contas_pagar',
  'contas_receber',
  'boletos',
  'notas_fiscais',
  'clientes',
  'fornecedores',
]);

/** `alertas` não usa `status` para conclusão: marca a coluna booleana `lido`. */
const PATCH_CONCLUIDO_TABELAS: Partial<Record<ValidTableName, Record<string, unknown>>> = {
  ...Object.fromEntries(
    Object.entries(STATUS_CONCLUIDO_TABELAS).map(([t, status]) => [t, { status }])
  ),
  alertas: { lido: true, status: 'lido' },
} as Partial<Record<ValidTableName, Record<string, unknown>>>;

export interface BulkAction<T> {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  confirm?: {
    title: string;
    description: string;
  };
  handler: (items: T[]) => Promise<void>;
}

interface UseBulkActionsOptions<T> {
  items: T[];
  getItemId: (item: T) => string;
  tableName?: ValidTableName;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
  successMessage?: string;
  errorMessage?: string;
}

export interface ExecuteBulkActionOptions {
  showProgress?: boolean;
  continueOnError?: boolean;
  /** Subconjunto da seleção a processar (padrão: toda a seleção). */
  ids?: ReadonlyArray<string>;
  /** Texto acrescentado à descrição do toast final (ex.: itens pulados pelo chamador). */
  resumoExtra?: string;
}

export interface UseBulkActionsResult<T> {
  // Selection state
  selectedIds: Set<string>;
  selectionCount: number;
  isSelected: (id: string) => boolean;
  isAllSelected: boolean;

  // Selection actions
  select: (id: string) => void;
  deselect: (id: string) => void;
  toggle: (id: string) => void;
  selectAll: () => void;
  deselectAll: () => void;

  // Execution
  execute: (action: BulkAction<T>) => Promise<void>;
  isExecuting: boolean;

  // Default actions
  defaultActions: BulkAction<T>[];

  // Aliases for backwards compatibility
  selectedCount: number;
  isProcessing: boolean;
  progress: number;
  isSomeSelected: boolean;
  toggleSelect: (id: string) => void;
  clearSelection: () => void;
  executeBulkAction: (
    action: (id: string) => Promise<void>,
    options?: ExecuteBulkActionOptions
  ) => Promise<void>;
}

export function useBulkActions<T extends { id: string }>({
  items,
  getItemId,
  tableName,
  onSuccess,
  onError,
  successMessage = 'Ação executada com sucesso',
  errorMessage = 'Erro ao executar ação',
}: UseBulkActionsOptions<T>): UseBulkActionsResult<T> {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState(0);

  // Selection count
  const selectionCount = selectedIds.size;

  // Check if an item is selected
  const isSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds]);

  // Check if all items are selected
  const isAllSelected = useMemo(() => {
    if (items.length === 0) return false;
    return items.every((item) => selectedIds.has(getItemId(item)));
  }, [items, selectedIds, getItemId]);

  // Check if some items are selected
  const isSomeSelected = useMemo(() => {
    return selectedIds.size > 0 && !isAllSelected;
  }, [selectedIds.size, isAllSelected]);

  // Select an item
  const select = useCallback((id: string) => {
    setSelectedIds((prev) => new Set([...prev, id]));
  }, []);

  // Deselect an item
  const deselect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Toggle selection
  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Select all items
  const selectAll = useCallback(() => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map(getItemId)));
    }
  }, [items, getItemId, isAllSelected]);

  // Deselect all items
  const deselectAll = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  // Execute a bulk action
  const execute = useCallback(
    async (action: BulkAction<T>) => {
      const selectedItems = items.filter((item) => selectedIds.has(getItemId(item)));
      if (selectedItems.length === 0) return;

      setIsExecuting(true);
      setProgress(0);

      try {
        await action.handler(selectedItems);
        setSelectedIds(new Set());
        notify.ok(successMessage, { description: `${selectedItems.length} item(s) processado(s)` });
        onSuccess?.();
      } catch (error: unknown) {
        notify.err(errorMessage, {
          description: error instanceof Error ? error.message : 'Erro desconhecido',
        });
        onError?.(error instanceof Error ? error : new Error('Unknown error'));
      } finally {
        setIsExecuting(false);
        setProgress(100);
      }
    },
    [items, selectedIds, getItemId, successMessage, errorMessage, onSuccess, onError]
  );

  // Execute bulk action with progress (backwards compatible)
  const executeBulkAction = useCallback(
    async (action: (id: string) => Promise<void>, options?: ExecuteBulkActionOptions) => {
      const selectedIdsList = options?.ids
        ? options.ids.filter((id) => selectedIds.has(id))
        : Array.from(selectedIds);
      if (selectedIdsList.length === 0) return;

      setIsExecuting(true);
      setProgress(0);

      let completed = 0;
      const total = selectedIdsList.length;
      const falharam = new Set<string>();

      try {
        for (const id of selectedIdsList) {
          try {
            await action(id);
            completed++;
          } catch (itemError) {
            // Sem continueOnError o erro sobe e interrompe o lote no 1º item.
            // Com ele, itens já gravados ficam válidos e as falhas são
            // reportadas — evita o lote "meio aplicado" sem aviso.
            if (!options?.continueOnError) throw itemError;
            falharam.add(id);
          }
          if (options?.showProgress) {
            setProgress(Math.round(((completed + falharam.size) / total) * 100));
          }
        }
        setSelectedIds(new Set());
        const description =
          (falharam.size
            ? `${completed} de ${total} item(s) processado(s); ${falharam.size} falharam (conflito de versão ou erro). Recarregue e tente de novo.`
            : `${total} item(s) processado(s)`) +
          (options?.resumoExtra ? ` — ${options.resumoExtra}` : '');
        if (falharam.size) notify.err(errorMessage, { description });
        else notify.ok(successMessage, { description });
        onSuccess?.();
      } catch (error: unknown) {
        notify.err(errorMessage, {
          description: error instanceof Error ? error.message : 'Erro desconhecido',
        });
        onError?.(error instanceof Error ? error : new Error('Unknown error'));
      } finally {
        setIsExecuting(false);
      }
    },
    [selectedIds, successMessage, errorMessage, onSuccess, onError]
  );

  // Default actions
  const defaultActions: BulkAction<T>[] = useMemo(() => {
    if (!tableName) return [];

    // FIN-16 (auditoria de saida de informacao): sem acao de exclusao em massa.
    // O handler antigo fazia delete().in('id', ids) real — bastava uma tela
    // passar `tableName` para ligar apagamento em lote de dado de negocio.
    // Acoes em massa existentes (pagar/receber/cancelar/conciliar/marcar como
    // concluido) sao mudanca de status e continuam.
    // Tabela fora de TABELAS_DE_NEGOCIO nao tem `deleted_at` para arquivar e
    // nao pode apagar em massa (FIN-16): fica sem acao destrutiva, mas mantem
    // as acoes de status.
    const podeArquivar = TABELAS_DE_NEGOCIO.has(tableName);

    return [
      ...(podeArquivar
        ? [
            {
              id: 'delete',
              label: 'Arquivar',
              icon: Trash2,
              variant: 'destructive' as const,
              confirm: {
                title: 'Confirmar arquivamento',
<<<<<<< HEAD
                description: `Deseja arquivar ${selectionCount} item(s) selecionado(s)? Eles saem da lista, mas o histórico é preservado.`,
=======
                description: `Deseja arquivar ${selectionCount} item(s) selecionado(s)? Eles saem da lista, mas o hist?rico ? preservado.`,
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
              },
              handler: async (selectedItems: T[]) => {
                // FIN-16: so tabela de negocio chega aqui, e apenas arquivando.
                // O delete() em lote saiu -- bastava uma tela passar `tableName`
                // para apagar dado de negocio sem volta.
                const ids = selectedItems.map(getItemId);
                // O filtro `is('deleted_at', null)` impede reagir sobre item ja
                // arquivado -- sem ele o segundo clique reescreveria a data de
                // arquivamento e a trilha perderia a data original.
                const { error } = await supabase
                  .from(tableName)
                  .update({ deleted_at: new Date().toISOString() } as never)
                  .in('id', ids)
                  .is('deleted_at', null);
                if (error) throw error;
                // Arquivar some da lista: sem rastro na auditoria, o item
                // reapareceria restauravel sem quem nem quando.
                await Promise.all(
                  ids.map((id) =>
                    supabase
                      .rpc('log_audit', {
                        p_action: 'UPDATE',
                        p_table_name: tableName,
                        p_record_id: id,
                        p_old_data: null,
                        p_new_data: { deleted_at: new Date().toISOString() } as never,
                        p_details: 'Arquivamento em massa (soft delete)',
                      })
                      .then(
                        () => undefined,
                        () => undefined
                      )
                  )
                );
              },
            } satisfies BulkAction<T>,
          ]
        : []),
      {
        id: 'mark-done',
        label: tableName === 'alertas' ? 'Marcar como Lido' : 'Marcar como Concluído',
        icon: CheckCircle,
        variant: 'default' as const,
        handler: async (selectedItems: T[]) => {
          const patch = PATCH_CONCLUIDO_TABELAS[tableName!];
          if (!patch) throw new Error(`Tabela ${tableName} não tem status de conclusão`);
          const ids = selectedItems.map(getItemId);
          const { error } = await supabase
            .from(tableName as TabelaComStatus)
            .update(patch as never)
            .in('id', ids);
          if (error) throw error;
        },
      },
    ];
  }, [tableName, getItemId]);

  return {
    // Selection state
    selectedIds,
    selectionCount,
    isSelected,
    isAllSelected,

    // Selection actions
    select,
    deselect,
    toggle,
    selectAll,
    deselectAll,

    // Execution
    execute,
    isExecuting,

    // Default actions
    defaultActions,

    // Backwards compatibility aliases
    selectedCount: selectionCount,
    isProcessing: isExecuting,
    progress,
    isSomeSelected,
    toggleSelect: toggle,
    clearSelection: deselectAll,
    executeBulkAction,
  };
}

export default useBulkActions;
