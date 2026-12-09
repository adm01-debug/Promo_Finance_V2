import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Switch } from '@/components/ui/switch';

import type { RegraDuplicidade } from '@/hooks/financial/useRegrasDuplicidade';
import {
  CAMPOS_DUPLICIDADE,
  TEMPO_BLOQUEIO_MAX_MINUTOS,
  TEMPO_BLOQUEIO_MIN_MINUTOS,
  TEMPO_BLOQUEIO_PADRAO_MINUTOS,
  descreverTempo,
  normalizarCampos,
  validarRegraDuplicidade,
  type RegraDuplicidadeInput,
} from '@/lib/duplicidade/regras';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (input: RegraDuplicidadeInput) => void;
  salvando: boolean;
  regra: RegraDuplicidade | null;
}

export function RegraDuplicidadeDialog({ aberto, onFechar, onSalvar, salvando, regra }: Props) {
  const [campos, setCampos] = useState<string[]>([]);
  const [tempo, setTempo] = useState(String(TEMPO_BLOQUEIO_PADRAO_MINUTOS));
  const [ativa, setAtiva] = useState(true);
  const [erros, setErros] = useState<string[]>([]);

  useEffect(() => {
    if (!aberto) return;
    setErros([]);
    setCampos(normalizarCampos(regra?.campos_validacao));
    setTempo(String(regra?.tempo_bloqueio_minutos ?? TEMPO_BLOQUEIO_PADRAO_MINUTOS));
    setAtiva(regra ? regra.ativa !== false : true);
  }, [aberto, regra]);

  const alternarCampo = (id: string) =>
    setCampos((atual) => (atual.includes(id) ? atual.filter((c) => c !== id) : [...atual, id]));

  const submeter = () => {
    const resultado = validarRegraDuplicidade({ campos, tempoMinutos: tempo, ativa });
    if (!resultado.ok) return setErros(resultado.erros);
    setErros([]);
    onSalvar(resultado.valor);
  };

  const minutos = Number(tempo);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {regra ? 'Editar regra de duplicidade' : 'Nova regra de duplicidade'}
          </DialogTitle>
          <DialogDescription>
            Um novo lançamento a pagar é bloqueado quando outro lançamento da empresa, criado dentro
            do tempo de bloqueio, tem todos os campos marcados iguais.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">Campos que precisam ser iguais</legend>
            {CAMPOS_DUPLICIDADE.map((campo) => (
              <Checkbox
                key={campo.id}
                id={`regra-dup-${campo.id}`}
                label={campo.rotulo}
                description={campo.descricao}
                checked={campos.includes(campo.id)}
                onChange={() => alternarCampo(campo.id)}
              />
            ))}
          </fieldset>

          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="regra-dup-tempo">Tempo de bloqueio (minutos)</Label>
              <Input
                id="regra-dup-tempo"
                type="number"
                inputMode="numeric"
                min={TEMPO_BLOQUEIO_MIN_MINUTOS}
                max={TEMPO_BLOQUEIO_MAX_MINUTOS}
                value={tempo}
                onChange={(e) => setTempo(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {Number.isInteger(minutos) && minutos > 0
                  ? `Equivale a ${descreverTempo(minutos)}.`
                  : 'Entre 1 minuto e 30 dias.'}
              </p>
            </div>
            <div className="flex items-center gap-2 pb-6">
              <Switch id="regra-dup-ativa" checked={ativa} onCheckedChange={setAtiva} />
              <Label htmlFor="regra-dup-ativa">Regra ativa</Label>
            </div>
          </div>

          {erros.length > 0 && (
            <ul role="alert" className="space-y-1 text-sm text-destructive">
              {erros.map((erro) => (
                <li key={erro}>{erro}</li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={submeter} disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar regra'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
