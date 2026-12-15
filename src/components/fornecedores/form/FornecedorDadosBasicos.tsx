import { Building2, User, FileText } from 'lucide-react';
import { type FieldValues, type UseFormReturn } from 'react-hook-form';
import { FieldLabel } from '@/components/ui/info-tooltip';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { toast } from 'sonner';
import { BotaoBuscarCnpj } from '@/components/shared/BotaoBuscarCnpj';
import { SituacaoCadastralBadge } from '@/components/shared/SituacaoCadastralBadge';
import { descreverSituacao } from '@/components/shared/situacao-cadastral.utils';
import { mapearCnpjParaCadastro } from '@/lib/cadastro/mapear-cnpj-cadastro';
import { preencherCamposVazios } from '@/lib/cadastro/preencher-campos';
import { useSituacaoCadastral } from '@/hooks/useSituacaoCadastral';
import type { CnpjaLookupResult } from '@/hooks/useCnpjaLookup';
import { maskCnpjCpf } from '@/lib/masks';

interface FornecedorDadosBasicosProps {
  form: UseFormReturn<FieldValues>;
}

/** Campos do fornecedor que a consulta de CNPJ pode preencher. */
const CAMPOS_DO_CNPJ = ['razao_social', 'nome_fantasia', 'endereco', 'cidade', 'estado'];

interface SeloCnpjProps {
  cnpj: string;
  consulta: CnpjaLookupResult | null;
  onResultado: (resultado: CnpjaLookupResult) => void;
  campos: readonly string[];
}

/**
 * Selo de situação cadastral + busca de CNPJ.
 * A situação aparece já na abertura (vinda do cache) e passa a refletir a
 * consulta manual assim que ela responde.
 */
function SeloCnpj({ cnpj, consulta, onResultado, campos }: SeloCnpjProps) {FornecedorDadosBasicos({ form }: FornecedorDadosBasicosProps) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="razao_social"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="Razão Social"
                required
                tooltip="Nome oficial registrado da empresa fornecedora"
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
                tooltip="Nome comercial pelo qual o fornecedor é conhecido"
              />
              <FormControl>
                <Input {...field} placeholder="Nome fantasia (opcional)" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="cnpj_cpf"
          render={({ field }) => (
            <FormItem>
              <FieldLabel
                label="CNPJ/CPF"
                tooltip="Documento fiscal do fornecedor. Validação automática"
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
              <FormMessage />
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
                tooltip="Responsável por negociações e atendimento"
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
    </>
  );
}
