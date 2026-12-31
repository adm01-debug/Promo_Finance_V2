// DIALOG: Transação Pix ASAAS

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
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
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Loader2, Send, AlertCircle, CheckCircle2, Check, ChevronsUpDown } from 'lucide-react';
import { EmpresaDaOperacao } from '@/components/empresa/EscolhaDaEmpresa';
import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';
import { useAsaas } from '@/hooks/useAsaas';
import { toast } from 'sonner';

import { useQuery } from '@tanstack/react-query';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatCurrency } from '@/lib/formatters';
import { supabase } from '@/integrations/supabase/client';

import { cn } from '@/lib/utils';
import { validateCPF, validateCNPJ } from '@/lib/validators'; // Assumed to exist or I will create it

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresaId?: string;
  /** Título escolhido de fora (ex.: botão "Pagar via PIX" da linha em Contas a Pagar). */
  contaPagarIdInicial?: string | null;
  /** Saldo do título, para o teto do valor. */
  valorMaximo?: number | null;
}

interface ContaPendente {
  id: string;
  descricao: string;
  valor: number;
  valor_pago: number | null;
  fornecedor_nome: string | null;
  fornecedor_id: string | null;
  user_id: string | null;
}

/**
 * Busca a recusa de negócio que o asaas-proxy devolve em `motivo`. A mensagem
 * vem pronta do servidor (`reservar_pix_fornecedor`), porque é lá que estão as
 * regras: chave bloqueada no Singu, chave do Singu diferente da cadastrada,
 * titular diferente do fornecedor, sem aprovação na alçada.
 */
function motivoDaRecusa(err: unknown): string | null {
  const body = (err as { body?: { motivo?: string; code?: string } } | null)?.body;
  if (typeof body?.motivo === 'string' && body.motivo) return body.motivo;
  // POSTGRES_FUNCTION_NOT_FOUND: o proxy chamou reservar_pix_fornecedor e a
  // funcao nao respondeu (migration do bloqueio do Singu ainda nao aplicada na
  // producao). Sem motivo de negocio o erro virava toast e o dialogo se fechava
  // como se o PIX tivesse saido. Aqui ele para no dialogo, escrito.
  const code = typeof body?.code === 'string' ? body.code : '';
  if (code === 'POSTGRES_FUNCTION_NOT_FOUND' || code === 'PGRST202' || code === '42883') {
    return 'checagem_indisponivel';
  }
  return null;
}

/** Texto da recusa que fica no dialogo quando o servidor nao devolveu motivo. */
const TEXTO_CHECAGEM_INDISPONIVEL =
  'A checagem de segurança do PIX (chave validada e bloqueada no Singu) não respondeu agora. ' +
  'Nenhum PIX foi enviado. Tente de novo em instantes; se continuar, avise o financeiro.';

export function TransacaoPixDialog({
  open,
  onOpenChange,
  empresaId,
  contaPagarIdInicial,
  valorMaximo,
}: Props) {
  const { transferirPix } = useAsaas(empresaId);
  const { opcoes, temEscolha } = useEmpresaEmUso();
  const empresaNome = temEscolha ? opcoes.find((o) => o.id === empresaId)?.nome : undefined;

  const [valor, setValor] = useState('');
  const [chavePix, setChavePix] = useState('');
  const [tipoChave, setTipoChave] = useState('CPF');
  const [descricao, setDescricao] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isValidKey, setIsValidKey] = useState<boolean | null>(null);
  const [contaPagarId, setContaPagarId] = useState<string>('');
  const [escolhaOpen, setEscolhaOpen] = useState(false);
  const [buscaTitulo, setBuscaTitulo] = useState('');
  const [recusa, setRecusa] = useState<string | null>(null);
  // Chave de idempotência da INTENÇÃO de transferência: gerada ao confirmar e
  // reusada em toda retentativa, porque o proxy deduplica por
  // (idempotency_key, empresa_id) em asaas_transfers: chave nova a cada
  // clique virava duas transferências reais (etapa 091).
  const idempotencyKeyRef = useRef<string | null>(null);

  // Todo PIX de fornecedor sai pelo título: reservar_pix_fornecedor exige
  // conta_pagar_id, e o proxy recusa sem ele (400). Antes esta tela mandava só
  // valor e chave digitada, então nada era pago por aqui.
  const { data: contas = [], isLoading: carregandoContas } = useQuery({
    queryKey: ['contas-pagar', 'pix-titulos', empresaId ?? null],
    enabled: open && !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_pagar')
        .select('id, descricao, valor, valor_pago, fornecedor_nome, fornecedor_id, user_id')
        .eq('empresa_id', empresaId as string)
        .in('status', ['pendente', 'vencido', 'parcial'])
        .order('data_vencimento', { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as ContaPendente[];
    },
  });

  const contaEscolhida = useMemo(
    () => contas.find((c) => c.id === contaPagarId) ?? null,
    [contas, contaPagarId]
  );
  const contasFiltradas = useMemo(() => {
    const termo = buscaTitulo.trim().toLowerCase();
    if (!termo) return contas;
    return contas.filter((c) =>
      `${c.descricao} ${c.fornecedor_nome ?? ''}`.toLowerCase().includes(termo)
    );
  }, [contas, buscaTitulo]);
  const saldoDaConta = contaEscolhida
    ? contaEscolhida.valor - (contaEscolhida.valor_pago || 0)
    : null;

  // Abrir pelo título já escolhido (linha da lista) não pode zerar o que o
  // usuário digitou: só reaproveita a seleção e o teto.
  useEffect(() => {
    if (!open) return;
    if (contaPagarIdInicial) setContaPagarId(contaPagarIdInicial);
    setRecusa(null);
  }, [open, contaPagarIdInicial]);


  useEffect(() => {
    if (!chavePix) {
      setIsValidKey(null);
      return;
    }

    let valid = true;
    if (tipoChave === 'CPF') valid = validateCPF(chavePix);
    else if (tipoChave === 'CNPJ') valid = validateCNPJ(chavePix);
    else if (tipoChave === 'EMAIL') valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chavePix);
    else if (tipoChave === 'PHONE') valid = chavePix.replace(/\D/g, '').length >= 10;

    setIsValidKey(valid);
  }, [chavePix, tipoChave]);

  const handleConfirmar = () => {
    const valorNum = parseFloat(valor);
    setRecusa(null);
    if (!contaPagarId) {
      toast.error('Escolha o título (conta a pagar) que este PIX está pagando');
      return;
    }
    if (!chavePix || isNaN(valorNum) || valorNum <= 0) {
      toast.error('Preencha valor e chave Pix corretamente');
      return;
    }
    if (isValidKey === false) {
      toast.error(`A chave Pix informada não é um ${tipoChave} válido`);
      return;
    }
    const teto = saldoDaConta ?? valorMaximo ?? null;
    if (teto !== null && valorNum > teto) {
      toast.error(`O valor não pode ser maior que o saldo do título (${formatCurrency(teto)})`);
      return;
    }
    // Só gera chave nova quando não há intenção pendente: confirmar de novo a
    // mesma transferência (o fluxo de retentativa) mantém a chave anterior.
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = `pix_${crypto.randomUUID()}`;
    setConfirmOpen(true);
  };

  const handleTransferir = async () => {
    if (!empresaId) {
      toast.error('Empresa não identificada');
      return;
    }
    if (!contaPagarId) {
      toast.error('Escolha o título (conta a pagar) que este PIX está pagando');
      return;
    }
    setConfirmOpen(false);
    const idempotencyKey = idempotencyKeyRef.current ?? `pix_${crypto.randomUUID()}`;
    idempotencyKeyRef.current = idempotencyKey;
    try {
      await transferirPix.mutateAsync({
        valor: parseFloat(valor),
        chave_pix: chavePix,
        tipo_chave: tipoChave,
        descricao: descricao || undefined,
        empresa_id: empresaId,
        conta_pagar_id: contaPagarId,
        idempotency_key: idempotencyKey,
      });
      idempotencyKeyRef.current = null;
      setValor('');
      setChavePix('');
      setDescricao('');
      setRecusa(null);
      onOpenChange(false);
    } catch (err) {
      // Recusa de negócio: a mensagem do servidor já diz o motivo (chave
      // bloqueada no Singu, chave fora do cadastro, titular diferente, alçada).
      // Fica no diálogo, porque só o toast some antes de o usuário ler.
      const motivo = motivoDaRecusa(err);
      if (motivo === 'checagem_indisponivel') setRecusa(TEXTO_CHECAGEM_INDISPONIVEL);
      else if (motivo) setRecusa((err as Error).message || motivo);
      // handled by hook
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Transferência Pix</DialogTitle>
            <DialogDescription>
              Pix de fornecedor, a partir de um título em Contas a Pagar e da chave PIX cadastrada e
              validada no sistema.
            </DialogDescription>
          </DialogHeader>

          <EmpresaDaOperacao empresaId={empresaId} />

          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="pix-titulo">Título (conta a pagar) *</Label>
              {/* Lista simples e não `Command`/cmdk: o cmdk rola a opção com
                  scrollIntoView, que o jsdom não tem, e o teste do diálogo
                  quebrava antes de exercitar o envio. */}
              <Popover open={escolhaOpen} onOpenChange={setEscolhaOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={escolhaOpen}
                    id="pix-titulo"
                    aria-label="Título (conta a pagar)"
                    aria-controls="pix-titulos-lista"
                    className="w-full justify-between font-normal"
                    disabled={!empresaId}
                  >
                    <span className="truncate">
                      {contaEscolhida
                        ? `${contaEscolhida.descricao} — ${formatCurrency(saldoDaConta ?? 0)}`
                        : carregandoContas
                          ? 'Carregando títulos...'
                          : 'Escolha o título em aberto'}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0" align="start">
                  <Input
                    aria-label="Buscar título"
                    placeholder="Buscar por descrição ou fornecedor..."
                    className="rounded-none border-0 border-b focus-visible:ring-0"
                    value={buscaTitulo}
                    onChange={(e) => setBuscaTitulo(e.target.value)}
                  />
                  <div id="pix-titulos-lista" className="max-h-64 overflow-auto p-1" role="listbox">
                    {contasFiltradas.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-muted-foreground">
                        Nenhum título em aberto para esta empresa.
                      </p>
                    ) : (
                      contasFiltradas.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected={contaPagarId === c.id}
                          className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
                          onClick={() => {
                            setContaPagarId(c.id);
                            setEscolhaOpen(false);
                            setRecusa(null);
                          }}
                        >
                          <Check
                            className={cn(
                              'h-4 w-4 shrink-0',
                              contaPagarId === c.id ? 'opacity-100' : 'opacity-0'
                            )}
                          />
                          <span className="truncate">
                            {c.descricao}
                            {c.fornecedor_nome ? ` · ${c.fornecedor_nome}` : ''}
                          </span>
                          <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">
                            {formatCurrency(c.valor - (c.valor_pago || 0))}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Valor (R$) *</Label>
              <Input
                aria-label="Valor (R$)"
                type="number"
                step="0.01"
                min="0.01"
                max={saldoDaConta ?? valorMaximo ?? undefined}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="100.00"
              />
              {saldoDaConta !== null && (
                <p className="text-xs text-muted-foreground">
                  Saldo do título: {formatCurrency(saldoDaConta)}
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1 space-y-2">
                <Label>Tipo</Label>
                <Select value={tipoChave} onValueChange={setTipoChave}>
                  <SelectTrigger aria-label="Tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CPF">CPF</SelectItem>
                    <SelectItem value="CNPJ">CNPJ</SelectItem>
                    <SelectItem value="EMAIL">Email</SelectItem>
                    <SelectItem value="PHONE">Telefone</SelectItem>
                    <SelectItem value="EVP">Aleatória</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-2">
                <Label className="flex justify-between">
                  Chave Pix *
                  {isValidKey === true && (
                    <span className="text-[10px] text-success flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Válida
                    </span>
                  )}
                  {isValidKey === false && (
                    <span className="text-[10px] text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> Inválida
                    </span>
                  )}
                </Label>
                <Input
                  value={chavePix}
                  onChange={(e) => setChavePix(e.target.value)}
                  placeholder="Chave Pix do destinatário"
                  className={
                    isValidKey === false ? 'border-destructive focus-visible:ring-destructive' : ''
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                aria-label="Descrição"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descrição da transferência..."
                rows={2}
              />
            </div>
            {recusa && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{recusa}</span>
              </p>
            )}
            <Button
              className="w-full"
              onClick={handleConfirmar}
              disabled={transferirPix.isPending || !contaPagarId || !chavePix || !valor}
            >
              {transferirPix.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Transferindo...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" /> Enviar Pix
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar Transferência Pix"
        message={`Tem certeza que deseja transferir R$ ${parseFloat(valor || '0').toFixed(2)} para a chave ${chavePix}${contaEscolhida ? `, pagando o título ${contaEscolhida.descricao}` : ''}${empresaNome ? `, saindo da conta de ${empresaNome}` : ''}? Esta ação não pode ser desfeita.`}
        type="danger"
        confirmText="Sim, Transferir"
        onConfirm={handleTransferir}
        isLoading={transferirPix.isPending}
      />
    </>
  );
}
