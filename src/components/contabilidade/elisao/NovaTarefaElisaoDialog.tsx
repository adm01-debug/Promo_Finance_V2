import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { supabaseDyn as supabase } from '@/lib/supabase-dynamic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

const TIPOS_OPORTUNIDADE = [
  { value: 'credito_tributario', label: 'Crédito Tributário' },
  { value: 'regime_tributario', label: 'Regime Tributário' },
  { value: 'recuperacao_icms', label: 'Recuperação de ICMS' },
  { value: 'revisao_folha', label: 'Revisão de Folha' },
] as const;

const CHECKLIST_PADRAO = [
  'Levantar notas fiscais do período',
  'Conferir CST/NCM das notas',
  'Protocolar pedido de restituição',
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresaId: string;
}

export function NovaTarefaElisaoDialog({ open, onOpenChange, empresaId }: Props) {
  const queryClient = useQueryClient();
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [tipo, setTipo] = useState<string>('credito_tributario');
  const [valor, setValor] = useState('');
  const [prazo, setPrazo] = useState('');

  const criar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('elisao_tarefas_acionaveis').insert({
        empresa_id: empresaId,
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        tipo_oportunidade: tipo,
        valor_envolvido: valor ? Number(valor) : null,
        prazo: prazo || null,
        status: 'pendente',
        checklist: CHECKLIST_PADRAO.map((texto) => ({ texto, done: false })),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Tarefa criada na régua de acionáveis');
      queryClient.invalidateQueries({ queryKey: ['elisao_tarefas', empresaId] });
      setTitulo('');
      setDescricao('');
      setValor('');
      setPrazo('');
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova Tarefa de Recuperação</DialogTitle>
          <DialogDescription>
            Cria um acionável com checklist padrão para acompanhar a recuperação.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tarefa-titulo">Título</Label>
            <Input
              id="tarefa-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Recuperar crédito de ICMS-ST"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tarefa-descricao">Descrição</Label>
            <Input
              id="tarefa-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="O que precisa ser feito"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tarefa-tipo">Tipo</Label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger id="tarefa-tipo" aria-label="Tipo de oportunidade">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_OPORTUNIDADE.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tarefa-valor">Valor envolvido (R$)</Label>
              <Input
                id="tarefa-valor"
                type="number"
                min="0"
                step="0.01"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tarefa-prazo">Prazo</Label>
            <Input
              id="tarefa-prazo"
              type="date"
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => criar.mutate()}
            disabled={!titulo.trim() || criar.isPending}
            className="gap-2"
          >
            {criar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Criar Tarefa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
