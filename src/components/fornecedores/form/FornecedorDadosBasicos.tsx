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

interface FornecedorDadosBasicosProps {
  form: UseFormReturn<FieldValues>;
}

/** Campos do cadastro que a consulta de CNPJ pode preencher. */
const CAMPOS_DO_CNPJ = ['razao_social', 'nome_fantasia', 'endereco', 'cidade', 'estado'];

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

export function FornecedorDadosBasicos({ form }: FornecedorDadosBasicosProps) {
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
