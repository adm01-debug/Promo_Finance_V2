import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { supabaseDyn as supabase } from '@/lib/supabase-dynamic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import type { TarefaElisao, ItemChecklistElisao } from './ElisaoFiscalTab.types';

const STATUS_TAREFA = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'concluida', label: 'Concluída' },
] as const;

interface Props {
  tarefa: TarefaElisao | null;
  empresaId: string;
  onOpenChange: (open: boolean) => void;
}

export function GerenciarTarefaElisaoDialog({ tarefa, empresaId, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<string>('pendente');
  const [itens, setItens] = useState<ItemChecklistElisao[]>([]);
  const [novoItem, setNovoItem] = useState('');

  useEffect(() => {
    if (!tarefa) return;
    setStatus(tarefa.status || 'pendente');
    setItens(Array.isArray(tarefa.checklist) ? tarefa.checklist : []);
    setNovoItem('');
  }, [tarefa]);

  const salvar = useMutation({
    mutationFn: async () => {
      if (!tarefa) return;
      const { error } = await supabase
        .from('elisao_tarefas_acionaveis')
        .update({ status, checklist: itens })
        .eq('id', tarefa.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Tarefa atualizada');
      queryClient.invalidateQueries({ queryKey: ['elisao_tarefas', empresaId] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternar = (indice: number) =>
    setItens((atual) =>
      atual.map((item, i) => (i === indice ? { ...item, done: !item.done } : item))
    );

  const adicionar = () => {
    const texto = novoItem.trim();
    if (!texto) return;
    setItens((atual) => [...atual, { texto, done: false }]);
    setNovoItem('');
  };

  return (
    <Dialog open={!!tarefa} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{tarefa?.titulo || 'Gerenciar tarefa'}</DialogTitle>
          <DialogDescription>Atualize o andamento e o checklist de execução.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tarefa-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="tarefa-status" aria-label="Status da tarefa">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_TAREFA.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="tarefa-novo-item">Checklist</Label>
              <Badge variant="outline" className="text-[10px]">
                {itens.filter((i) => i.done).length}/{itens.length}
              </Badge>
            </div>

            {itens.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Nenhum item no checklist. Adicione o primeiro passo abaixo.
              </p>
            ) : (
              <ul className="space-y-1">
                {itens.map((item, indice) => (
                  <li key={`${item.texto || 'item'}-${indice}`} className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      aria-label={`Marcar "${item.texto}" como ${item.done ? 'pendente' : 'concluído'}`}
                      onClick={() => alternar(indice)}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 ${item.done ? 'text-emerald-600' : 'text-muted-foreground/40'}`}
                      />
                    </Button>
                    <span
                      className={`flex-1 text-xs ${item.done ? 'line-through text-muted-foreground' : ''}`}
                    >
                      {item.texto}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      aria-label={`Remover "${item.texto}"`}
                      onClick={() => setItens((atual) => atual.filter((_, i) => i !== indice))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <Input
                id="tarefa-novo-item"
                value={novoItem}
                onChange={(e) => setNovoItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    adicionar();
                  }
                }}
                placeholder="Novo item do checklist"
                aria-label="Novo item do checklist"
              />
              <Button type="button" variant="outline" onClick={adicionar} className="gap-1">
                <Plus className="h-4 w-4" /> Incluir
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => salvar.mutate()} disabled={salvar.isPending} className="gap-2">
            {salvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
