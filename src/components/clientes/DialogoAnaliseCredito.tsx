import { useAuth } from '@/hooks/useAuth';
import { useState } from 'react';
import { Unlink } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import {
  MODO_FISCAL_LABEL,
  MOTIVO_RECUSA_LABEL,
  type AlterarModoFiscalInput,
  type AnaliseCredito,
  type DecisaoCreditoInput,
  type ModoFiscal,
  type MotivoRecusa,
} from '@/hooks/useAnalisesCredito';
import { formatBRL, parsePercentual, parseValorBRL } from './analiseCredito.utils';
import { AvisoMargem } from './AvisoMargem';

export type ModoDialogo = 'aprovar' | 'reprovar' | 'dados' | 'modo_fiscal';

export interface DialogoState {
  modo: ModoDialogo;
  analise: AnaliseCredito;
}

function SeletorModoFiscal({
  valor,
  onMudar,
}: {
  valor: ModoFiscal | '';
  onMudar: (modo: ModoFiscal) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor="credito-modo-fiscal">Modo fiscal do pedido (obrigatório)</Label>
      <Select value={valor} onValueChange={(v) => onMudar(v as ModoFiscal)}>
        <SelectTrigger id="credito-modo-fiscal">
          <SelectValue placeholder="Escolha o modo fiscal" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(MODO_FISCAL_LABEL).map(([codigo, rotulo]) => (
            <SelectItem key={codigo} value={codigo}>
              {rotulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function DialogoAnalise({
  estado,
  ocupado,
  onFechar,
  onDecidir,
  onAtualizar,
  onAlterarModoFiscal,
}: {
  estado: DialogoState;
  ocupado: boolean;
  onFechar: () => void;
  onDecidir: (input: DecisaoCreditoInput) => void;
  onAlterarModoFiscal: (input: AlterarModoFiscalInput) => void;
  onAtualizar: (input: {
    analiseId: string;
    cnpj?: string | null;
    escavador?: string | null;
    consultaFinanceira?: string | null;
    desvincularCliente?: boolean;
  }) => void;
}) {
  const { modo, analise } = estado;
  // Pré-preenchido no formato do campo ("1.500,75"): o parser é estrito e
  // recusaria o ponto decimal do JavaScript, travando a aprovação.
  const [limite, setLimite] = useState<string>(
    analise.valor_pedido != null
      ? analise.valor_pedido.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : ''
  );
  const [parcelas, setParcelas] = useState<string>('1');
  const [parecer, setParecer] = useState<string>('');
  // Sinal e modo fiscal nascem vazios de propósito: o Financeiro define caso a
  // caso e o sistema não sugere valor.
  const [sinal, setSinal] = useState<string>('');
  const [modoFiscal, setModoFiscal] = useState<ModoFiscal | ''>('');
  const [alinhado, setAlinhado] = useState(false);
  const [motivoRecusa, setMotivoRecusa] = useState<MotivoRecusa | ''>('');
  const { user } = useAuth();
  const vendedor = analise.vendedor_email?.trim().toLowerCase() ?? '';
  const decide = modo !== 'dados';
  const vendeu = decide && !!vendedor && vendedor === user?.email?.trim().toLowerCase();
  const semVendedor = decide && !vendedor;
  const [naoVendi, setNaoVendi] = useState(false);
  const [cnpj, setCnpj] = useState<string>(analise.cnpj ?? '');
  const [escavador, setEscavador] = useState<string>(analise.dados_escavador?.resumo ?? '');
  const [consulta, setConsulta] = useState<string>(analise.dados_consulta_financeira?.resumo ?? '');

  // Texto digitado que não vira valor bloqueia a aprovação (ex.: "1.500,00" mal colado).
  const limiteInvalido =
    modo === 'aprovar' && limite.trim() !== '' && parseValorBRL(limite) === null;

  const sinalInvalido =
    modo === 'aprovar' && sinal.trim() !== '' && parsePercentual(sinal) === null;

  const titulo = {
    aprovar: 'Aprovar crédito',
    reprovar: 'Reprovar crédito',
    dados: 'Registrar consultas',
    modo_fiscal: 'Mudar modo fiscal',
  }[modo];

  const incompleto = {
    aprovar:
      limiteInvalido ||
      sinalInvalido ||
      (analise.cliente_novo && !sinal.trim()) ||
      !modoFiscal ||
      !alinhado,
    reprovar: !motivoRecusa || !parecer.trim(),
    dados: false,
    modo_fiscal: !modoFiscal || modoFiscal === analise.modo_fiscal || !parecer.trim(),
  }[modo];

  const confirmar = () => {
    if (modo === 'dados') {
      // Só o que o analista mexeu vai na requisição; campo intocado não
      // sobrescreve o que outro analista salvou enquanto o diálogo estava aberto.
      const mudou = (atual: string, inicial: string) =>
        atual.trim() !== inicial.trim() ? atual.trim() || null : undefined;
      onAtualizar({
        analiseId: analise.id,
        cnpj: mudou(cnpj, analise.cnpj ?? ''),
        escavador: mudou(escavador, analise.dados_escavador?.resumo ?? ''),
        consultaFinanceira: mudou(consulta, analise.dados_consulta_financeira?.resumo ?? ''),
      });
      return;
    }
    if (modo === 'modo_fiscal') {
      if (modoFiscal) {
        onAlterarModoFiscal({
          analiseId: analise.id,
          modoFiscal,
          motivo: parecer.trim(),
          declaroNaoSerVendedor: semVendedor && naoVendi,
        });
      }
      return;
    }
    const parcelasNum = Number(parcelas);
    onDecidir({
      analiseId: analise.id,
      decisao: modo === 'aprovar' ? 'aprovado' : 'reprovado',
      limiteAprovado: modo === 'aprovar' ? parseValorBRL(limite) : null,
      parcelasMax:
        modo === 'aprovar' && Number.isInteger(parcelasNum) && parcelasNum > 0 ? parcelasNum : null,
      parecer: parecer.trim() || null,
      sinalPercentual: parsePercentual(sinal),
      modoFiscal: modoFiscal || null,
      modoFiscalAlinhado: alinhado,
      motivoRecusa: motivoRecusa || null,
      declaroNaoSerVendedor: semVendedor && naoVendi,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {analise.cliente_empresa || analise.cliente_nome} · pedido{' '}
            {analise.pedido_numero ?? analise.referencia_externa} ·{' '}
            {formatBRL(analise.valor_pedido)}
          </DialogDescription>
        </DialogHeader>

        {modo === 'dados' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="credito-cnpj">CNPJ (reconsulta o CNPJ.já ao salvar)</Label>
              <Input
                id="credito-cnpj"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
              />
            </div>
            {analise.cliente_id && (
              <div className="space-y-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAtualizar({ analiseId: analise.id, desvincularCliente: true })}
                  disabled={ocupado}
                >
                  <Unlink className="h-4 w-4 mr-1" /> Desvincular cadastro
                </Button>
                <p className="text-xs text-muted-foreground">
                  Solta o cadastro de cliente ligado a esta análise (não altera o cadastro). Use
                  quando o vínculo veio do e-mail e o cadastro é de outro cliente.
                </p>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="credito-escavador">Escavador (processos, protestos)</Label>
              <Textarea
                id="credito-escavador"
                value={escavador}
                onChange={(e) => setEscavador(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="credito-consulta">Consulta financeira (Serasa/SCR/referências)</Label>
              <Textarea
                id="credito-consulta"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                rows={3}
              />
            </div>
          </div>
        )}

        {(modo === 'aprovar' || modo === 'reprovar') && <AvisoMargem analise={analise} />}

        {modo === 'aprovar' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="credito-limite">Limite aprovado (R$)</Label>
              <Input
                id="credito-limite"
                inputMode="decimal"
                value={limite}
                onChange={(e) => setLimite(e.target.value)}
                aria-invalid={limiteInvalido}
              />
              {limiteInvalido && (
                <p className="text-xs text-destructive">Informe um valor válido, ex.: 1.500,00</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="credito-parcelas">Parcelas (máx.)</Label>
              <Input
                id="credito-parcelas"
                inputMode="numeric"
                value={parcelas}
                onChange={(e) => setParcelas(e.target.value)}
              />
            </div>
          </div>
        )}

        {modo === 'aprovar' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="credito-sinal">
                Sinal (%) {analise.cliente_novo ? '— cliente novo, obrigatório' : '(opcional)'}
              </Label>
              <Input
                id="credito-sinal"
                inputMode="decimal"
                value={sinal}
                onChange={(e) => setSinal(e.target.value)}
                aria-invalid={sinalInvalido}
                placeholder="Definido caso a caso"
              />
              {sinalInvalido && (
                <p className="text-xs text-destructive">
                  Informe um percentual maior que 0 e até 100.
                </p>
              )}
            </div>
            <SeletorModoFiscal valor={modoFiscal} onMudar={setModoFiscal} />
            <div className="flex items-center gap-2">
              <Checkbox
                id="credito-modo-alinhado"
                checked={alinhado}
                onChange={(e) => setAlinhado(e.target.checked)}
              />
              <Label htmlFor="credito-modo-alinhado">
                Combinei o modo fiscal com o vendedor
                {analise.modo_fiscal_sugerido
                  ? ` (ele sugeriu: ${MODO_FISCAL_LABEL[analise.modo_fiscal_sugerido]})`
                  : ''}
              </Label>
            </div>
          </div>
        )}

        {modo === 'modo_fiscal' && <SeletorModoFiscal valor={modoFiscal} onMudar={setModoFiscal} />}

        {modo === 'reprovar' && (
          <div className="space-y-1">
            <Label htmlFor="credito-motivo-recusa">Motivo da recusa (obrigatório)</Label>
            <Select value={motivoRecusa} onValueChange={(v) => setMotivoRecusa(v as MotivoRecusa)}>
              <SelectTrigger id="credito-motivo-recusa">
                <SelectValue placeholder="Escolha o motivo" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(MOTIVO_RECUSA_LABEL).map(([codigo, rotulo]) => (
                  <SelectItem key={codigo} value={codigo}>
                    {rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {modo !== 'dados' && (
          <div className="space-y-1">
            <Label htmlFor="credito-parecer">
              {modo === 'modo_fiscal' ? 'Motivo da mudança' : 'Parecer'}{' '}
              {modo === 'aprovar' ? '(opcional)' : '(obrigatório — vai para o vendedor)'}
            </Label>
            <Textarea
              id="credito-parecer"
              value={parecer}
              onChange={(e) => setParecer(e.target.value)}
              rows={3}
            />
          </div>
        )}

        {vendeu && (
          <p role="alert" className="text-sm text-destructive">
            Você vendeu este pedido: outra pessoa do Financeiro precisa decidir.
          </p>
        )}
        {semVendedor && (
          <div className="flex items-center gap-2">
            <Checkbox
              id="credito-nao-vendi"
              checked={naoVendi}
              onChange={(e) => setNaoVendi(e.target.checked)}
            />
            <Label htmlFor="credito-nao-vendi">
              O pedido chegou sem o vendedor: confirmo que não fui eu que vendi
            </Label>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={ocupado}>
            Cancelar
          </Button>
          <Button
            onClick={confirmar}
            disabled={ocupado || incompleto || vendeu || (semVendedor && !naoVendi)}
            variant={modo === 'reprovar' ? 'destructive' : 'default'}
          >
            {ocupado ? 'Enviando…' : titulo}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
