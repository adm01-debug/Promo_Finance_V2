import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import {
  MAPEAMENTO_EXTRATO_PADRAO,
  lerMapeamentoExtrato,
  salvarMapeamentoExtrato,
  type MapeamentoExtrato,
} from '@/lib/conciliacao/mapeamento-extrato';

interface Props {
  contaBancariaId?: string;
  onSaved?: () => void;
}

/**
 * Editor do layout de colunas do extrato CSV.
 *
 * Persiste em `configuracoes_conciliacao.mapeamento_extrato` — a mesma chave que
 * `ImportarExtratoDialog` relê antes de interpretar o arquivo (CO-08 / TS-12).
 * Sem conta selecionada não há onde gravar, então o botão fica desabilitado.
 */
export function ExtratoLayoutCsvEditor({ contaBancariaId, onSaved }: Props) {
  const queryClient = useQueryClient();
  const [mapping, setMapping] = useState<MapeamentoExtrato>(MAPEAMENTO_EXTRATO_PADRAO);

  const { data: mapeamentoSalvo } = useQuery({
    queryKey: ['mapeamento-extrato', contaBancariaId],
    enabled: !!contaBancariaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_bancarias')
        .select('configuracoes_conciliacao')
        .eq('id', contaBancariaId!)
        .maybeSingle();
      if (error) throw error;
      return lerMapeamentoExtrato(data?.configuracoes_conciliacao);
    },
  });

  useEffect(() => {
    if (mapeamentoSalvo) setMapping(mapeamentoSalvo);
  }, [mapeamentoSalvo]);

  const salvar = useMutation({
    mutationFn: () => salvarMapeamentoExtrato(contaBancariaId!, mapping),
    onSuccess: (salvo) => {
      setMapping(salvo);
      queryClient.invalidateQueries({ queryKey: ['mapeamento-extrato', contaBancariaId] });
      toast.success('Layout do CSV salvo para esta conta');
      onSaved?.();
    },
    onError: (erro: unknown) => {
      toast.error('Não foi possível salvar o layout', {
        description: erro instanceof Error ? erro.message : undefined,
      });
    },
  });

  const campos: { chave: keyof MapeamentoExtrato; rotulo: string; placeholder: string }[] = [
    { chave: 'data', rotulo: 'Coluna de Data', placeholder: 'Ex: Data' },
    { chave: 'valor', rotulo: 'Coluna de Valor', placeholder: 'Ex: Valor' },
    { chave: 'descricao', rotulo: 'Coluna de Descrição', placeholder: 'Ex: Descrição' },
    { chave: 'tipo', rotulo: 'Coluna de Tipo (D/C)', placeholder: 'Ex: Tipo' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        {campos.map(({ chave, rotulo, placeholder }) => {
          const inputId = `mapeamento-extrato-${chave}`;
          return (
            <div key={chave} className="space-y-1.5">
              <Label htmlFor={inputId} className="text-[10px] font-black uppercase opacity-60">
                {rotulo}
              </Label>
              <Input
                id={inputId}
                value={mapping[chave]}
                onChange={(e) => setMapping({ ...mapping, [chave]: e.target.value })}
                placeholder={placeholder}
                className="h-8 text-xs rounded-lg bg-background/50"
              />
            </div>
          );
        })}
      </div>
      <div className="flex flex-col items-end gap-1">
        <Button
          size="sm"
          onClick={() => salvar.mutate()}
          disabled={!contaBancariaId || salvar.isPending}
          title={
            contaBancariaId
              ? 'Salva o layout para esta conta bancária'
              : 'Selecione a conta bancária para salvar o layout'
          }
          className="h-7 text-[10px] font-black rounded-lg"
        >
          {salvar.isPending ? 'Salvando…' : 'Salvar layout'}
        </Button>
        {!contaBancariaId && (
          <p className="text-[10px] text-muted-foreground">
            Selecione a conta para reaproveitar o layout na próxima importação.
          </p>
        )}
      </div>
    </div>
  );
}
