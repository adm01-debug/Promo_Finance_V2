import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { UserPlus } from 'lucide-react';
import { EmpresaDaOperacao } from '@/components/empresa/EscolhaDaEmpresa';
import { useConfirmarPorEmpresa } from '@/hooks/useConfirmarPorEmpresa';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { useAsaas } from '@/hooks/useAsaas';
import type { AsaasBillingType } from '@/hooks/useAsaas.types';
import { toast } from 'sonner';
import { NovoClienteAsaasForm } from './NovoClienteAsaasForm';
import type { Props } from './NovaCobrancaDialog.types';
import { NovaCobrancaDialogVincularContaReceber } from './NovaCobrancaDialogVincularContaReceber';

export function NovaCobrancaDialog({ open, onOpenChange, empresaId }: Props) {
  const { customers, criarCliente, criarCobranca } = useAsaas(empresaId);
  const { confirmarPorEmpresa, confirmDialog } = useConfirmarPorEmpresa(empresaId);

  const [tab, setTab] = useState<'cobranca' | 'cliente'>('cobranca');

  // Form state - cobrança
  const [tipo, setTipo] = useState<AsaasBillingType>('boleto');
  const [customerId, setCustomerId] = useState('');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [descricao, setDescricao] = useState('');
  const [contaReceberId, setContaReceberId] = useState('');

  // Parcelamento
  const [parcelas, setParcelas] = useState('');

  // Juros, Multa, Desconto
  const [juros, setJuros] = useState('');
  const [multa, setMulta] = useState('');
  const [descontoValor, setDescontoValor] = useState('');
  const [descontoDias, setDescontoDias] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [splitWalletId, setSplitWalletId] = useState('');
  const [splitPercent, setSplitPercent] = useState('');

  // Cartão de crédito
  const [cardHolderName, setCardHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiryMonth, setCardExpiryMonth] = useState('');
  const [cardExpiryYear, setCardExpiryYear] = useState('');
  const [cardCcv, setCardCcv] = useState('');
  const [cardEmail, setCardEmail] = useState('');
  const [cardCpfCnpj, setCardCpfCnpj] = useState('');
  const [cardCep, setCardCep] = useState('');
  const [cardPhone, setCardPhone] = useState('');

  // Form state - novo cliente
  const [nomeCliente, setNomeCliente] = useState('');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [emailCliente, setEmailCliente] = useState('');
  const [telefoneCliente, setTelefoneCliente] = useState('');

  // Fetch pending receivables to link
  const { data: pendencias } = useQuery({
    queryKey: ['contas-receber-pendentes', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('contas_receber')
        .select('id, descricao, valor, data_vencimento')
        .eq('empresa_id', empresaId)
        // 'vencido' incluido: o titulo em atraso e justamente o que se quer cobrar.
        .in('status', ['pendente', 'vencido'])
        .order('data_vencimento', { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!empresaId && open,
  });

  const handleSelectPendencia = (id: string) => {
    const pendencia = pendencias?.find((p) => p.id === id);
    if (pendencia) {
      setContaReceberId(id);
      setValor(String(pendencia.valor));
      setVencimento(pendencia.data_vencimento);
      setDescricao(pendencia.descricao || '');
    } else {
      setContaReceberId('');
    }
  };

  const resetForm = () => {
    setTipo('boleto');
    setCustomerId('');
    setValor('');
    setVencimento('');
    setDescricao('');
    setContaReceberId('');
    setParcelas('');
    setJuros('');
    setMulta('');
    setDescontoValor('');
    setDescontoDias('');
    setShowAdvanced(false);
    setCardHolderName('');
    setCardNumber('');
    setCardExpiryMonth('');
    setCardExpiryYear('');
    setCardCcv('');
    setCardEmail('');
    setCardCpfCnpj('');
    setCardCep('');
    setCardPhone('');
    setNomeCliente('');
    setCpfCnpj('');
    setEmailCliente('');
    setTelefoneCliente('');
  };

  const handleCriarCliente = async () => {
    if (!empresaId || !nomeCliente || !cpfCnpj) {
      toast.error('Preencha nome e CPF/CNPJ');
      return;
    }

    const cleanCpfCnpj = cpfCnpj.replace(/\D/g, '');
    if (cleanCpfCnpj.length !== 11 && cleanCpfCnpj.length !== 14) {
      toast.error('CPF deve ter 11 dígitos ou CNPJ deve ter 14 dígitos');
      return;
    }

    try {
      await criarCliente.mutateAsync({
        empresa_id: empresaId,
        nome: nomeCliente,
        cpf_cnpj: cleanCpfCnpj,
        email: emailCliente || undefined,
        telefone: telefoneCliente || undefined,
      });
      setTab('cobranca');
      setNomeCliente('');
      setCpfCnpj('');
      setEmailCliente('');
      setTelefoneCliente('');
    } catch {
      // handled by hook
    }
  };

  const handleCriarCobranca = async () => {
    if (!empresaId || !customerId || !valor || !vencimento) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }

    const valorNum = parseFloat(valor);
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.error('Valor deve ser maior que zero');
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(vencimento + 'T00:00:00');
    if (dueDate < today) {
      toast.error('Data de vencimento não pode ser no passado');
      return;
    }

    const parcelasNum = parcelas && parcelas !== '1' ? parseInt(parcelas) : undefined;
    if (parcelasNum !== undefined && (parcelasNum < 2 || parcelasNum > 12)) {
      toast.error('Parcelas devem ser entre 2 e 12');
      return;
    }

    if (tipo === 'credit_card') {
      if (
        !cardHolderName ||
        !cardNumber ||
        !cardExpiryMonth ||
        !cardExpiryYear ||
        !cardCcv ||
        !cardEmail ||
        !cardCpfCnpj
      ) {
        toast.error('Preencha todos os dados do cartão de crédito');
        return;
      }
    }

    confirmarPorEmpresa(
      'Emitir a cobrança',
      `${formatCurrency(valorNum)}, com vencimento em ${formatDate(vencimento)}.`,
      () => emitir(valorNum, parcelasNum)
    );
  };

  const emitir = async (valorNum: number, parcelasNum: number | undefined) => {
    if (!empresaId) return;
    try {
      await criarCobranca.mutateAsync({
        empresa_id: empresaId,
        asaas_customer_id: customerId,
        tipo,
        valor: valorNum,
        data_vencimento: vencimento,
        descricao: descricao || undefined,
        parcelas: parcelasNum,
        valor_parcela: parcelasNum ? valorNum / parcelasNum : undefined,
        juros: juros ? parseFloat(juros) : undefined,
        multa: multa ? parseFloat(multa) : undefined,
        desconto_valor: descontoValor ? parseFloat(descontoValor) : undefined,
        desconto_dias: descontoDias ? parseInt(descontoDias) : undefined,
        desconto_tipo: descontoValor ? 'FIXED' : undefined,
        split:
          showSplit && splitWalletId && splitPercent
            ? [
                {
                  walletId: splitWalletId,
                  percentualValue: parseFloat(splitPercent),
                },
              ]
            : undefined,
        ...(tipo === 'credit_card'
          ? {
              cartao: {
                holder_name: cardHolderName,
                number: cardNumber.replace(/\s/g, ''),
                expiry_month: cardExpiryMonth,
                expiry_year: cardExpiryYear,
                ccv: cardCcv,
              },
              email: cardEmail,
              cpf_cnpj: cardCpfCnpj.replace(/\D/g, ''),
              cep: cardCep.replace(/\D/g, ''),
              telefone: cardPhone,
            }
          : {}),
        conta_receber_id: contaReceberId || undefined,
      });
      resetForm();
      onOpenChange(false);
    } catch {
      // handled by hook
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          onOpenChange(v);
          if (!v) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova Cobrança ASAAS</DialogTitle>
            <DialogDescription>
              Emita uma cobrança real por Boleto, Pix ou Cartão de Crédito
            </DialogDescription>
          </DialogHeader>

          <EmpresaDaOperacao empresaId={empresaId} />

          <Tabs value={tab} onValueChange={(v) => setTab(v as 'cobranca' | 'cliente')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="cobranca">Cobrança</TabsTrigger>
              <TabsTrigger value="cliente">
                <UserPlus className="h-3.5 w-3.5 mr-1" /> Novo Cliente
              </TabsTrigger>
            </TabsList>

            <NovaCobrancaDialogVincularContaReceber
              tipo={tipo}
              setTipo={setTipo}
              contaReceberId={contaReceberId}
              handleSelectPendencia={handleSelectPendencia}
              pendencias={pendencias}
              customers={customers}
              setTab={setTab}
              customerId={customerId}
              setCustomerId={setCustomerId}
              valor={valor}
              setValor={setValor}
              vencimento={vencimento}
              setVencimento={setVencimento}
              parcelas={parcelas}
              setParcelas={setParcelas}
              cardHolderName={cardHolderName}
              setCardHolderName={setCardHolderName}
              cardNumber={cardNumber}
              setCardNumber={setCardNumber}
              cardExpiryMonth={cardExpiryMonth}
              setCardExpiryMonth={setCardExpiryMonth}
              cardExpiryYear={cardExpiryYear}
              setCardExpiryYear={setCardExpiryYear}
              cardCcv={cardCcv}
              setCardCcv={setCardCcv}
              cardEmail={cardEmail}
              setCardEmail={setCardEmail}
              cardCpfCnpj={cardCpfCnpj}
              setCardCpfCnpj={setCardCpfCnpj}
              cardCep={cardCep}
              setCardCep={setCardCep}
              cardPhone={cardPhone}
              setCardPhone={setCardPhone}
              descricao={descricao}
              setDescricao={setDescricao}
              showAdvanced={showAdvanced}
              setShowAdvanced={setShowAdvanced}
              juros={juros}
              setJuros={setJuros}
              multa={multa}
              setMulta={setMulta}
              descontoValor={descontoValor}
              setDescontoValor={setDescontoValor}
              descontoDias={descontoDias}
              setDescontoDias={setDescontoDias}
              showSplit={showSplit}
              setShowSplit={setShowSplit}
              splitWalletId={splitWalletId}
              setSplitWalletId={setSplitWalletId}
              splitPercent={splitPercent}
              setSplitPercent={setSplitPercent}
              handleCriarCobranca={handleCriarCobranca}
              criarCobranca={criarCobranca}
            />

            <TabsContent value="cliente">
              <NovoClienteAsaasForm
                nomeCliente={nomeCliente}
                setNomeCliente={setNomeCliente}
                cpfCnpj={cpfCnpj}
                setCpfCnpj={setCpfCnpj}
                emailCliente={emailCliente}
                setEmailCliente={setEmailCliente}
                telefoneCliente={telefoneCliente}
                setTelefoneCliente={setTelefoneCliente}
                isPending={criarCliente.isPending}
                onCreate={handleCriarCliente}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </>
  );
}
