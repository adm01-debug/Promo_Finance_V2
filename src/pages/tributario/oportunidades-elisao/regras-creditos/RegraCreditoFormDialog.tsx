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
import { Textarea } from '@/components/ui/textarea';
import {
  FORM_REGRA_VAZIO,
  TIPOS_CREDITO,
  TIPO_CREDITO_LABEL,
  criarRegraCreditoSchema,
  formParaPayloadRegra,
  regraParaForm,
  type RegraCreditoFormValues,
  type RegraCreditoInsert,
  type RegraCreditoRow,
} from '@/lib/tributario/elisao/regras-creditos-schema';

const SEM_TIPO = '__nenhum__';

interface RegraCreditoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Linha em edição; `null` = criação. */
  regra: RegraCreditoRow | null;
  /** Todas as regras do catálogo (valida unicidade do código). */
  existentes: readonly RegraCreditoRow[];
  salvando: boolean;
  onSalvar: (payload: RegraCreditoInsert) => void;
}

type Erros = Partial<Record<keyof RegraCreditoFormValues, string>>;

export function RegraCreditoFormDialog(props: RegraCreditoFormDialogProps) {
  // `key` reinicia o estado do formulário a cada abertura/linha diferente.
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <FormCorpo key={props.regra?.id ?? 'nova'} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function FormCorpo({
  onOpenChange,
  regra,
  existentes,
  salvando,
  onSalvar,
}: RegraCreditoFormDialogProps) {
  const [valores, setValores] = useState<RegraCreditoFormValues>(
    regra ? regraParaForm(regra) : FORM_REGRA_VAZIO
  );
  const [erros, setErros] = useState<Erros>({});
  const editando = regra !== null;

  const set = <K extends keyof RegraCreditoFormValues>(k: K, v: RegraCreditoFormValues[K]) =>
    setValores((atual) => ({ ...atual, [k]: v }));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const outros = existentes.filter((x) => x.id !== regra?.id).map((x) => x.codigo);
    const resultado = criarRegraCreditoSchema(outros).safeParse({
      ...valores,
      codigo: valores.codigo.trim().toUpperCase(),
    });
    if (!resultado.success) {
      const novos: Erros = {};
      for (const issue of resultado.error.issues) {
        const campo = issue.path[0] as keyof RegraCreditoFormValues | undefined;
        if (campo && !novos[campo]) novos[campo] = issue.message;
      }
      setErros(novos);
      return;
    }
    setErros({});
    onSalvar(formParaPayloadRegra(resultado.data));
  };

  const erro = (k: keyof RegraCreditoFormValues) =>
    erros[k] ? (
      <p role="alert" className="text-xs text-destructive">
        {erros[k]}
      </p>
    ) : null;

  const tipoAtualForaDaLista =
    valores.tipoCredito !== '' &&
    !(TIPOS_CREDITO as readonly string[]).includes(valores.tipoCredito);

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editando ? 'Editar regra de crédito' : 'Nova regra de crédito'}</DialogTitle>
        <DialogDescription>
          A regra mais específica que casar com o NCM e o CST/CSOSN do crédito é a aplicada na
          auditoria. Apenas administradores editam.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reg-codigo">Código</Label>
          <Input
            id="reg-codigo"
            value={valores.codigo}
            onChange={(e) => set('codigo', e.target.value)}
            placeholder="EX.: CRD-ICMS-ST"
          />
          {erro('codigo')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-nome">Nome</Label>
          <Input id="reg-nome" value={valores.nome} onChange={(e) => set('nome', e.target.value)} />
          {erro('nome')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-ncm">NCM exato (opcional)</Label>
          <Input
            id="reg-ncm"
            inputMode="numeric"
            value={valores.ncm}
            onChange={(e) => set('ncm', e.target.value)}
            placeholder="8 dígitos, ex.: 3923.50.00"
          />
          {erro('ncm')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-ncm-prefixo">Prefixo de NCM (opcional)</Label>
          <Input
            id="reg-ncm-prefixo"
            inputMode="numeric"
            value={valores.ncmPrefixo}
            onChange={(e) => set('ncmPrefixo', e.target.value)}
            placeholder="2 a 8 dígitos, ex.: 3923"
          />
          {erro('ncmPrefixo')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-cst">CST/CSOSN (opcional)</Label>
          <Input
            id="reg-cst"
            inputMode="numeric"
            value={valores.cstCsosn}
            onChange={(e) => set('cstCsosn', e.target.value)}
            placeholder="Ex.: 60 ou 500"
          />
          {erro('cstCsosn')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-aliquota">Alíquota (%)</Label>
          <Input
            id="reg-aliquota"
            inputMode="decimal"
            value={valores.aliquota}
            onChange={(e) => set('aliquota', e.target.value)}
            placeholder="Ex.: 9,25"
          />
          {erro('aliquota')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-tipo">Tipo de crédito</Label>
          <Select
            value={valores.tipoCredito === '' ? SEM_TIPO : valores.tipoCredito}
            onValueChange={(v) => set('tipoCredito', v === SEM_TIPO ? '' : v)}
          >
            <SelectTrigger id="reg-tipo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SEM_TIPO}>Não informado</SelectItem>
              {TIPOS_CREDITO.map((t) => (
                <SelectItem key={t} value={t}>
                  {TIPO_CREDITO_LABEL[t]}
                </SelectItem>
              ))}
              {tipoAtualForaDaLista && (
                <SelectItem value={valores.tipoCredito}>{valores.tipoCredito}</SelectItem>
              )}
            </SelectContent>
          </Select>
          {erro('tipoCredito')}
        </div>
        <div className="flex items-end gap-2 pb-2">
          <Switch id="reg-ativo" checked={valores.ativo} onCheckedChange={(v) => set('ativo', v)} />
          <Label htmlFor="reg-ativo">Ativa</Label>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-descricao">Descrição</Label>
        <Textarea
          id="reg-descricao"
          rows={2}
          value={valores.descricao}
          onChange={(e) => set('descricao', e.target.value)}
        />
        {erro('descricao')}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reg-metodologia">Metodologia</Label>
        <Textarea
          id="reg-metodologia"
          rows={2}
          value={valores.metodologia}
          onChange={(e) => set('metodologia', e.target.value)}
        />
        {erro('metodologia')}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reg-fundamento">Fundamento legal</Label>
          <Input
            id="reg-fundamento"
            value={valores.fundamentoLegal}
            onChange={(e) => set('fundamentoLegal', e.target.value)}
          />
          {erro('fundamentoLegal')}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-base-legal">Base legal</Label>
          <Input
            id="reg-base-legal"
            value={valores.baseLegal}
            onChange={(e) => set('baseLegal', e.target.value)}
          />
          {erro('baseLegal')}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Criar regra'}
        </Button>
      </DialogFooter>
    </form>
  );
}
