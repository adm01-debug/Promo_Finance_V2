// Botão "Salvar projeção": grava o resultado do cálculo atual para a empresa ativa.
import { useState, type FormEvent } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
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
import { useProjecoesReformaSalvas } from '@/hooks/useProjecoesReformaSalvas';
import type { ParametrosProjecao } from '@/lib/tributario/projecao-reforma';
import {
  parametrosProjecaoSchema,
  rotuloProjecaoSchema,
} from '@/lib/tributario/projecao-reforma-salva';

interface Props {
  empresaId: string | null | undefined;
  params: ParametrosProjecao;
}

export function SalvarProjecaoButton({ empresaId, params }: Props) {
  const { salvar } = useProjecoesReformaSalvas(empresaId);
  const [aberto, setAberto] = useState(false);
  const [rotulo, setRotulo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const abrir = () => {
    const p = parametrosProjecaoSchema.safeParse(params);
    if (!p.success) {
      toast.error(p.error.issues[0]?.message ?? 'Parâmetros inválidos para salvar.');
      return;
    }
    setRotulo('');
    setErro(null);
    setAberto(true);
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const r = rotuloProjecaoSchema.safeParse(rotulo);
    if (!r.success) {
      setErro(r.error.issues[0]?.message ?? 'Nome inválido.');
      return;
    }
    setErro(null);
    salvar.mutate(
      { rotulo: r.data, params },
      {
        onSuccess: () => {
          toast.success('Projeção salva.');
          setAberto(false);
        },
        onError: (err) => toast.error(`Não foi possível salvar a projeção: ${err.message}`),
      }
    );
  };

  return (
    <>
      <Button type="button" onClick={abrir} disabled={!empresaId}>
        <Save className="mr-2 h-4 w-4" />
        Salvar projeção
      </Button>
      <Dialog open={aberto} onOpenChange={(o) => !salvar.isPending && setAberto(o)}>
        <DialogContent>
          <form onSubmit={enviar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Salvar projeção</DialogTitle>
              <DialogDescription>
                Grava o cálculo atual (2026-2033) para a empresa ativa, com os parâmetros usados.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="rotulo-projecao">Nome da projeção</Label>
              <Input
                id="rotulo-projecao"
                value={rotulo}
                maxLength={80}
                onChange={(e) => setRotulo(e.target.value)}
                placeholder="Ex.: Cenário base 2026"
                aria-invalid={!!erro}
              />
              {erro && (
                <p role="alert" className="text-sm text-destructive">
                  {erro}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAberto(false)}
                disabled={salvar.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvar.isPending}>
                {salvar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
