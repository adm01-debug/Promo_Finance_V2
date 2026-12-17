import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useCriarEmpresa, useAtualizarEmpresa } from '@/hooks/useEmpresas';
import { applyCnpjMask, applyPhoneMask, applyCepMask } from '@/lib/masks';
import {
  paraPercentual,
  paraFracao,
  applyCnaeMask,
  empresaSchema,
  normalizarSigla,
} from './empresa-form-model';
import type { EmpresaFormData } from './empresa-form-model';
import { useCelebrations } from '@/components/wrappers/CelebrationActions';
import {
  TABELA_FPAS,
  resolverFpasPorCnae,
  buscarFpas,
} from '@/lib/tributario/folha/fpas-terceiros';
import { useResolucaoCnae } from '@/hooks/useCnaes';
import { useSiglaSugerida } from '@/hooks/useSiglaEmpresa';
import { CnaeCatalogoInfo } from './CnaeCatalogoInfo';
import type { EmpresaFormProps } from './EmpresaForm.types';
import { EmpresaFormCidade } from './EmpresaFormCidade';
import { CamposPersonalizados } from '@/components/custom-fields/CamposPersonalizados';

export function EmpresaForm({ empresa, onSuccess, onCancel }: EmpresaFormProps) {
  const isEditing = !!empresa;
  const criarEmpresa = useCriarEmpresa();
  const atualizarEmpresa = useAtualizarEmpresa();
  const { celebrateSuccess, error: showError } = useCelebrations();
  const isLoading = criarEmpresa.isPending || atualizarEmpresa.isPending;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
    getValues,
  } = useForm<EmpresaFormData>({
    resolver: zodResolver(empresaSchema),
    defaultValues: {
      cnpj: '',
      razao_social: '',
      nome_fantasia: '',
      sigla: '',
      inscricao_estadual: '',
      telefone: '',
      email: '',
      endereco: '',
      cidade: '',
      estado: '',
      cep: '',
      ativo: true,
      cnae_principal: '',
      codigo_fpas: '',
      aliquota_rat: 2,
      aliquota_terceiros: 5.8,
      credito_icms: null,
    },
  });

  const formSincronizadoRef = useRef(false);

  useEffect(() => {
    if (empresa) {
      reset({
        cnpj: empresa.cnpj || '',
        razao_social: empresa.razao_social || '',
        nome_fantasia: empresa.nome_fantasia || '',
        sigla: empresa.sigla || '',
        inscricao_estadual: empresa.inscricao_estadual || '',
        telefone: empresa.telefone || '',
        email: empresa.email || '',
        endereco: empresa.endereco || '',
        cidade: empresa.cidade || '',
        estado: empresa.estado || '',
        cep: empresa.cep || '',
        ativo: empresa.ativo ?? true,
        cnae_principal: empresa.cnae_principal || '',
        codigo_fpas: empresa.codigo_fpas || '',
        aliquota_rat: paraPercentual(empresa.aliquota_rat) ?? 2,
        aliquota_terceiros: paraPercentual(empresa.aliquota_terceiros) ?? 5.8,
        credito_icms: empresa.credito_icms ?? null,
      });
    }
    formSincronizadoRef.current = true;
  }, [empresa, reset]);

  const handleCnpjChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = applyCnpjMask(e.target.value);
    setValue('cnpj', masked);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = applyPhoneMask(e.target.value);
    setValue('telefone', masked);
  };

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = applyCepMask(e.target.value);
    setValue('cep', masked);
  };

  /**
   * Ao digitar o CNAE, deriva automaticamente o FPAS e a alíquota de Terceiros.
   * A derivação é apenas uma sugestão: o usuário pode sobrescrever ambos manualmente.
   */
  const handleCnaeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = applyCnaeMask(e.target.value);
    setValue('cnae_principal', masked, { shouldValidate: true });
    const digitos = masked.replace(/\D/g, '');
    if (digitos.length >= 2) {
      const sugerido = resolverFpasPorCnae(digitos);
      setValue('codigo_fpas', sugerido.codigo, { shouldValidate: true });
      setValue('aliquota_terceiros', Number((sugerido.aliquotaTerceiros * 100).toFixed(2)), {
        shouldValidate: true,
      });
    }
  };

  /** Seleção manual de FPAS sincroniza a alíquota de Terceiros correspondente. */
  const handleFpasChange = (codigo: string) => {
    setValue('codigo_fpas', codigo, { shouldValidate: true });
    const info = buscarFpas(codigo);
    if (info) {
      setValue('aliquota_terceiros', Number((info.aliquotaTerceiros * 100).toFixed(2)), {
        shouldValidate: true,
      });
    }
  };

  const onSubmit = async (data: EmpresaFormData) => {
    try {
      // Ensure required fields are present
      const formPayload = {
        cnpj: data.cnpj,
        razao_social: data.razao_social,
        nome_fantasia: data.nome_fantasia || null,
        // Em branco = não envia: o banco mantém a sigla atual (ou o padrão 'EMP').
        ...(normalizarSigla(data.sigla) ? { sigla: normalizarSigla(data.sigla) } : {}),
        inscricao_estadual: data.inscricao_estadual || null,
        telefone: data.telefone || null,
        email: data.email || null,
        endereco: data.endereco || null,
        cidade: data.cidade || null,
        estado: data.estado || null,
        cep: data.cep || null,
        ativo: data.ativo,
        cnae_principal: data.cnae_principal || null,
        codigo_fpas: data.codigo_fpas || null,
        aliquota_rat: paraFracao(data.aliquota_rat),
        aliquota_terceiros: paraFracao(data.aliquota_terceiros),
        credito_icms: data.credito_icms ?? null,
      };

      if (isEditing && empresa) {
        await atualizarEmpresa.mutateAsync({ id: empresa.id, data: formPayload });
        celebrateSuccess('Empresa atualizada com sucesso!');
      } else {
        await criarEmpresa.mutateAsync(formPayload);
        celebrateSuccess('Empresa cadastrada com sucesso!');
      }
      onSuccess();
    } catch {
      showError('Erro ao salvar empresa');
    }
  };

  // Sigla: na criação, sugerida por gerar_sigla_empresa a partir do nome e
  // editável; depois que o usuário digita, a sugestão para de sobrescrever.
  const siglaEditadaRef = useRef(false);
  const nomeBase = (watch('nome_fantasia') || watch('razao_social') || '').trim();
  const { data: siglaSugerida } = useSiglaSugerida(nomeBase, !isEditing);
  useEffect(() => {
    if (isEditing || siglaEditadaRef.current || !siglaSugerida) return;
    setValue('sigla', normalizarSigla(siglaSugerida));
  }, [isEditing, siglaSugerida, setValue]);

  const ativoValue = watch('ativo');
  const estadoValue = watch('estado');
  const cnaeValue = watch('cnae_principal');
  const fpasValue = watch('codigo_fpas');
  const cnaeDigitos = (cnaeValue || '').replace(/\D/g, '');
  const fpasSugerido = cnaeDigitos.length >= 2 ? resolverFpasPorCnae(cnaeDigitos) : null;

  // Catálogo fiscal: fonte de verdade para RAT por atividade (a tabela FPAS
  // cobre apenas Terceiros). Só aplica quando o usuário editou o CNAE agora.
  const resolucaoCnae = useResolucaoCnae(cnaeValue);
  const ratCatalogo = resolucaoCnae.registro?.rat_padrao ?? null;

  /**
   * CNAE carregado junto com a empresa em edição. O catálogo só pode
   * sobrescrever o RAT quando o código atual difere deste — caso contrário,
   * ajustes manuais (FAP individual) seriam apagados ao abrir o formulário.
   */
  const cnaeOriginal = empresa?.cnae_principal ?? '';
  useEffect(() => {
    if (ratCatalogo === null) return;
    // Enquanto o `reset` não hidratar o formulário, `cnaeValue` é vazio e
    // a comparação abaixo daria falso positivo, sobrescrevendo o RAT salvo.
    if (!formSincronizadoRef.current) return;
    // `cnaeValue` vem do `watch` e não é atualizado pelo `reset`; lê o valor
    // real do formulário para comparar com o CNAE que veio da empresa.
    if (getValues('cnae_principal') === cnaeOriginal) return;
    setValue('aliquota_rat', Number((ratCatalogo * 100).toFixed(2)), { shouldValidate: true });
  }, [ratCatalogo, cnaeValue, cnaeOriginal, setValue, getValues]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="cnpj">CNPJ *</Label>
          <Input
            id="cnpj"
            {...register('cnpj')}
            onChange={handleCnpjChange}
            placeholder="00.000.000/0000-00"
            maxLength={18}
            disabled={isLoading}
          />
          {errors.cnpj && <p className="text-sm text-destructive">{errors.cnpj.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="inscricao_estadual">Inscrição Estadual</Label>
          <Input
            id="inscricao_estadual"
            {...register('inscricao_estadual')}
            placeholder="000.000.000.000"
            disabled={isLoading}
          />
          {errors.inscricao_estadual && (
            <p className="text-sm text-destructive">{errors.inscricao_estadual.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="razao_social">Razão Social *</Label>
        <Input
          id="razao_social"
          {...register('razao_social')}
          placeholder="Razão Social da Empresa LTDA"
          disabled={isLoading}
        />
        {errors.razao_social && (
          <p className="text-sm text-destructive">{errors.razao_social.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="nome_fantasia">Nome Fantasia</Label>
        <Input
          id="nome_fantasia"
          {...register('nome_fantasia')}
          placeholder="Nome Fantasia"
          disabled={isLoading}
        />
        {errors.nome_fantasia && (
          <p className="text-sm text-destructive">{errors.nome_fantasia.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="sigla">Sigla</Label>
        <Input
          id="sigla"
          {...register('sigla')}
          onChange={(e) => {
            siglaEditadaRef.current = true;
            setValue('sigla', normalizarSigla(e.target.value), { shouldValidate: true });
          }}
          placeholder="Ex.: PRO"
          maxLength={10}
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground">
          {isEditing
            ? 'Identifica a empresa nos selos e relatórios.'
            : 'Sugerida a partir do nome; edite se preferir.'}
        </p>
        {errors.sigla && <p className="text-sm text-destructive">{errors.sigla.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="telefone">Telefone</Label>
          <Input
            id="telefone"
            {...register('telefone')}
            onChange={handlePhoneChange}
            placeholder="(00) 00000-0000"
            maxLength={15}
            disabled={isLoading}
          />
          {errors.telefone && <p className="text-sm text-destructive">{errors.telefone.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            {...register('email')}
            placeholder="contato@empresa.com"
            disabled={isLoading}
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="endereco">Endereço</Label>
        <Input
          id="endereco"
          {...register('endereco')}
          placeholder="Rua, Número, Bairro"
          disabled={isLoading}
        />
        {errors.endereco && <p className="text-sm text-destructive">{errors.endereco.message}</p>}
      </div>

      <EmpresaFormCidade
        register={register}
        isLoading={isLoading}
        errors={errors}
        estadoValue={estadoValue}
        setValue={setValue}
        handleCepChange={handleCepChange}
      />

      {/* Parâmetros de folha (eSocial / FPAS) — usados pelo motor tributário */}
      <div className="space-y-4 pt-4 border-t">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Parâmetros de Folha (eSocial / FPAS)
          </h3>
          <p className="text-xs text-muted-foreground">
            Utilizados no cálculo de encargos patronais (CPP 20% + RAT/FAP + Terceiros) nas
            simulações de regime.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="cnae_principal">CNAE Principal</Label>
            <Input
              id="cnae_principal"
              value={cnaeValue || ''}
              onChange={handleCnaeChange}
              placeholder="0000-0/00"
              maxLength={9}
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              {fpasSugerido
                ? `Sugestão: FPAS ${fpasSugerido.codigo} — ${fpasSugerido.descricao} (Terceiros ${(fpasSugerido.aliquotaTerceiros * 100).toFixed(1)}%)`
                : 'Informe o CNAE para derivar o FPAS automaticamente.'}
            </p>
            <CnaeCatalogoInfo resolucao={resolucaoCnae} digitos={cnaeDigitos.length} />
            {errors.cnae_principal && (
              <p className="text-sm text-destructive">{errors.cnae_principal.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="codigo_fpas">Código FPAS</Label>
            <Select value={fpasValue || ''} onValueChange={handleFpasChange} disabled={isLoading}>
              <SelectTrigger id="codigo_fpas">
                <SelectValue placeholder="Selecione o FPAS" />
              </SelectTrigger>
              <SelectContent>
                {TABELA_FPAS.map((f) => (
                  <SelectItem key={f.codigo} value={f.codigo}>
                    {f.codigo} — {f.descricao}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.codigo_fpas && (
              <p className="text-sm text-destructive">{errors.codigo_fpas.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="aliquota_rat">Alíquota RAT/FAP (%)</Label>
            <Input
              id="aliquota_rat"
              type="number"
              step="0.1"
              min={0}
              max={6}
              {...register('aliquota_rat', { valueAsNumber: true })}
              placeholder="2"
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              RAT 1%, 2% ou 3% ajustado pelo FAP (0,5 a 2,0) — limite 6%.
            </p>
            {errors.aliquota_rat && (
              <p className="text-sm text-destructive">{errors.aliquota_rat.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="aliquota_terceiros">Alíquota Terceiros (%)</Label>
            <Input
              id="aliquota_terceiros"
              type="number"
              step="0.1"
              min={0}
              max={8}
              {...register('aliquota_terceiros', { valueAsNumber: true })}
              placeholder="5.8"
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              Salário-educação, INCRA, Sistema S conforme o código FPAS.
            </p>
            {errors.aliquota_terceiros && (
              <p className="text-sm text-destructive">{errors.aliquota_terceiros.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="credito_icms">Crédito de ICMS acumulado (R$)</Label>
            <Input
              id="credito_icms"
              type="number"
              step="0.01"
              min={0}
              {...register('credito_icms', { valueAsNumber: true })}
              placeholder="0,00"
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              Saldo credor de ICMS a compensar. Em branco = nunca informado; o
              assistente tributário só considera este critério acima de R$ 10.000.
            </p>
            {errors.credito_icms && (
              <p className="text-sm text-destructive">{errors.credito_icms.message}</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="flex items-center gap-2">
          <Switch
            id="ativo"
            checked={ativoValue}
            onCheckedChange={(checked) => setValue('ativo', checked)}
            disabled={isLoading}
          />
          <Label htmlFor="ativo">Empresa Ativa</Label>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isEditing ? 'Salvar Alterações' : 'Cadastrar'}
          </Button>
        </div>
      </div>
      <CamposPersonalizados entityType="empresas" registro={empresa} empresaId={empresa?.id} />
    </form>
  );
}
