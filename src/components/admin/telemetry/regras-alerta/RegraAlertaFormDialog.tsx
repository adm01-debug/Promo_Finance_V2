import { useEffect, useState } from 'react';
import { toast } from 'sonner';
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
import { Textarea } from '@/components/ui/textarea';
import { useSalvarRegraAlerta } from '@/hooks/useRegrasAlerta';
import {
  CANAIS,
  FORM_VAZIO,
  ROTULO_CANAL,
  ROTULO_TIPO,
  TIPOS_ALERTA,
  formDaRegra,
  validarRegra,
  type ErrosRegra,
  type RegraAlerta,
  type RegraAlertaForm,
} from './regraAlertaModel';

type CampoLista = {
  flag: keyof RegraAlertaForm;
  campo: keyof RegraAlertaForm;
  rotulo: string;
  ajuda: string;
};

const DESTINOS: ReadonlyArray<CampoLista> = [
  {
    flag: 'notify_whatsapp',
    campo: 'whatsapp_numbers',
    rotulo: 'WhatsApp',
    ajuda: 'Números com DDD, um por linha',
  },
  {
    flag: 'notify_email',
    campo: 'email_addresses',
    rotulo: 'E-mail',
    ajuda: 'Um endereço por linha',
  },
  { flag: 'notify_slack', campo: 'slack_channels', rotulo: 'Slack', ajuda: 'Um canal por linha' },
  {
    flag: 'notify_sms',
    campo: 'sms_numbers',
    rotulo: 'SMS',
    ajuda: 'Números com DDD, um por linha',
  },
  {
    flag: 'notify_bitrix24_task',
    campo: 'bitrix24_user_ids',
    rotulo: 'Tarefa no Bitrix24',
    ajuda: 'IDs numéricos de usuário, um por linha',
  },
];

interface Props {
  open: boolean;
  regra: RegraAlerta | null;
  onOpenChange: (open: boolean) => void;
}

export function RegraAlertaFormDialog({ open, regra, onOpenChange }: Props) {
  const [form, setForm] = useState<RegraAlertaForm>(FORM_VAZIO);
  const [erros, setErros] = useState<ErrosRegra>({});
  const salvar = useSalvarRegraAlerta();

  useEffect(() => {
    if (open) {
      setForm(regra ? formDaRegra(regra) : FORM_VAZIO);
      setErros({});
    }
  }, [open, regra]);

  const set = <K extends keyof RegraAlertaForm>(k: K, v: RegraAlertaForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = validarRegra(form);
    if ('erros' in r) {
      setErros(r.erros);
      return;
    }
    setErros({});
    salvar.mutate(
      { id: regra?.id ?? null, payload: r.payload },
      {
        onSuccess: () => {
          toast.success(regra ? 'Regra atualizada' : 'Regra criada');
          onOpenChange(false);
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const erro = (campo: keyof RegraAlertaForm) =>
    erros[campo] ? (
      <p role="alert" className="text-xs text-destructive">
        {erros[campo]}
      </p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{regra ? 'Editar regra de alerta' : 'Nova regra de alerta'}</DialogTitle>
          <DialogDescription>
            Define quando e para quem o alerta é enviado nesta empresa.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="regra-nome">Nome</Label>
            <Input
              id="regra-nome"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Ex.: Entrega atrasada para o financeiro"
            />
            {erro('name')}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="regra-tipo">Tipo de alerta</Label>
              <Select
                value={form.alert_type}
                onValueChange={(v) => set('alert_type', v as RegraAlertaForm['alert_type'])}
              >
                <SelectTrigger id="regra-tipo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_ALERTA.map((t) => (
                    <SelectItem key={t} value={t}>
                      {ROTULO_TIPO[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="regra-canal">Canal principal</Label>
              <Select
                value={form.channel}
                onValueChange={(v) => set('channel', v as RegraAlertaForm['channel'])}
              >
                <SelectTrigger id="regra-canal">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CANAIS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {ROTULO_CANAL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="regra-intervalo">Intervalo mínimo (s)</Label>
              <Input
                id="regra-intervalo"
                inputMode="numeric"
                value={form.min_interval_seconds}
                onChange={(e) => set('min_interval_seconds', e.target.value)}
              />
              {erro('min_interval_seconds')}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="regra-ativa"
              checked={form.is_enabled}
              onCheckedChange={(v) => set('is_enabled', v)}
            />
            <Label htmlFor="regra-ativa">Regra ativa</Label>
          </div>

          <fieldset className="space-y-3 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Destinatários por canal</legend>
            {DESTINOS.map((d) => (
              <div key={d.campo} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Switch
                    id={`regra-${d.flag}`}
                    checked={form[d.flag] as boolean}
                    onCheckedChange={(v) => set(d.flag, v as never)}
                    aria-label={`Notificar por ${d.rotulo}`}
                  />
                  <Label htmlFor={`regra-${d.campo}`}>{d.rotulo}</Label>
                </div>
                {form[d.flag] === true && (
                  <>
                    <Textarea
                      id={`regra-${d.campo}`}
                      rows={2}
                      value={form[d.campo] as string}
                      onChange={(e) => set(d.campo, e.target.value as never)}
                      placeholder={d.ajuda}
                    />
                    {erro(d.campo)}
                  </>
                )}
              </div>
            ))}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Switch
                  id="regra-notify_n8n_webhook"
                  checked={form.notify_n8n_webhook}
                  onCheckedChange={(v) => set('notify_n8n_webhook', v)}
                  aria-label="Notificar por webhook N8N"
                />
                <Label htmlFor="regra-n8n_webhook_url">Webhook N8N</Label>
              </div>
              {form.notify_n8n_webhook && (
                <>
                  <Input
                    id="regra-n8n_webhook_url"
                    value={form.n8n_webhook_url}
                    onChange={(e) => set('n8n_webhook_url', e.target.value)}
                    placeholder="https://..."
                  />
                  {erro('n8n_webhook_url')}
                </>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="regra-recipients">Outros destinatários (opcional)</Label>
              <Textarea
                id="regra-recipients"
                rows={2}
                value={form.recipients}
                onChange={(e) => set('recipients', e.target.value)}
                placeholder="Um por linha"
              />
              {erro('recipients')}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="regra-template">Modelo da mensagem</Label>
            <Textarea
              id="regra-template"
              rows={3}
              value={form.message_template}
              onChange={(e) => set('message_template', e.target.value)}
              placeholder="Texto enviado ao destinatário"
            />
            {erro('message_template')}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="regra-condicoes">Condições (JSON, opcional)</Label>
            <Textarea
              id="regra-condicoes"
              rows={3}
              className="font-mono text-xs"
              value={form.conditions}
              onChange={(e) => set('conditions', e.target.value)}
              placeholder='{"atraso_minutos": 30}'
            />
            {erro('conditions')}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
