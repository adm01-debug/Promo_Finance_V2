import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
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
  ipWhitelistFormSchema,
  type IpWhitelistFormData,
  type IpWhitelistFormInput,
} from '@/lib/ip-whitelist-schema';

interface Props {
  open: boolean;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (dados: IpWhitelistFormData) => void;
}

type Campo = keyof IpWhitelistFormInput;

const VAZIO: IpWhitelistFormInput = { ip_address: '', cidr_range: '', description: '' };

export function IpWhitelistDialog({ open, isSubmitting, onOpenChange, onSubmit }: Props) {
  const [form, setForm] = useState<IpWhitelistFormInput>(VAZIO);
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});

  const alterar = (nome: Campo, valor: string) => setForm((atual) => ({ ...atual, [nome]: valor }));

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const resultado = ipWhitelistFormSchema.safeParse(form);
    if (!resultado.success) {
      const novos: Partial<Record<Campo, string>> = {};
      for (const issue of resultado.error.issues) {
        const chave = issue.path[0] as Campo;
        novos[chave] ??= issue.message;
      }
      setErros(novos);
      return;
    }
    setErros({});
    onSubmit(resultado.data);
  };

  const mudarAberto = (aberto: boolean) => {
    if (!aberto) {
      setForm(VAZIO);
      setErros({});
    }
    onOpenChange(aberto);
  };

  return (
    <Dialog open={open} onOpenChange={mudarAberto}>
      <DialogContent>
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Adicionar IP permitido</DialogTitle>
            <DialogDescription>
              Informe o IP (IPv4 ou IPv6) e, se quiser cobrir uma faixa, o CIDR correspondente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="ipw-ip">Endereço IP</Label>
            <Input
              id="ipw-ip"
              placeholder="Ex.: 203.0.113.10"
              value={form.ip_address}
              onChange={(e) => alterar('ip_address', e.target.value)}
              aria-invalid={!!erros.ip_address}
            />
            {erros.ip_address && <p className="text-sm text-destructive">{erros.ip_address}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ipw-cidr">Faixa CIDR (opcional)</Label>
            <Input
              id="ipw-cidr"
              placeholder="Ex.: 203.0.113.0/24"
              value={form.cidr_range}
              onChange={(e) => alterar('cidr_range', e.target.value)}
              aria-invalid={!!erros.cidr_range}
            />
            {erros.cidr_range && <p className="text-sm text-destructive">{erros.cidr_range}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ipw-desc">Descrição</Label>
            <Input
              id="ipw-desc"
              placeholder="Ex.: Escritório São Paulo"
              value={form.description}
              onChange={(e) => alterar('description', e.target.value)}
              aria-invalid={!!erros.description}
            />
            {erros.description && <p className="text-sm text-destructive">{erros.description}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => mudarAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Adicionar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
