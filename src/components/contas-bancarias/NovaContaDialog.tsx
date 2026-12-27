import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { codigoCompe } from '@/lib/bancos/codigo-compe';
import { useBankAccountMutations } from '@/hooks/useBankAccounts';
import type { ContaBancaria } from '@/hooks/useFinancialData';

interface Empresa {
  id: string;
  nome_fantasia?: string | null;
  razao_social: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresas: Empresa[];
  bancos: string[];
  /** Quando informada, o diálogo edita esta conta (saldos e empresa não mudam). */
  contaEmEdicao?: ContaBancaria;
}

export function NovaContaDialog({ open, onOpenChange, empresas, bancos, contaEmEdicao }: Props) {
  const queryClient = useQueryClient();
  const { update } = useBankAccountMutations();
  const [empresaId, setEmpresaId] = useState(contaEmEdicao?.empresa_id ?? '');
  const [banco, setBanco] = useState(contaEmEdicao?.banco ?? '');
  const [agencia, setAgencia] = useState(contaEmEdicao?.agencia ?? '');
  const [conta, setConta] = useState(contaEmEdicao?.conta ?? '');
  const [tipo, setTipo] = useState(contaEmEdicao?.tipo_conta ?? 'corrente');
  const [saldo, setSaldo] = useState('0');
  const [loading, setLoading] = useState(false);
  const opcoesBanco = !banco || bancos.includes(banco) ? bancos : [...bancos, banco];

  const handleSubmit = async () => {
    if (!empresaId || !banco || !conta) {
      toast.error('Preencha os campos obrigatórios (Empresa, Banco, Conta)');
      return;
    }

    const codigoBanco =
      contaEmEdicao && banco === contaEmEdicao.banco
        ? (contaEmEdicao.codigo_banco ?? codigoCompe(banco))
        : codigoCompe(banco);
    if (!codigoBanco) {
      toast.error(`Banco sem código COMPE cadastrado: ${banco}`);
      return;
    }

    setLoading(true);
    if (contaEmEdicao) {
      try {
        await update({
          id: contaEmEdicao.id,
          data: { banco, codigo_banco: codigoBanco, agencia, conta, tipo_conta: tipo },
        });
        queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] });
        onOpenChange(false);
      } catch {
        // o hook já avisa o erro
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const { error } = await supabase.from('contas_bancarias').insert({
        empresa_id: empresaId,
        banco,
        codigo_banco: codigoBanco,
        agencia,
        conta,
        tipo_conta: tipo,
        saldo_inicial: parseFloat(saldo) || 0,
        saldo_atual: parseFloat(saldo) || 0,
        saldo_disponivel: parseFloat(saldo) || 0,
        ativo: true,
      });

      if (error) throw error;
      toast.success('Conta bancária adicionada com sucesso');
      queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] });
      onOpenChange(false);
      // Reset form
      setEmpresaId('');
      setBanco('');
      setAgencia('');
      setConta('');
      setSaldo('0');
    } catch (err) {
      toast.error('Erro ao adicionar conta: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {!contaEmEdicao && (
        <DialogTrigger asChild>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Nova Conta
          </Button>
        </DialogTrigger>
      )}
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {contaEmEdicao ? 'Editar Conta Bancária' : 'Adicionar Conta Bancária'}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {!contaEmEdicao && (
            <div className="grid gap-2">
              <Label>Empresa (Tenant CNPJ)</Label>
              <Select value={empresaId} onValueChange={setEmpresaId}>
                <SelectTrigger aria-label="Empresa (Tenant CNPJ)">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map((empresa) => (
                    <SelectItem key={empresa.id} value={empresa.id}>
                      {empresa.nome_fantasia || empresa.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-2">
            <Label>Banco</Label>
            <Select value={banco} onValueChange={setBanco}>
              <SelectTrigger aria-label="Banco">
                <SelectValue placeholder="Selecione o banco" />
              </SelectTrigger>
              <SelectContent>
                {opcoesBanco.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Agência</Label>
              <Input
                aria-label="Agência"
                placeholder="0000"
                value={agencia}
                onChange={(e) => setAgencia(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Conta</Label>
              <Input
                aria-label="Conta"
                placeholder="00000-0"
                value={conta}
                onChange={(e) => setConta(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Tipo de Conta</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger aria-label="Tipo de Conta">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="corrente">Conta Corrente</SelectItem>
                <SelectItem value="poupanca">Poupança</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!contaEmEdicao && (
            <div className="grid gap-2">
              <Label>Saldo Inicial</Label>
              <Input
                aria-label="Saldo Inicial"
                type="number"
                placeholder="0,00"
                value={saldo}
                onChange={(e) => setSaldo(e.target.value)}
              />
            </div>
          )}
          <Button className="w-full mt-2" onClick={handleSubmit} disabled={loading}>
            {contaEmEdicao
              ? loading
                ? 'Salvando...'
                : 'Salvar Alterações'
              : loading
                ? 'Adicionando...'
                : 'Adicionar Conta'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
