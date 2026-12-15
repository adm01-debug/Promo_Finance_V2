import { useEffect, useState } from 'react';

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
import { Textarea } from '@/components/ui/textarea';
import {
  TIPOS_BENEFICIO,
  TIPO_BENEFICIO_LABEL,
  UFS_BENEFICIO,
  formularioDe,
  formularioVazio,
  validarBeneficioForm,
  type BeneficioFiscal,
  type BeneficioFormValues,
  type BeneficioInput,
  type ErrosBeneficioForm,
} from '@/lib/tributario/beneficios/beneficio-fiscal';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (input: BeneficioInput) => void;
  salvando: boolean;
  beneficio: BeneficioFiscal | null;
}

const SEM_UF = '__sem_uf';

interface CampoProps {
  id: string;
  rotulo: string;
  campo: keyof BeneficioFormValues;
  valores: BeneficioFormValues;
  erros: ErrosBeneficioForm;
  onChange: (campo: keyof BeneficioFormValues, valor: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric';
  multilinha?: boolean;
  className?: string;
}

function Campo({
  id,
  rotulo,
  campo,
  valores,
  erros,
  onChange,
  multilinha,
  className,
  ...resto
}: CampoProps) {
  const erro = erros[campo];
  const comum = {
    id,
    value: valores[campo],
    'aria-invalid': erro ? true : undefined,
  };
  return (
    <div className={`space-y-1.5 ${className ?? ''}`}>
      <Label htmlFor={id}>{rotulo}</Label>
      {multilinha ? (
        <Textarea {...comum} onChange={(e) => onChange(campo, e.target.value)} rows={3} />
      ) : (
        <Input {...comum} onChange={(e) => onChange(campo, e.target.value)} {...resto} />
      )}
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

export function BeneficioFiscalDialog({ aberto, onFechar, onSalvar, salvando, beneficio }: Props) {
  const [valores, setValores] = useState<BeneficioFormValues>(formularioVazio());
  const [erros, setErros] = useState<ErrosBeneficioForm>({});

  useEffect(() => {
    if (!aberto) return;
    setErros({});
    setValores(beneficio ? formularioDe(beneficio) : formularioVazio());
  }, [aberto, beneficio]);

  const alterar = (campo: keyof BeneficioFormValues, valor: string) =>
    setValores((atual) => ({ ...atual, [campo]: valor }));

  const submeter = () => {
    const resultado = validarBeneficioForm(valores);
    if ('erros' in resultado) {
      setErros(resultado.erros);
      return;
    }
    setErros({});
    onSalvar(resultado.valor);
  };

  const comum = { valores, erros, onChange: alterar };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {beneficio ? 'Editar benefício fiscal' : 'Novo benefício fiscal'}
          </DialogTitle>
          <DialogDescription>
            Incentivo ou benefício por UF consultado na Consulta Rápida. O percentual é informado de
            0 a 100 e os critérios são opcionais (objeto JSON).
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            submeter();
          }}
        >
          <Campo id="bf-codigo" rotulo="Código" campo="codigo" {...comum} />
          <Campo id="bf-nome" rotulo="Nome" campo="nome" {...comum} />

          <div className="space-y-1.5">
            <Label htmlFor="bf-uf">UF</Label>
            <Select
              value={valores.uf || SEM_UF}
              onValueChange={(v) => alterar('uf', v === SEM_UF ? '' : v)}
            >
              <SelectTrigger id="bf-uf" aria-invalid={erros.uf ? true : undefined}>
                <SelectValue placeholder="Selecione a UF" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SEM_UF}>Sem UF</SelectItem>
                {UFS_BENEFICIO.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {erros.uf && <p className="text-xs text-destructive">{erros.uf}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bf-tipo">Tipo</Label>
            <Select value={valores.tipo} onValueChange={(v) => alterar('tipo', v)}>
              <SelectTrigger id="bf-tipo" aria-invalid={erros.tipo ? true : undefined}>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_BENEFICIO.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TIPO_BENEFICIO_LABEL[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {erros.tipo && <p className="text-xs text-destructive">{erros.tipo}</p>}
          </div>

          <Campo
            id="bf-percentual"
            rotulo="Percentual (%)"
            campo="percentual"
            inputMode="decimal"
            {...comum}
          />
          <Campo id="bf-base" rotulo="Base legal" campo="base_legal" {...comum} />

          <Campo id="bf-de" rotulo="Vigente de" campo="vigente_de" type="date" {...comum} />
          <Campo
            id="bf-ate"
            rotulo="Vigente até (opcional)"
            campo="vigente_ate"
            type="date"
            {...comum}
          />

          <Campo
            id="bf-descricao"
            rotulo="Descrição"
            campo="descricao"
            multilinha
            className="sm:col-span-2"
            {...comum}
          />
          <Campo
            id="bf-criterios"
            rotulo="Critérios (JSON)"
            campo="criterios"
            multilinha
            className="sm:col-span-2"
            {...comum}
          />

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
