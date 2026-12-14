import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, X } from 'lucide-react';
import { supabaseDyn as supabase } from '@/lib/supabase-dynamic';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { ROTULO_STATUS } from './ElisaoFiscalTab.columns';
import type { AuditoriaLogElisao } from './ElisaoFiscalTab.types';

interface Props {
  ncm: string | null;
  empresaId: string;
  logs: AuditoriaLogElisao[];
  onOpenChange: (open: boolean) => void;
}

export function ValidarNotasDialog({ ncm, empresaId, logs, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const notas = useMemo(() => (ncm ? logs.filter((l) => l.ncm === ncm) : []), [logs, ncm]);

  const decidir = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'aprovado' | 'rejeitado' }) => {
      const { error } = await supabase
        .from('elisao_creditos_auditoria')
        .update({ status_aprovacao: status, data_aprovacao: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_d, variavel) => {
      toast.success(variavel.status === 'aprovado' ? 'Nota aprovada' : 'Nota rejeitada');
      queryClient.invalidateQueries({ queryKey: ['elisao_auditoria', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!ncm} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Validar Notas — NCM {ncm}</DialogTitle>
          <DialogDescription>
            Revise as notas auditadas deste NCM e aprove ou rejeite o crédito apurado.
          </DialogDescription>
        </DialogHeader>

        {notas.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            Nenhuma nota auditada encontrada para este NCM.
          </p>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nota</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Crédito</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notas.map((nota) => (
                  <TableRow key={nota.id}>
                    <TableCell className="font-mono text-[11px]">
                      {nota.nota_fiscal_id?.slice(0, 8) ?? '-'}
                    </TableCell>
                    <TableCell className="text-xs">{formatDate(nota.created_at)}</TableCell>
                    <TableCell className="text-xs font-bold text-emerald-600">
                      {formatCurrency(nota.valor_credito_calculado)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {ROTULO_STATUS[nota.status_aprovacao ?? 'pendente'] ?? 'Pendente'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] gap-1 text-emerald-700"
                          aria-label={`Aprovar nota ${nota.nota_fiscal_id}`}
                          disabled={nota.status_aprovacao === 'aprovado' || decidir.isPending}
                          onClick={() => decidir.mutate({ id: nota.id, status: 'aprovado' })}
                        >
                          {decidir.isPending ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Check className="h-3 w-3" />
                          )}
                          Aprovar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] gap-1 text-rose-700"
                          aria-label={`Rejeitar nota ${nota.nota_fiscal_id}`}
                          disabled={nota.status_aprovacao === 'rejeitado' || decidir.isPending}
                          onClick={() => decidir.mutate({ id: nota.id, status: 'rejeitado' })}
                        >
                          <X className="h-3 w-3" />
                          Rejeitar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
