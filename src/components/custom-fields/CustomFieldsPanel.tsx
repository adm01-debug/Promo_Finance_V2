/**
 * Painel de campos customizados de um registro.
 *
 * Lê as definições ativas da empresa para o tipo de entidade e os valores já
 * gravados, e grava em lote. É o ponto de entrada que faltava: até aqui o
 * admin definia campos em `/admin/campos-customizados` e nenhuma tela do
 * sistema permitia preenchê-los.
 */
import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle, Settings2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useCustomFieldDefinitions,
  type CustomFieldDefinition,
  type EntityType,
} from '@/hooks/useCustomFields';
import { useCustomFieldValues, useSaveCustomFieldValues } from '@/hooks/useCustomFieldValues';

interface CustomFieldsPanelProps {
  entityType: EntityType;
  /** Id do registro. Sem id (registro ainda não criado) o painel não aparece. */
  entityId?: string;
  titulo?: string;
}

function CampoCustomizado({
  definicao,
  valor,
  onChange,
}: {
  definicao: CustomFieldDefinition;
  valor: string;
  onChange: (valor: string) => void;
}) {
  const id = `campo-customizado-${definicao.id}`;

  if (definicao.field_type === 'boolean') {
    return (
      <div className="flex items-center justify-between gap-4 rounded-md border p-3">
        <Label htmlFor={id} className="cursor-pointer">
          {definicao.label}
          {definicao.required && <span className="ml-1 text-destructive">*</span>}
        </Label>
        <Switch
          id={id}
          checked={valor === 'true'}
          onCheckedChange={(marcado) => onChange(marcado ? 'true' : 'false')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {definicao.label}
        {definicao.required && <span className="ml-1 text-destructive">*</span>}
      </Label>

      {definicao.field_type === 'select' ? (
        <Select value={valor} onValueChange={onChange}>
          <SelectTrigger id={id}>
            <SelectValue placeholder={definicao.placeholder ?? 'Selecione'} />
          </SelectTrigger>
          <SelectContent>
            {(definicao.options ?? []).map((opcao) => (
              <SelectItem key={opcao} value={opcao}>
                {opcao}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          id={id}
          type={
            definicao.field_type === 'number'
              ? 'number'
              : definicao.field_type === 'date'
                ? 'date'
                : 'text'
          }
          value={valor}
          placeholder={definicao.placeholder ?? undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

export function CustomFieldsPanel({
  entityType,
  entityId,
  titulo = 'Campos customizados',
}: CustomFieldsPanelProps) {
  const { currentEmpresaId } = useAuth();
  const {
    data: definicoes,
    isLoading: carregandoDefinicoes,
    error: erroDefinicoes,
  } = useCustomFieldDefinitions(entityType, currentEmpresaId || undefined);
  const {
    data: valoresSalvos,
    isLoading: carregandoValores,
    error: erroValores,
  } = useCustomFieldValues(entityType, entityId);
  const salvar = useSaveCustomFieldValues();

  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [tocado, setTocado] = useState(false);

  // Reinicia o rascunho quando trocam o registro ou os valores vindos do banco.
  useEffect(() => {
    setRascunho(valoresSalvos ?? {});
    setTocado(false);
  }, [valoresSalvos, entityId]);

  const obrigatoriosVazios = useMemo(
    () =>
      (definicoes ?? []).filter(
        (d) => d.required && d.field_type !== 'boolean' && !(rascunho[d.id] ?? '').trim()
      ),
    [definicoes, rascunho]
  );

  if (!entityId) return null;

  const carregando = carregandoDefinicoes || carregandoValores;
  const erro = erroDefinicoes ?? erroValores;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4 text-primary" />
          {titulo}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {carregando ? (
          <div className="space-y-3" data-testid="campos-customizados-carregando">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : erro ? (
          <Alert variant="error">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Não foi possível carregar os campos customizados
              {erro instanceof Error ? `: ${erro.message}` : '.'}
            </AlertDescription>
          </Alert>
        ) : (definicoes ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum campo customizado configurado para este cadastro. Um administrador pode criá-los
            em Administração &rsaquo; Campos Customizados.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {(definicoes ?? []).map((definicao) => (
                <CampoCustomizado
                  key={definicao.id}
                  definicao={definicao}
                  valor={rascunho[definicao.id] ?? ''}
                  onChange={(valor) => {
                    setTocado(true);
                    setRascunho((atual) => ({ ...atual, [definicao.id]: valor }));
                  }}
                />
              ))}
            </div>

            {obrigatoriosVazios.length > 0 && tocado && (
              <p className="text-sm text-destructive">
                Preencha os campos obrigatórios: {obrigatoriosVazios.map((d) => d.label).join(', ')}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={!tocado || obrigatoriosVazios.length > 0 || salvar.isPending}
                onClick={() =>
                  salvar.mutate({
                    entityType,
                    entityId,
                    valores: Object.fromEntries(
                      (definicoes ?? []).map((d) => [d.id, rascunho[d.id] ?? ''])
                    ),
                  })
                }
              >
                {salvar.isPending ? 'Salvando...' : 'Salvar campos'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
