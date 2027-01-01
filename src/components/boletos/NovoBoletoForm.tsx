import { useMemo, useState, useEffect } from 'react';
import { Barcode, RefreshCw } from 'lucide-react';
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
import { toast } from 'sonner';
import { NovoBoletoData } from '@/hooks/useBoletos.types';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { parseCurrencyInput } from '@/lib/formatters';
import { EmpresaActionPicker } from '@/components/empresa/EmpresaActionPicker';
import { empresasParaCandidatas } from '@/lib/tributario/empresa-candidata';
import { useRbt12PorEmpresa } from '@/hooks/financial/useRbt12PorEmpresa';
import { useMargemPorEmpresa } from '@/hooks/financial/useMargemPorEmpresa';
import { useRascunhoEstado } from '@/hooks/useRascunhoEstado';
import { RascunhoBanner } from '@/components/shared/RascunhoBanner';

interface NovoBoletoFormProps {
  onClose: () => void;
  empresas:
    | Array<{
        id: string;
        razao_social: string;
        cnpj: string | null;
        nome_fantasia?: string | null;
        regime_tributario?: string | null;
        ativo?: boolean | null;
        rbt12?: number | null;
      }>
    | undefined;
  contasBancarias:
    | Array<{ id: string; banco: string; agencia: string; conta: string; empresa_id: string }>
    | undefined;
  onSubmit: (data: NovoBoletoData, opcoes?: { onSuccess?: () => void }) => void;
  isCreating: boolean;
}

export function NovoBoletoForm({
  onClose,
  empresas,
  contasBancarias,
  onSubmit,
  isCreating,
}: NovoBoletoFormProps) {
  const [formData, setFormData] = useState({
    sacado_nome: '',
    sacado_cpf_cnpj: '',
    valor: '',
    vencimento: '',
    conta_bancaria_id: '',
    empresa_id: '',
    descricao: '',
    conta_receber_id: '',
    conta_pagar_id: '',
  });

  const { data: rbt12PorEmpresaMap } = useRbt12PorEmpresa();
  const { data: margemPorEmpresaMap } = useMargemPorEmpresa();
  const { candidatas: empresasCandidatas, avisos: avisosEmpresa } = useMemo(
    () =>
      empresasParaCandidatas(
        (empresas ?? []).map((empresa) => ({
          ...empresa,
          rbt12: rbt12PorEmpresaMap?.[empresa.id] ?? empresa.rbt12 ?? null,
          margem_media: margemPorEmpresaMap?.[empresa.id] ?? null,
        }))
      ),
    [empresas, rbt12PorEmpresaMap, margemPorEmpresaMap]
  );

  const searchParams = new URLSearchParams(window.location.search);
  const prefillReceberId = searchParams.get('receber_id');
  const prefillPagarId = searchParams.get('pagar_id');

  // Boleto aberto a partir de uma conta já vem preenchido: não usa rascunho.
  const rascunho = useRascunhoEstado({
    tipo: 'boleto',
    valores: formData,
    sujo: Object.values(formData).some((campo) => campo !== ''),
    ativo: !prefillReceberId && !prefillPagarId,
  });

  const { data: prefillData } = useQuery({
    queryKey: ['boleto-prefill', prefillReceberId, prefillPagarId],
    queryFn: async () => {
      if (prefillReceberId) {
        const { data, error: erroLeitura } = await supabase
          .from('contas_receber')
          .select('*')
          .eq('id', prefillReceberId)
          .single();
        if (erroLeitura) throw erroLeitura;
        return { ...data, type: 'receber' };
      }
      if (prefillPagarId) {
        const { data, error: erroLeitura } = await supabase
          .from('contas_pagar')
          .select('*')
          .eq('id', prefillPagarId)
          .single();
        if (erroLeitura) throw erroLeitura;
        return { ...data, type: 'pagar' };
      }
      return null;
    },
    enabled: !!(prefillReceberId || prefillPagarId),
  });

  useEffect(() => {
    if (prefillData) {
      const data = prefillData as {
        type: 'receber' | 'pagar';
        cliente_nome?: string;
        fornecedor_nome?: string;
        valor: number;
        data_vencimento: string;
        empresa_id: string;
        descricao?: string;
        id: string;
        conta_bancaria_id?: string | null;
      };
      setFormData((prev) => ({
        ...prev,
        sacado_nome: (data.type === 'receber' ? data.cliente_nome : data.fornecedor_nome) ?? '',
        valor: data.valor.toString(),
        vencimento: data.data_vencimento,
        empresa_id: data.empresa_id,
        descricao: data.descricao || '',
        conta_receber_id: data.type === 'receber' ? data.id : '',
        conta_pagar_id: data.type === 'pagar' ? data.id : '',
        conta_bancaria_id: data.conta_bancaria_id || '',
      }));
    }
  }, [prefillData]);

  const filteredContas = contasBancarias?.filter(
    (c) => !formData.empresa_id || c.empresa_id === formData.empresa_id
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.empresa_id || !formData.conta_bancaria_id) {
      toast.error('Selecione a empresa e conta bancária');
      return;
    }
    const valor = parseCurrencyInput(formData.valor);
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error('Informe um valor maior que zero');
      return;
    }
    // A tela fecha antes da resposta do provedor: se ele recusar, o rascunho fica.
    rascunho.guardar();
    const boleto: NovoBoletoData = {
      sacado_nome: formData.sacado_nome,
      sacado_cpf_cnpj: formData.sacado_cpf_cnpj,
      valor,
      vencimento: formData.vencimento,
      empresa_id: formData.empresa_id,
      conta_bancaria_id: formData.conta_bancaria_id,
      descricao: formData.descricao || undefined,
      conta_receber_id: formData.conta_receber_id || undefined,
      conta_pagar_id: formData.conta_pagar_id || undefined,
      provider: 'asaas',
    };
    onSubmit(boleto, { onSuccess: rascunho.limpar });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-4">
      <RascunhoBanner
        em={rascunho.oferta?.ts ?? null}
        onRecuperar={() => {
          if (rascunho.oferta) setFormData(rascunho.oferta.valores);
          rascunho.aceitar();
        }}
        onDescartar={rascunho.limpar}
      />
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Label htmlFor="sacado_nome">Pagador/Recebedor</Label>
          <Input
            id="sacado_nome"
            value={formData.sacado_nome}
            onChange={(e) => setFormData({ ...formData, sacado_nome: e.target.value })}
            placeholder="Nome"
            required
          />
        </div>
        <div>
          <Label htmlFor="sacado_cpf_cnpj">CPF/CNPJ</Label>
          <Input
            id="sacado_cpf_cnpj"
            value={formData.sacado_cpf_cnpj}
            onChange={(e) => setFormData({ ...formData, sacado_cpf_cnpj: e.target.value })}
            placeholder="00.000.000/0000-00"
            required={!prefillPagarId}
          />
        </div>
        <div>
          <Label htmlFor="valor">Valor</Label>
          <Input
            id="valor"
            type="number"
            step="0.01"
            value={formData.valor}
            onChange={(e) => setFormData({ ...formData, valor: e.target.value })}
            placeholder="0,00"
            required
          />
        </div>
        <div>
          <Label htmlFor="vencimento">Vencimento</Label>
          <Input
            id="vencimento"
            type="date"
            value={formData.vencimento}
            onChange={(e) => setFormData({ ...formData, vencimento: e.target.value })}
            required
          />
        </div>
        <div>
          <EmpresaActionPicker
            label="Empresa (Cedente/Sacador)"
            value={formData.empresa_id || null}
            onChange={(v) => setFormData({ ...formData, empresa_id: v, conta_bancaria_id: '' })}
            contexto={{
              tipo: 'venda_produto',
              valor: parseCurrencyInput(formData.valor),
            }}
            empresas={empresasCandidatas}
            avisosPorEmpresa={avisosEmpresa}
          />
        </div>
        <div>
          <Label>Conta Bancária</Label>
          <Select
            value={formData.conta_bancaria_id}
            onValueChange={(v) => setFormData({ ...formData, conta_bancaria_id: v })}
            disabled={!formData.empresa_id}
          >
            <SelectTrigger>
              <SelectValue placeholder="Selecione a conta" />
            </SelectTrigger>
            <SelectContent>
              {filteredContas?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.banco} - {c.agencia}/{c.conta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <Label>Descrição (opcional)</Label>
          <Input
            value={formData.descricao}
            onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
            placeholder="Descrição ou referência do boleto"
          />
        </div>
        <div className="col-span-2">
          <Label>Provedor de Emissão</Label>
          <Input value="ASAAS (API Direta)" readOnly aria-describedby="provedor-emissao-ajuda" />
          <p id="provedor-emissao-ajuda" className="mt-1 text-sm text-muted-foreground">
            A emissão depende da confirmação do provedor; o sistema não gera boletos simulados.
          </p>
        </div>
      </div>
      <div className="flex gap-2 pt-4">
        <Button type="submit" className="flex-1 gap-2" disabled={isCreating}>
          {isCreating ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Barcode className="h-4 w-4" />
          )}
          {isCreating ? 'Gerando...' : 'Gerar Boleto'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
