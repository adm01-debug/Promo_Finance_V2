import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import type { NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';
import { useAtualizarNotaFiscalOCR } from '@/hooks/useNotasFiscaisOCRGestao';
import {
  atualizacaoDaNota,
  formDaNota,
  validarForm,
  type CampoNF,
  type FormNF,
} from './nfOcr.utils';

interface CampoDef {
  campo: CampoNF;
  label: string;
  type?: 'text' | 'date';
  inputMode?: 'decimal' | 'numeric';
}

const CAMPOS: CampoDef[] = [
  { campo: 'numero', label: 'Número' },
  { campo: 'serie', label: 'Série' },
  { campo: 'data_emissao', label: 'Data de emissão', type: 'date' },
  { campo: 'valor_total', label: 'Valor total (R$)', inputMode: 'decimal' },
  { campo: 'chave_acesso', label: 'Chave de acesso', inputMode: 'numeric' },
  { campo: 'nome_emitente', label: 'Emitente' },
  { campo: 'cnpj_emitente', label: 'CNPJ do emitente', inputMode: 'numeric' },
  { campo: 'nome_destinatario', label: 'Destinatário' },
  { campo: 'cnpj_destinatario', label: 'CNPJ do destinatário', inputMode: 'numeric' },
  { campo: 'valor_icms', label: 'ICMS (R$)', inputMode: 'decimal' },
  { campo: 'valor_pis', label: 'PIS (R$)', inputMode: 'decimal' },
  { campo: 'valor_cofins', label: 'COFINS (R$)', inputMode: 'decimal' },
  { campo: 'valor_ipi', label: 'IPI (R$)', inputMode: 'decimal' },
];

interface Props {
  nf: NotaFiscalOCR;
  onCancel: () => void;
  onSaved: () => void;
}

export function NotaFiscalOCRForm({ nf, onCancel, onSaved }: Props) {
  const atualizar = useAtualizarNotaFiscalOCR();
  const [form, setForm] = useState<FormNF>(() => formDaNota(nf));
  const [erros, setErros] = useState<Partial<Record<CampoNF, string>>>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = validarForm(form);
    if ('erros' in r) {
      setErros(r.erros);
      return;
    }
    setErros({});
    atualizar.mutate(
      { id: nf.id, empresaId: nf.empresa_id, dados: atualizacaoDaNota(nf, r.dados) },
      { onSuccess: onSaved }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Corrigir dados da nota fiscal">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CAMPOS.map(({ campo, label, type, inputMode }) => (
          <div key={campo} className="space-y-1">
            <Label htmlFor={`nf-${campo}`} className="text-xs">
              {label}
            </Label>
            <Input
              id={`nf-${campo}`}
              type={type ?? 'text'}
              inputMode={inputMode}
              value={form[campo]}
              aria-invalid={!!erros[campo]}
              onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))}
            />
            {erros[campo] && (
              <p role="alert" className="text-xs text-destructive">
                {erros[campo]}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={atualizar.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={atualizar.isPending}>
          {atualizar.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Salvar correções
        </Button>
      </div>
    </form>
  );
}
