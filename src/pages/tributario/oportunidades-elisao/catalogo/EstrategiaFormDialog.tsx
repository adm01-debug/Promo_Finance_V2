import { useState } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  CATEGORIAS,
  CATEGORIA_LABEL,
  FORM_VAZIO,
  REGIMES,
  REGIME_LABEL,
  RISCOS,
  RISCO_LABEL,
  criarEstrategiaSchema,
  estrategiaParaForm,
  formParaPayload,
  type EstrategiaFormValues,
  type EstrategiaInsert,
  type EstrategiaRow,
} from './catalogo-schema';

const SEM_CATEGORIA = '__nenhuma__';

interface EstrategiaFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Linha em edição; `null` = criação. */
  estrategia: EstrategiaRow | null;
  /** Todas as estratégias do catálogo (valida unicidade do código). */
  existentes: readonly EstrategiaRow[];
  salvando: boolean;
  onSalvar: (payload: EstrategiaInsert) => void;
}

type Erros = Partial<Record<keyof EstrategiaFormValues, string>>;

export function EstrategiaFormDialog(props: EstrategiaFormDialogProps) {
  // `key` reinicia o estado do formulário a cada abertura/linha diferente.
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <FormCorpo key={props.estrategia?.id ?? 'nova'} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function FormCorpo({
  onOpenChange,
  estrategia,
  existentes,
  salvando,
  onSalvar,
}: EstrategiaFormDialogProps) {
  const [valores, setValores] = useState<EstrategiaFormValues>(
    estrategia ? estrategiaParaForm(estrategia) : FORM_VAZIO
  );
  const [erros, setErros] = useState<Erros>({});
  const editando = estrategia !== null;

  const set = <K extends keyof EstrategiaFormValues>(k: K, v: EstrategiaFormValues[K]) =>
    setValores((atual) => ({ ...atual, [k]: v }));

  const alternarRegime = (regime: string, marcado: boolean) =>
    set(
      'regimes',
      marcado ? [...valores.regimes, regime] : valores.regimes.filter((r) => r !== regime)
    );

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const outros = existentes.filter((x) => x.id !== estrategia?.id).map((x) => x.codigo);
    const resultado = criarEstrategiaSchema(outros).safeParse({
      ...valores,
      codigo: valores.codigo.trim().toUpperCase(),
    });
    if (!resultado.success) {
      const novos: Erros = {};
      for (const issue of resultado.error.issues) {
        const campo = issue.path[0] as keyof EstrategiaFormValues | undefined;
        if (campo && !novos[campo]) novos[campo] = issue.message;
      }
      setErros(novos);
      return;
    }
    setErros({});
    onSalvar(formParaPayload(resultado.data));
  };

  const erro = (k: keyof EstrategiaFormValues) =>
    erros[k] ? (
      <p role="alert" className="text-xs text-destructive">
        {erros[k]}
      </p>
    ) : null;

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editando ? 'Editar estratégia' : 'Nova estratégia'}</DialogTitle>
        <DialogDescription>
          Catálogo de referência de estratégias de elisão fiscal. Apenas administradores editam.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="est-codigo">Código</Label>
          <Input
            id="est-codigo"
            value={valores.codigo}
            onChange={(e) => set('codigo', e.target.value)}
            placeholder="EX.: JCP"
          />
          {erro('codigo')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="est-nome">Nome</Label>
          <Input id="est-nome" value={valores.nome} onChange={(e) => set('nome', e.target.value)} />
          {erro('nome')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="est-categoria">Categoria</Label>
          <Select
            value={valores.categoria === '' ? SEM_CATEGORIA : valores.categoria}
            onValueChange={(v) => set('categoria', v === SEM_CATEGORIA ? '' : v)}
          >
            <SelectTrigger id="est-categoria">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SEM_CATEGORIA}>Sem categoria</SelectItem>
              {CATEGORIAS.map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORIA_LABEL[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {erro('categoria')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="est-risco">Risco</Label>
          <Select value={valores.risco} onValueChange={(v) => set('risco', v)}>
            <SelectTrigger id="est-risco">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RISCOS.map((r) => (
                <SelectItem key={r} value={r}>
                  {RISCO_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {erro('risco')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="est-economia">Economia estimada (%)</Label>
          <Input
            id="est-economia"
            inputMode="decimal"
            value={valores.economiaPercentual}
            onChange={(e) => set('economiaPercentual', e.target.value)}
            placeholder="Ex.: 19"
          />
          {erro('economiaPercentual')}
        </div>
        <div className="flex items-end gap-2 pb-2">
          <Switch id="est-ativo" checked={valores.ativo} onCheckedChange={(v) => set('ativo', v)} />
          <Label htmlFor="est-ativo">Ativa</Label>
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Regimes aplicáveis</legend>
        <div className="flex flex-wrap gap-4">
          {REGIMES.map((r) => (
            <div key={r} className="flex items-center gap-2">
              <Checkbox
                id={`est-regime-${r}`}
                checked={valores.regimes.includes(r)}
                onChange={(e) => alternarRegime(r, e.target.checked)}
              />
              <Label htmlFor={`est-regime-${r}`} className="font-normal">
                {REGIME_LABEL[r]}
              </Label>
            </div>
          ))}
        </div>
        {erro('regimes')}
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="est-descricao">Descrição</Label>
        <Textarea
          id="est-descricao"
          rows={3}
          value={valores.descricao}
          onChange={(e) => set('descricao', e.target.value)}
        />
        {erro('descricao')}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="est-base-legal">Base legal</Label>
        <Input
          id="est-base-legal"
          value={valores.baseLegal}
          onChange={(e) => set('baseLegal', e.target.value)}
        />
        {erro('baseLegal')}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="est-requisitos">Requisitos (JSON)</Label>
        <Textarea
          id="est-requisitos"
          rows={6}
          className="font-mono text-xs"
          value={valores.requisitos}
          onChange={(e) => set('requisitos', e.target.value)}
        />
        {erro('requisitos')}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Criar estratégia'}
        </Button>
      </DialogFooter>
    </form>
  );
}
