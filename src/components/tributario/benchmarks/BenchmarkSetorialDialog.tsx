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
import {
  REGIMES_BENCHMARK,
  REGIME_BENCHMARK_LABEL,
  formularioDe,
  formularioVazio,
  validarBenchmarkForm,
  type BenchmarkFormValues,
  type BenchmarkInput,
  type BenchmarkSetorial,
  type ErrosBenchmarkForm,
} from '@/lib/tributario/benchmarks/benchmark-setorial';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (input: BenchmarkInput) => void;
  salvando: boolean;
  benchmark: BenchmarkSetorial | null;
}

interface CampoProps {
  id: string;
  rotulo: string;
  campo: keyof BenchmarkFormValues;
  valores: BenchmarkFormValues;
  erros: ErrosBenchmarkForm;
  onChange: (campo: keyof BenchmarkFormValues, valor: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric';
}

function Campo({ id, rotulo, campo, valores, erros, onChange, ...resto }: CampoProps) {
  const erro = erros[campo];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        value={valores[campo]}
        onChange={(e) => onChange(campo, e.target.value)}
        aria-invalid={erro ? true : undefined}
        {...resto}
      />
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

export function BenchmarkSetorialDialog({
  aberto,
  onFechar,
  onSalvar,
  salvando,
  benchmark,
}: Props) {
  const [valores, setValores] = useState<BenchmarkFormValues>(formularioVazio());
  const [erros, setErros] = useState<ErrosBenchmarkForm>({});

  useEffect(() => {
    if (!aberto) return;
    setErros({});
    setValores(benchmark ? formularioDe(benchmark) : formularioVazio());
  }, [aberto, benchmark]);

  const alterar = (campo: keyof BenchmarkFormValues, valor: string) =>
    setValores((atual) => ({ ...atual, [campo]: valor }));

  const submeter = () => {
    const resultado = validarBenchmarkForm(valores);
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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {benchmark ? 'Editar benchmark setorial' : 'Novo benchmark setorial'}
          </DialogTitle>
          <DialogDescription>
            Carga tributária de referência por CNAE e regime. P25, mediana e P75 são opcionais; a
            comparação usa a faixa vigente na data de hoje.
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            submeter();
          }}
        >
          <Campo id="bm-setor" rotulo="Setor" campo="setor" {...comum} />
          <Campo
            id="bm-cnae"
            rotulo="CNAE (prefixo, 2 a 7 dígitos)"
            campo="cnae_prefix"
            inputMode="numeric"
            {...comum}
          />

          <div className="space-y-1.5">
            <Label htmlFor="bm-regime">Regime tributário</Label>
            <Select value={valores.regime} onValueChange={(v) => alterar('regime', v)}>
              <SelectTrigger id="bm-regime" aria-invalid={erros.regime ? true : undefined}>
                <SelectValue placeholder="Selecione o regime" />
              </SelectTrigger>
              <SelectContent>
                {REGIMES_BENCHMARK.map((r) => (
                  <SelectItem key={r} value={r}>
                    {REGIME_BENCHMARK_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {erros.regime && <p className="text-xs text-destructive">{erros.regime}</p>}
          </div>
          <Campo
            id="bm-fonte"
            rotulo="Fonte"
            campo="fonte"
            placeholder="Ex.: IBPT 2024"
            {...comum}
          />

          <Campo
            id="bm-media"
            rotulo="Carga média (%)"
            campo="carga_media_pct"
            inputMode="decimal"
            {...comum}
          />
          <Campo
            id="bm-p25"
            rotulo="P25 (%)"
            campo="carga_p25_pct"
            inputMode="decimal"
            {...comum}
          />
          <Campo
            id="bm-mediana"
            rotulo="Mediana (%)"
            campo="mediana"
            inputMode="decimal"
            {...comum}
          />
          <Campo
            id="bm-p75"
            rotulo="P75 (%)"
            campo="carga_p75_pct"
            inputMode="decimal"
            {...comum}
          />

          <Campo
            id="bm-inicio"
            rotulo="Início da vigência"
            campo="vigencia_inicio"
            type="date"
            {...comum}
          />
          <Campo
            id="bm-fim"
            rotulo="Fim da vigência (opcional)"
            campo="vigencia_fim"
            type="date"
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
