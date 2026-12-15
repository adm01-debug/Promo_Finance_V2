import { useState, type KeyboardEvent } from 'react';
import { Loader2, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useCustomFieldDefinitions,
  useCustomFieldValues,
  useSaveCustomFieldValue,
  type CustomFieldDefinition,
  type EntityType,
} from '@/hooks/useCustomFields';
import { opcoesDoCampo, validarValoresCampos } from '@/lib/custom-field-values';

interface CamposPersonalizadosProps {
  entityType: EntityType;
  /** Registro sendo editado; sem ele (cadastro novo) o bloco não aparece. */
  registro?: { id: string; empresa_id?: string | null } | null;
  /** Empresa dona das definições (escopadas por `empresa_id`); padrão: `registro.empresa_id`. */
  empresaId?: string | null;
}

interface CampoProps {
  def: CustomFieldDefinition;
  valor: string;
  erro?: string;
  disabled: boolean;
  onChange: (valor: string) => void;
}

/** Enter dentro do campo não pode submeter o formulário da entidade que hospeda o bloco. */
function bloquearEnter(e: KeyboardEvent) {
  if (e.key === 'Enter') e.preventDefault();
}

function Campo({ def, valor, erro, disabled, onChange }: CampoProps) {
  const id = `cf-${def.id}`;
  const comum = {
    id,
    disabled,
    'aria-invalid': !!erro,
    'aria-describedby': erro ? `${id}-erro` : undefined,
  };
  let controle;
  if (def.field_type === 'boolean') {
    controle = (
      <div className="flex items-center gap-2">
        <Switch
          {...comum}
          checked={valor === 'true'}
          onCheckedChange={(v) => onChange(v ? 'true' : 'false')}
        />
        <span className="text-sm text-muted-foreground">{valor === 'true' ? 'Sim' : 'Não'}</span>
      </div>
    );
  } else if (def.field_type === 'select') {
    controle = (
      <div className="flex items-center gap-2">
        <Select value={valor || undefined} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger id={id} aria-invalid={!!erro} aria-describedby={comum['aria-describedby']}>
            <SelectValue placeholder={def.placeholder || 'Selecione...'} />
          </SelectTrigger>
          <SelectContent>
            {opcoesDoCampo(def).map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!def.required && valor && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>
            Limpar
          </Button>
        )}
      </div>
    );
  } else {
    controle = (
      <Input
        {...comum}
        type={def.field_type === 'date' ? 'date' : 'text'}
        inputMode={def.field_type === 'number' ? 'decimal' : undefined}
        placeholder={def.placeholder ?? undefined}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={bloquearEnter}
      />
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {def.label}
        {def.required && <span className="text-destructive"> *</span>}
      </Label>
      {controle}
      {erro && (
        <p id={`${id}-erro`} role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

/**
 * Bloco "Campos personalizados": renderiza as definições ativas da entidade (empresa atual)
 * e lê/grava os valores em `custom_field_values`. Salva por conta própria (botão do bloco),
 * independente do submit do formulário que o hospeda.
 */
export function CamposPersonalizados({
  entityType,
  registro,
  empresaId: empresaIdProp,
}: CamposPersonalizadosProps) {
  const entityId = registro?.id;
  const empresaId = empresaIdProp ?? registro?.empresa_id;
  // Sem registro salvo (cadastro novo) não há onde gravar valores: nem consulta as definições.
  const defsQuery = useCustomFieldDefinitions(
    entityType,
    entityId ? (empresaId ?? undefined) : undefined
  );
  const defs = defsQuery.data ?? [];
  const valoresQuery = useCustomFieldValues(
    entityId,
    defs.map((d) => d.id)
  );
  const salvar = useSaveCustomFieldValue();
  const [edicoes, setEdicoes] = useState<Record<string, string>>({});
  const [erros, setErros] = useState<Record<string, string>>({});

  if (!entityId || !empresaId) return null;
  if (defsQuery.isLoading || valoresQuery.isLoading)
    return <Skeleton className="h-16 w-full" data-testid="cf-loading" />;
  if (defsQuery.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar os campos personalizados.
      </p>
    );
  }
  if (defs.length === 0) return null;

  const gravados = new Map(
    (valoresQuery.data ?? []).map((v) => [v.definition_id, v.field_value ?? ''])
  );
  const valorDe = (def: CustomFieldDefinition) =>
    edicoes[def.id] ?? gravados.get(def.id) ?? (def.field_type === 'boolean' ? 'false' : '');

  const alterar = (id: string, valor: string) => {
    setEdicoes((prev) => ({ ...prev, [id]: valor }));
    setErros((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id)));
  };

  const onSalvar = () => {
    const rascunho = Object.fromEntries(defs.map((d) => [d.id, valorDe(d)]));
    const { erros: novosErros, valores } = validarValoresCampos(defs, rascunho);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;
    const alterados = defs
      .filter((d) => d.id in edicoes && valores[d.id] !== (gravados.get(d.id) ?? null))
      .map((d) => ({ definition_id: d.id, field_value: valores[d.id] }));
    if (alterados.length === 0) {
      setEdicoes({});
      return;
    }
    salvar.mutate({ entityId, values: alterados }, { onSuccess: () => setEdicoes({}) });
  };

  const semAlteracao = Object.keys(edicoes).length === 0;
  return (
    <section className="space-y-4 pt-4 border-t" aria-label="Campos personalizados">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <SlidersHorizontal className="h-4 w-4" />
        Campos personalizados
      </h3>
      {valoresQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os valores salvos.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {defs.map((def) => (
          <Campo
            key={def.id}
            def={def}
            valor={valorDe(def)}
            erro={erros[def.id]}
            disabled={salvar.isPending}
            onChange={(v) => alterar(def.id, v)}
          />
        ))}
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onSalvar}
          disabled={salvar.isPending || semAlteracao || valoresQuery.isError}
        >
          {salvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar campos personalizados
        </Button>
      </div>
    </section>
  );
}
