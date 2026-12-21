import { useMemo, useState } from 'react';
import { Calendar, FileText, Tag } from 'lucide-react';
import { CategorizacaoIABadge } from './CategorizacaoIABadge';
import { EmpresaActionPicker } from '@/components/empresa/EmpresaActionPicker';
import { empresasParaCandidatas } from '@/lib/tributario/empresa-candidata';
import { useRbt12PorEmpresa } from '@/hooks/financial/useRbt12PorEmpresa';
import { useMargemPorEmpresa } from '@/hooks/financial/useMargemPorEmpresa';
import { FieldLabel } from '@/components/ui/info-tooltip';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Props } from './ContaReceberFormFields.types';
import { tipoCobrancaOptions } from './ContaReceberFormFields.helpers';
import { ContaReceberFormFieldsCliente } from './ContaReceberFormFieldsCliente';
import { ContaReceberFormFieldsRecorrente } from './ContaReceberFormFieldsRecorrente';
import { ContaReceberFormFieldsCamposCondicionais } from './ContaReceberFormFieldsCamposCondicionais';
import { ContaReceberFormFieldsObservacoes } from './ContaReceberFormFieldsObservacoes';

export function ContaReceberFormFields({
  form,
  isEditing,
  clientes,
  empresas,
  centrosCusto,
  contasBancarias,
  vendedores,
  showClienteSelect,
  setShowClienteSelect,
  onClienteSelect,
  categorias = [],
}: Props) {
  const [clienteSearch, setClienteSearch] = useState('');
  const { data: rbt12PorEmpresaMap } = useRbt12PorEmpresa();
  const { data: margemPorEmpresaMap } = useMargemPorEmpresa();
  const { candidatas: empresasCandidatas, avisos: avisosEmpresa } = useMemo(
    () =>
      empresasParaCandidatas(
        empresas.map((empresa) => ({
          ...empresa,
          rbt12: rbt12PorEmpresaMap?.[empresa.id] ?? empresa.rbt12 ?? null,
          margem_media: margemPorEmpresaMap?.[empresa.id] ?? null,
        }))
      ),
    [empresas, rbt12PorEmpresaMap, margemPorEmpresaMap]
  );

  const filteredClientes = useMemo(() => {
    if (!clienteSearch) return clientes;
    const lower = clienteSearch.toLowerCase();
    return clientes.filter(
      (c) =>
        c.razao_social.toLowerCase().includes(lower) ||
        (c.nome_fantasia && c.nome_fantasia.toLowerCase().includes(lower)) ||
        (c.cnpj_cpf && (c.cnpj_cpf as string).includes(clienteSearch))
    );
  }, [clientes, clienteSearch]);

  const tipoCobranca = form.watch('tipo_cobranca');
  const isRecorrente = form.watch('recorrente');
  const isParcelado = form.watch('parcelado');
  const valorTotal = form.watch('valor');
  const numParcelas = form.watch('numero_parcelas') || 2;
  const valorParcela =
    valorTotal && numParcelas ? Math.round((valorTotal / numParcelas) * 100) / 100 : 0;

  return (
    <>
      {/* Cliente */}
      <ContaReceberFormFieldsCliente
        setShowClienteSelect={setShowClienteSelect}
        showClienteSelect={showClienteSelect}
        clienteSearch={clienteSearch}
        setClienteSearch={setClienteSearch}
        onClienteSelect={onClienteSelect}
        form={form}
        filteredClientes={filteredClientes}
      />

      {/* Empresa e Centro de Custo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormItem>
          <EmpresaActionPicker
            label="Empresa — por qual CNPJ este recebimento?"
            value={form.watch('empresa_id') ?? null}
            onChange={(id) => form.setValue('empresa_id', id, { shouldValidate: true })}
            contexto={{
              tipo: 'venda_produto',
              valor: Number(form.watch('valor')) || 0,
              contraparteId: form.watch('cliente_id'),
            }}
            empresas={empresasCandidatas}
            avisosPorEmpresa={avisosEmpresa}
          />
          <FormMessage />
        </FormItem>
        <FormField
          control={form.control}
          name="centro_custo_id"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="Centro de Custo"
                tooltip="Classificação para controle de receitas por área"
              />
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione (opcional)" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {centrosCusto.map((cc) => (
                    <SelectItem key={cc.id} value={cc.id}>
                      {cc.codigo} - {cc.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Categoria */}
      <FormField
        control={form.control}
        name="categoria_id"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between">
              <FieldLabel
                label="Categoria"
                tooltip="Classificação da receita para relatórios gerenciais"
              />
              <CategorizacaoIABadge
                despesa={{
                  descricao: form.watch('descricao') || '',
                  valor: form.watch('valor') || 0,
                  cliente_nome: form.watch('cliente_nome') || '',
                  data_vencimento: form.watch('data_vencimento') || '',
                }}
                categoriaAtual={categorias.find((c) => c.id === field.value)?.nome}
                onAplicar={(cat) => {
                  const matched = categorias.find(
                    (c) => c.nome.toLowerCase() === cat.categoria.toLowerCase()
                  );
                  if (matched) form.setValue('categoria_id', matched.id);
                }}
              />
            </div>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Vendedor */}
      {vendedores.length > 0 && (
        <FormField
          control={form.control}
          name="vendedor_id"
          render={({ field }) => (
            <FormItem>
              <FieldLabel label="Vendedor" tooltip="Vendedor responsável por esta conta" />
              <Select onValueChange={field.onChange} value={field.value || ''}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um vendedor" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {vendedores.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {/* Descrição */}
      <FormField
        control={form.control}
        name="descricao"
        render={({ field }) => (
          <FormItem>
            <FieldLabel label="Descrição" required tooltip="Detalhamento do recebível" />
            <FormControl>
              <div className="relative group">
                <FileText className="absolute left-4 top-4 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Textarea
                  {...field}
                  placeholder="Descrição do recebível"
                  className="pl-12 min-h-[100px] rounded-xl bg-card/5 border-line-2 p-4"
                />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Valor e Tipo de Cobrança */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="valor"
          render={({ field }) => (
            <FormItem>
              <FieldLabel label="Valor" required tooltip="Valor a receber em reais" />
              <FormControl>
                <div className="relative group">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors text-sm font-bold">
                    R$
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    {...field}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    placeholder="0,00"
                    className="pl-12 h-12 rounded-xl bg-card/5 border-line-2 font-bold"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tipo_cobranca"
          render={({ field }) => (
            <FormItem>
              <FieldLabel label="Tipo de Cobrança" tooltip="Forma como o cliente irá pagar" />
              <div className="flex gap-2 flex-wrap">
                {tipoCobrancaOptions.map((option) => {
                  const Icon = option.icon;
                  const isSelected = field.value === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      variant={isSelected ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => field.onChange(option.value)}
                      className={cn(
                        'h-10 px-4 rounded-xl gap-2 transition-all border-line-2',
                        isSelected
                          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20'
                          : 'bg-card/5 hover:bg-card/10 text-muted-foreground'
                      )}
                    >
                      <Icon className="h-4 w-4" />{' '}
                      <span className="text-[10px] font-black uppercase tracking-widest">
                        {option.label}
                      </span>
                    </Button>
                  );
                })}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Datas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="data_vencimento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data de Vencimento *</FormLabel>
              <FormControl>
                <div className="relative group">
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    type="date"
                    {...field}
                    className="pl-12 h-12 rounded-xl bg-card/5 border-line-2"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="data_emissao"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data de Emissão</FormLabel>
              <FormControl>
                <div className="relative group">
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    type="date"
                    {...field}
                    className="pl-12 h-12 rounded-xl bg-card/5 border-line-2"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Recorrência + Parcelamento */}
      {!isEditing && (
        <ContaReceberFormFieldsRecorrente
          isRecorrente={isRecorrente}
          form={form}
          isParcelado={isParcelado}
          valorTotal={valorTotal}
          numParcelas={numParcelas}
          valorParcela={valorParcela}
        />
      )}

      {/* Conta Bancária e Documento */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="conta_bancaria_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Conta Bancária</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione (opcional)" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {contasBancarias.map((cb) => (
                    <SelectItem key={cb.id} value={cb.id}>
                      {cb.banco} - Ag: {cb.agencia} / CC: {cb.conta}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="numero_documento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Número do Documento</FormLabel>
              <FormControl>
                <div className="relative group">
                  <Tag className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    {...field}
                    placeholder="NF, Fatura, etc."
                    className="pl-12 h-12 rounded-xl bg-card/5 border-line-2"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Campos condicionais */}
      <ContaReceberFormFieldsCamposCondicionais tipoCobranca={tipoCobranca} form={form} />

      {/* Observações */}
      <ContaReceberFormFieldsObservacoes form={form} />
    </>
  );
}
