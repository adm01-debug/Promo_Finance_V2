import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/hooks/useAuth';
import { useListaNotasFiscaisOCR, type NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';
import { useExcluirNotaFiscalOCR } from '@/hooks/useNotasFiscaisOCRGestao';
import { NotaFiscalOCRDetalhe } from './NotaFiscalOCRDetalhe';
import {
  fmtBRL,
  fmtData,
  mensagemDeErro,
  resumoNota,
  statusLabel,
  statusVariant,
} from './nfOcr.utils';

interface Props {
  empresaId?: string;
}

export function NotasFiscaisOCRLista({ empresaId }: Props) {
  const lista = useListaNotasFiscaisOCR(empresaId);
  const excluir = useExcluirNotaFiscalOCR();
  const { hasRole } = useAuth();
  // Espelha a RLS: UPDATE = admin/financeiro/operacional; DELETE = só admin.
  const podeEditar = hasRole(['admin', 'financeiro', 'operacional']);
  const podeExcluir = hasRole(['admin']);
  const [selecionada, setSelecionada] = useState<NotaFiscalOCR | null>(null);
  const [aExcluir, setAExcluir] = useState<NotaFiscalOCR | null>(null);

  const confirmarExclusao = async () => {
    if (!aExcluir) return;
    try {
      await excluir.mutateAsync({ id: aExcluir.id, empresaId: aExcluir.empresa_id });
      setAExcluir(null);
    } catch {
      // o toast de erro é disparado pelo onError da mutation
      setAExcluir(null);
    }
  };

  const notas = lista.data ?? [];

  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-2">Últimas processadas</p>
      {!empresaId ? (
        <p className="text-xs text-muted-foreground">Selecione uma empresa para ver as notas.</p>
      ) : lista.isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : lista.isError ? (
        <div role="alert" className="flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="h-4 w-4" />
          Não foi possível carregar as notas fiscais.
          <Button size="sm" variant="outline" onClick={() => void lista.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : notas.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma NF processada ainda.</p>
      ) : (
        <ul className="space-y-1 max-h-72 overflow-y-auto">
          {notas.map((nf) => {
            const r = resumoNota(nf);
            return (
              <li key={nf.id}>
                <button
                  type="button"
                  onClick={() => setSelecionada(nf)}
                  className="w-full text-left flex items-center justify-between gap-2 text-xs p-2 rounded bg-muted/20 hover:bg-muted/40 transition-colors"
                  aria-label={`Ver detalhes da NF ${r.numero ?? nf.arquivo_nome ?? nf.id}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.numero ? `NF ${r.numero}` : (nf.arquivo_nome ?? 'NF sem número')}
                      {r.emitenteNome && ` · ${r.emitenteNome}`}
                    </span>
                    <span className="block text-muted-foreground">
                      {fmtData(r.dataEmissao ?? nf.created_at.slice(0, 10))} ·{' '}
                      {fmtBRL(r.valorTotal)}
                    </span>
                    {nf.status === 'erro' && mensagemDeErro(nf) && (
                      <span className="block truncate text-destructive">
                        {mensagemDeErro(nf)}
                      </span>
                    )}
                  </span>
                  <Badge variant={statusVariant(nf.status)} className="text-xs shrink-0">
                    {nf.status === 'erro' && <AlertCircle className="h-3 w-3 mr-1" />}
                    {statusLabel(nf.status)}
                  </Badge>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <NotaFiscalOCRDetalhe
        nf={selecionada}
        onClose={() => setSelecionada(null)}
        podeEditar={podeEditar}
        podeExcluir={podeExcluir}
        // fecha o detalhe antes: o modal do Radix bloquearia cliques no diálogo de confirmação
        onExcluir={(nf) => {
          setSelecionada(null);
          setAExcluir(nf);
        }}
      />
      <ConfirmDialog
        open={!!aExcluir}
        onOpenChange={(open) => !open && setAExcluir(null)}
        title="Excluir nota fiscal"
        description={`Excluir a NF ${aExcluir ? (resumoNota(aExcluir).numero ?? aExcluir.arquivo_nome ?? '') : ''}? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        variant="danger"
        isLoading={excluir.isPending}
        onConfirm={confirmarExclusao}
      />
    </div>
  );
}
