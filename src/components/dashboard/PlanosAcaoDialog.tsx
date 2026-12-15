import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PlanoAcao } from '@/hooks/useInteligenciaOperacional';

export type NovoPlanoAcao = Pick<
  PlanoAcao,
  'titulo' | 'descricao' | 'prioridade' | 'prazo' | 'responsavel'
>;

const FORM_VAZIO: NovoPlanoAcao = {
  titulo: '',
  descricao: '',
  prioridade: 'media',
  prazo: null,
  responsavel: '',
};

interface PlanosAcaoDialogProps {
  open: boolean;
  onOpenChange: (aberto: boolean) => void;
  onCriar: (plano: NovoPlanoAcao) => void;
  isPending: boolean;
}

export function PlanosAcaoDialog({
  open,
  onOpenChange,
  onCriar,
  isPending,
}: PlanosAcaoDialogProps) {
  const [form, setForm] = useState<NovoPlanoAcao>(FORM_VAZIO);

  const handleCriar = () => {
    if (!form.titulo.trim()) {
      toast.error('Informe o título do plano de ação.');
      return;
    }
    onCriar({
      titulo: form.titulo.trim(),
      descricao: form.descricao?.trim() || null,
      prioridade: form.prioridade,
      prazo: form.prazo || null,
      responsavel: form.responsavel?.trim() || null,
    });
    setForm(FORM_VAZIO);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>Novo plano de ação</DialogTitle>
          <DialogDescription>
            Registre uma iniciativa estratégica e acompanhe o progresso dela.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="plano-titulo">Título *</Label>
            <Input
              id="plano-titulo"
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              placeholder="Ex.: Reduzir inadimplência em 15%"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plano-descricao">Descrição</Label>
            <Textarea
              id="plano-descricao"
              rows={3}
              value={form.descricao ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
              placeholder="Como o plano será executado"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="plano-prioridade">Prioridade</Label>
              <Select
                value={form.prioridade}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, prioridade: v as PlanoAcao['prioridade'] }))
                }
              >
                <SelectTrigger id="plano-prioridade">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="baixa">Baixa</SelectItem>
                  <SelectItem value="media">Média</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="critica">Crítica</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plano-prazo">Prazo</Label>
              <Input
                id="plano-prazo"
                type="date"
                value={form.prazo ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, prazo: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plano-responsavel">Responsável</Label>
            <Input
              id="plano-responsavel"
              value={form.responsavel ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, responsavel: e.target.value }))}
              placeholder="Quem conduz o plano"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleCriar} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Criar plano
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
