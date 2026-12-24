import { type FieldValues, type UseFormReturn } from 'react-hook-form';
import { User, Building2, Mail, Phone, MapPin, FileText, CreditCard } from 'lucide-react';
import { FieldLabel } from '@/components/ui/info-tooltip';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useState } from 'react';
import { toast } from 'sonner';
import { BotaoBuscarCnpj } from '@/components/shared/BotaoBuscarCnpj';
import { SituacaoCadastralBadge } from '@/components/shared/SituacaoCadastralBadge';
import { descreverSituacao } from '@/components/shared/situacao-cadastral.utils';
import { mapearCnpjParaCadastro } from '@/lib/cadastro/mapear-cnpj-cadastro';
import { preencherCamposVazios } from '@/lib/cadastro/preencher-campos';
import { useSituacaoCadastral } from '@/hooks/useSituacaoCadastral';
import type { CnpjaLookupResult } from '@/hooks/useCnpjaLookup';
import { maskCnpjCpf, maskPhone } from '@/lib/masks';

<<<<<<< HEAD
interface Props {
  form: UseFormReturn<FieldValues>;
}

/** Campos do cadastro que a consulta de CNPJ pode preencher. */
=======
interface SeloCnpjProps {
  cnpj: string;
  consulta: CnpjaLookupResult | null;
  onResultado: (resultado: CnpjaLookupResult) => void;
}

/**
 * Selo de situação cadastral + busca de CNPJ do cadastro.
 * A situação aparece já na abertura do formulário (lida do cache) e passa a
 * refletir a consulta manual assim que ela responde.
 */
function SeloCnpj({ cnpj, consulta, onResultado }: SeloCnpjProps) {
  const conhecida = useSituacaoCadastral(cnpj);
  const situacao = consulta?.data.situacaoCadastral ?? conhecida.data?.situacao ?? null;
  const consultadoEm = consulta?.cachedAt ?? conhecida.data?.consultadoEm ?? null;
  const origem = consulta ? (consulta.cached ? 'cache' : null) : 'cache';
  const estilo = descreverSituacao(situacao);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} />
        {situacao && (
          <SituacaoCadastralBadge situacao={situacao} consultadoEm={consultadoEm} origem={origem} />
        )}
        {consulta && <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} forcarReconsulta />}
      </div>
      {estilo.grupo === 'encerrada' && (
        <p className="text-sm text-destructive">
          Situação "{estilo.rotulo}" na Receita: não faturar nem emitir nota para este documento sem
          confirmar antes a regularização.
        </p>
      )}
    </div>
  );
}

/** Campos do cliente que a consulta de CNPJ pode preencher. */
>>>>>>> 1f490d4fd (feat(fis35): selo de situacao cadastral na abertura do cadastro, lido do cache)
const CAMPOS_DO_CNPJ = [
  'razao_social',
  'nome_fantasia',
  'endereco',
  'cidade',
  'estado',
  'ramo_atividade',
];

interface SeloCnpjProps {
  cnpj: string;
  consulta: CnpjaLookupResult | null;
  onResultado: (resultado: CnpjaLookupResult) => void;
}

/**
 * Selo de situação cadastral + busca de CNPJ do cadastro.
 * A situação aparece já na abertura do formulário (lida do cache) e passa a
 * refletir a consulta manual assim que ela responde.
 */
function SeloCnpj({ cnpj, consulta, onResultado }: SeloCnpjProps) {
  const conhecida = useSituacaoCadastral(cnpj);
  const situacao = consulta?.data.situacaoCadastral ?? conhecida.data?.situacao ?? null;
  const consultadoEm = consulta?.cachedAt ?? conhecida.data?.consultadoEm ?? null;
  const origem = consulta ? (consulta.cached ? 'cache' : null) : 'cache';
  const estilo = descreverSituacao(situacao);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} />
        {situacao && (
          <SituacaoCadastralBadge situacao={situacao} consultadoEm={consultadoEm} origem={origem} />
        )}
        {consulta && <BotaoBuscarCnpj cnpj={cnpj} onResultado={onResultado} forcarReconsulta />}
      </div>
      {estilo.grupo === 'encerrada' && (
        <p className="text-sm text-destructive">
          Situação “{estilo.rotulo}” na Receita: não faturar nem emitir nota para este documento sem
          confirmar antes a regularização.
        </p>
      )}
    </div>
  );
}

export function ClienteFormFields({ form }: Props) {
  const [consulta, setConsulta] = useState<CnpjaLookupResult | null>(null);

  const aplicarConsulta = (resultado: CnpjaLookupResult) => {
    setConsulta(resultado);
    const { preenchidos, mantidos } = preencherCamposVazios(
      form,
      mapearCnpjParaCadastro(resultado.data),
      CAMPOS_DO_CNPJ
    );
    if (preenchidos.length > 0) {
      toast.success(`Cadastro preenchido com os dados da Receita (${preenchidos.length} campo(s))`);
    }
    if (mantidos.length > 0) {
      toast.info('Campos já preenchidos foram mantidos. Use "Atualizar" para trocar o valor.');
    }
  };

  return (
    <>
      {/* Razão Social e Nome Fantasia */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="razao_social"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="Razão Social"
                required
                tooltip="Nome oficial registrado da empresa ou pessoa física"
              />
              <FormControl>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input {...field} placeholder="Razão social" className="pl-10" />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="nome_fantasia"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="Nome Fantasia"
                tooltip="Nome comercial pelo qual a empresa é conhecida"
              />
              <FormControl>
                <Input {...field} placeholder="Nome fantasia (opcional)" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* CNPJ/CPF e Contato */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="cnpj_cpf"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="CNPJ/CPF"
                tooltip="Documento de identificação fiscal. Validação automática"
              />
              <FormControl>
                <div className="relative">
                  <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    {...field}
                    placeholder="00.000.000/0000-00"
                    className="pl-10"
                    onChange={(e) => field.onChange(maskCnpjCpf(e.target.value))}
                    maxLength={18}
                  />
                </div>
              </FormControl>
<<<<<<< HEAD
=======
              <SeloCnpj
                cnpj={String(field.value ?? '')}
                consulta={consulta}
                onResultado={aplicarConsulta}
              />
>>>>>>> 1f490d4fd (feat(fis35): selo de situacao cadastral na abertura do cadastro, lido do cache)
              <FormMessage />
              <SeloCnpj
                cnpj={String(field.value ?? '')}
                consulta={consulta}
                onResultado={aplicarConsulta}
              />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="contato"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="Pessoa de Contato"
                tooltip="Nome do responsável pelo relacionamento comercial"
              />
              <FormControl>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input {...field} placeholder="Nome do contato" className="pl-10" />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Email e Telefone */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FieldLabel label="E-mail" tooltip="E-mail principal para comunicações e cobranças" />
              <FormControl>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    {...field}
                    type="email"
                    placeholder="email@exemplo.com"
                    className="pl-10"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="telefone"
          render={({ field }) => (
            <FormItem>
              <FieldLabel label="Telefone" tooltip="Número de contato com DDD" />
              <FormControl>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    {...field}
                    placeholder="(00) 00000-0000"
                    className="pl-10"
                    onChange={(e) => field.onChange(maskPhone(e.target.value))}
                    maxLength={15}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Endereço */}
      <FormField
        control={form.control}
        name="endereco"
        render={({ field }) => (
          <FormItem>
            <FieldLabel
              label="Endereço"
              tooltip="Endereço completo para correspondência e entrega"
            />
            <FormControl>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input {...field} placeholder="Rua, número, bairro" className="pl-10" />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Cidade, Estado e Ramo de Atividade */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <FormField
          control={form.control}
          name="cidade"
          render={({ field }) => (
            <FormItem className="md:col-span-1">
              <FormLabel>Cidade</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Cidade" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="estado"
          render={({ field }) => (
            <FormItem className="md:col-span-1">
              <FormLabel>UF</FormLabel>
              <FormControl>
                <Input {...field} placeholder="SP" maxLength={2} className="uppercase" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="ramo_atividade"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>Ramo de Atividade</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Ex: Varejo, Tecnologia, Serviços" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Limite de Crédito */}
      <FormField
        control={form.control}
        name="limite_credito"
        render={({ field }) => (
          <FormItem>
            <FieldLabel
              label="Limite de Crédito"
              tooltip="Valor máximo de crédito concedido ao cliente para compras a prazo"
            />
            <FormControl>
              <div className="relative">
                <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...field}
                  onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                  placeholder="0,00"
                  className="pl-10"
                />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Observações */}
      <FormField
        control={form.control}
        name="observacoes"
        render={({ field }) => (
          <FormItem>
            <FieldLabel
              label="Observações"
              tooltip="Notas internas sobre o cliente (não visíveis externamente)"
            />
            <FormControl>
              <Textarea
                {...field}
                placeholder="Observações adicionais (opcional)"
                className="min-h-[60px]"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Ativo */}
      <FormField
        control={form.control}
        name="ativo"
        render={({ field }) => (
          <FormItem className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <FormLabel className="text-base">Cliente Ativo</FormLabel>
              <p className="text-sm text-muted-foreground">
                Clientes inativos não aparecem nas listagens
              </p>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  );
}
