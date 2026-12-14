import { useMemo, useState } from 'react';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCreditosTributarios } from '@/hooks/useCreditosTributarios';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresaId?: string;
}

const TIPOS_TRIBUTO = [
  { value: 'CBS', label: 'CBS' },
  { value: 'IBS', label: 'IBS' },
  { value: 'IS', label: 'IS' },
] as const;

const TIPOS_CREDITO = [
  { value: 'xml_destacado', label: 'XML destacado' },
  { value: 'manual', label: 'Lançamento manual' },
  { value: 'importacao', label: 'Importação' },
] as const;

/** Registro manual de crédito tributário, usado quando não há XML de origem. */
export function CreditoManualDialog({ open, onOpenChange, empresaId }: Props) {
  const { criarCredito } = useCreditosTributarios(empresaId);
  const hoje = todayISOLocal();

  const [tipoTributo, setTipoTributo] = useState<string>('CBS');
  const [tipoCredito, setTipoCredito] = useState<string>('manual');
  const [fornecedorNome, setFornecedorNome] = useState('');
  const [fornecedorCnpj, setFornecedorCnpj] = useState('');
  const [documentoNumero, setDocumentoNumero] = useState('');
  const [valorBase, setValorBase] = useState('');
  const [aliquota, setAliquota] = useState('');
  const [dataOrigem, setDataOrigem] = useState(hoje);

  const valorCredito = useMemo(() => {
    const base = Number(valorBase);
    const aliq = Number(aliquota);
    if (!Number.isFinite(base) || !Number.isFinite(aliq)) return 0;
    return Number(((base * aliq) / 100).toFixed(2));
  }, [valorBase, aliquota]);

  const podeSalvar =
    !!empresaId &&
    Number(valorBase) > 0 &&
    Number(aliquota) > 0 &&
    !!dataOrigem &&
    !criarCredito.isPending;

  const limpar = () => {
    setFornecedorNome('');
    setFornecedorCnpj('');
    setDocumentoNumero('');
    setValorBase('');
    setAliquota('');
    setDataOrigem(hoje);
  };

  const salvar = () => {
    if (!empresaId) return;
    criarCredito.mutate(
      {
        empresa_id: empresaId,
        tipo_tributo: tipoTributo as 'CBS' | 'IBS' | 'IS',
        tipo_credito: tipoCredito,
        fornecedor_nome: fornecedorNome.trim() || undefined,
        fornecedor_cnpj: fornecedorCnpj.trim() || undefined,
        documento_tipo: 'manual',
        documento_numero: documentoNumero.trim() || undefined,
        valor_base: Number(valorBase),
        aliquota: Number(aliquota),
        valor_credito: valorCredito,
        data_origem: dataOrigem,
        competencia_origem: dataOrigem.slice(0, 7),
      },
      {
        onSuccess: () => {
          limpar();
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar Crédito Manual</DialogTitle>
          <DialogDescription>
            Use quando o crédito não veio de uma NF-e de compra. O valor do crédito é calculado
            sobre a base pela alíquota informada.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="credito-tributo">Tributo</Label>
              <Select value={tipoTributo} onValueChange={setTipoTributo}>
                <SelectTrigger id="credito-tributo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_TRIBUTO.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="credito-tipo">Origem do crédito</Label>
              <Select value={tipoCredito} onValueChange={setTipoCredito}>
                <SelectTrigger id="credito-tipo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_CREDITO.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="credito-fornecedor">Fornecedor</Label>
              <Input
                id="credito-fornecedor"
                value={fornecedorNome}
                onChange={(e) => setFornecedorNome(e.target.value)}
                placeholder="Razão social"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="credito-cnpj">CNPJ</Label>
              <Input
                id="credito-cnpj"
                value={fornecedorCnpj}
                onChange={(e) => setFornecedorCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="credito-documento">Documento</Label>
              <Input
                id="credito-documento"
                value={documentoNumero}
                onChange={(e) => setDocumentoNumero(e.target.value)}
                placeholder="Número da nota / recibo"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="credito-data">Data de origem</Label>
              <Input
                id="credito-data"
                type="date"
                value={dataOrigem}
                onChange={(e) => setDataOrigem(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 items-end">
            <div className="space-y-2">
              <Label htmlFor="credito-base">Base (R$)</Label>
              <Input
                id="credito-base"
                type="number"
                min="0"
                step="0.01"
                value={valorBase}
                onChange={(e) => setValorBase(e.target.value)}
                placeholder="0,00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="credito-aliquota">Alíquota (%)</Label>
              <Input
                id="credito-aliquota"
                type="number"
                min="0"
                step="0.01"
                value={aliquota}
                onChange={(e) => setAliquota(e.target.value)}
                placeholder="0,00"
              />
            </div>
            <div className="space-y-1 pb-1">
              <span className="text-[11px] text-muted-foreground">Crédito</span>
              <p className="text-sm font-bold text-emerald-600">{formatCurrency(valorCredito)}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar} className="gap-2">
            {criarCredito.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
