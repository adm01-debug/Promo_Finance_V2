import { useState } from 'react';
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
  REGIMES_TRIBUTARIOS,
  validarFormulario,
  type RegimeFormValues,
  type RegimePayload,
} from './regimeTributario.helpers';

interface Props {
  editando: boolean;
  inicial: RegimeFormValues;
  /** Regime gravado hoje no nome do registro quando ele não é um dos regimes padrão. */
  nomeForaDoPadrao?: string | null;
  onCancelar: () => void;
  /** Recebe o payload já validado (Zod); a confirmação/gravação é decidida pelo pai. */
  onValidado: (payload: RegimePayload) => void;
}

export function RegimeTributarioFormDialog({
  editando,
  inicial,
  nomeForaDoPadrao,
  onCancelar,
  onValidado,
}: Props) {
  const [valores, setValores] = useState<RegimeFormValues>(inicial);
  const [erros, setErros] = useState<Partial<Record<keyof RegimeFormValues, string>>>({});

  const set = <K extends keyof RegimeFormValues>(k: K, v: RegimeFormValues[K]) =>
    setValores((atual) => ({ ...atual, [k]: v }));

  const submeter = (e: React.FormEvent) => {
    e.preventDefault();
    const r = validarFormulario(valores);
    if (!r.payload) {
      setErros(r.erros ?? {});
      return;
    }
    setErros({});
    onValidado(r.payload);
  };

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onCancelar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submeter} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {editando ? 'Editar regime tributário' : 'Novo regime tributário'}
            </DialogTitle>
            <DialogDescription>
              Informe o regime, as reduções de CBS/IBS e a data de início da vigência.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="regime-tributario">Regime tributário</Label>
            <Select value={valores.regime} onValueChange={(v) => set('regime', v)}>
              <SelectTrigger id="regime-tributario" aria-invalid={!!erros.regime}>
                <SelectValue placeholder="Selecione o regime" />
              </SelectTrigger>
              <SelectContent>
                {REGIMES_TRIBUTARIOS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {nomeForaDoPadrao && !valores.regime && (
              <p className="text-xs text-muted-foreground">
                Nome atual "{nomeForaDoPadrao}" não é um regime reconhecido; escolha um da lista.
              </p>
            )}
            {erros.regime && (
              <p role="alert" className="text-xs text-destructive">
                {erros.regime}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="reducao-cbs">Redução CBS (%)</Label>
              <Input
                id="reducao-cbs"
                inputMode="decimal"
                placeholder="0 a 100"
                value={valores.reducao_cbs}
                onChange={(e) => set('reducao_cbs', e.target.value)}
              />
              {erros.reducao_cbs && (
                <p role="alert" className="text-xs text-destructive">
                  {erros.reducao_cbs}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reducao-ibs">Redução IBS (%)</Label>
              <Input
                id="reducao-ibs"
                inputMode="decimal"
                placeholder="0 a 100"
                value={valores.reducao_ibs}
                onChange={(e) => set('reducao_ibs', e.target.value)}
              />
              {erros.reducao_ibs && (
                <p role="alert" className="text-xs text-destructive">
                  {erros.reducao_ibs}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="regime-data-inicio">Início da vigência</Label>
            <Input
              id="regime-data-inicio"
              type="date"
              value={valores.data_inicio}
              onChange={(e) => set('data_inicio', e.target.value)}
            />
            {erros.data_inicio && (
              <p role="alert" className="text-xs text-destructive">
                {erros.data_inicio}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="regime-ativo"
              checked={valores.ativo}
              onCheckedChange={(v) => set('ativo', v)}
            />
            <Label htmlFor="regime-ativo">
              Ativo (só registros ativos alteram o cadastro da empresa)
            </Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancelar}>
              Cancelar
            </Button>
            <Button type="submit">Continuar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
