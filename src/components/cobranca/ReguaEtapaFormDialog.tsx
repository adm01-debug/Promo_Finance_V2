import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  descreverOffset,
  offsetDoTexto,
  type ProblemaEtapa,
  type TemplateRegua,
} from '@/lib/cobranca/reguaEtapas';

export interface FormEtapa {
  /** `null` = etapa nova. */
  id: string | null;
  template_id: string;
  /** Texto do campo: pode estar vazio/inválido enquanto o usuário digita. */
  dias_offset: string;
  ordem: number;
  ativo: boolean;
}

interface ReguaEtapaFormDialogProps {
  form: FormEtapa | null;
  templates: readonly TemplateRegua[];
  erros: readonly ProblemaEtapa[];
  avisos: readonly ProblemaEtapa[];
  salvando: boolean;
  onChange: (form: FormEtapa) => void;
  onSalvar: () => void;
  onFechar: () => void;
}

/** Formulário de criação/edição de uma etapa (valida pelas funções puras de `reguaEtapas`). */
export function ReguaEtapaFormDialog({
  form,
  templates,
  erros,
  avisos,
  salvando,
  onChange,
  onSalvar,
  onFechar,
}: ReguaEtapaFormDialogProps) {
  const offset = form ? offsetDoTexto(form.dias_offset) : null;

  return (
    <Dialog open={!!form} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{form?.id ? 'Editar etapa' : 'Nova etapa'}</DialogTitle>
          <DialogDescription>
            Número negativo = dias antes do vencimento · 0 = no dia · positivo = dias depois.
          </DialogDescription>
        </DialogHeader>
        {form && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="etapa-offset">Dias em relação ao vencimento</Label>
              <Input
                id="etapa-offset"
                type="number"
                step={1}
                value={form.dias_offset}
                onChange={(e) => onChange({ ...form, dias_offset: e.target.value })}
              />
              {offset !== null && Number.isInteger(offset) && (
                <p className="text-xs text-muted-foreground">{descreverOffset(offset)}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="etapa-template">Template de mensagem</Label>
              <Select
                value={form.template_id}
                onValueChange={(v) => onChange({ ...form, template_id: v })}
              >
                <SelectTrigger id="etapa-template">
                  <SelectValue placeholder="Escolha o template" />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nome} · {t.canal}
                      {t.ativo ? '' : ' · inativo'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="etapa-ativa"
                checked={form.ativo}
                onCheckedChange={(ativo) => onChange({ ...form, ativo })}
              />
              <Label htmlFor="etapa-ativa">Etapa ativa</Label>
            </div>
            {erros.length > 0 && (
              <ul className="list-disc pl-4 text-sm text-destructive" role="alert">
                {erros.map((p) => (
                  <li key={p.codigo}>{p.mensagem}</li>
                ))}
              </ul>
            )}
            {avisos.length > 0 && (
              <ul className="list-disc pl-4 text-sm text-warning">
                {avisos.map((p) => (
                  <li key={p.codigo}>{p.mensagem}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button onClick={onSalvar} disabled={salvando || !form || erros.length > 0}>
            Salvar etapa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
