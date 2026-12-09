/**
 * Editor do mapeamento etapa do Bitrix24 -> status interno do título.
 *
 * Tabela `bitrix24_stage_mappings` (global, sem empresa_id; RLS por papel:
 * leitura admin/financeiro/operacional, escrita admin/financeiro, exclusão
 * admin). A edge `bitrix24-sync` usa a etapa mapeada para "pago" ao avisar o
 * Bitrix de um recebimento (padrão WON quando não há mapeamento).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, GitBranch, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  COLUNA_STATUS_INTERNO,
  STATUS_INTERNOS_MAPEAVEIS,
  rotuloStatusInterno,
  validarMapeamento,
  type EntradaMapeamento,
  type MapeamentoEtapa,
} from '@/lib/bitrix/estagios';

const CHAVE = ['bitrix-stage-mappings'];
const VAZIO: EntradaMapeamento = { bitrix_stage_id: '', bitrix_stage_name: '', status: '' };

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return 'Não foi possível concluir a operação.';
}

export function BitrixEstagiosPanel() {
  // Mesmo papel GLOBAL que a RLS verifica (has_role); `isAdmin` olha a empresa.
  const { role } = useAuth();
  const podeVer = role === 'admin' || role === 'financeiro' || role === 'operacional';
  const podeEditar = role === 'admin' || role === 'financeiro';
  const podeExcluir = role === 'admin';

  const queryClient = useQueryClient();
  const [form, setForm] = useState<EntradaMapeamento>(VAZIO);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [excluir, setExcluir] = useState<MapeamentoEtapa | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: CHAVE,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bitrix24_stage_mappings')
        .select(`id, bitrix_stage_id, bitrix_stage_name, ${COLUNA_STATUS_INTERNO}, created_at`)
        .order('created_at', { ascending: true })
        .order('id');
      if (error) throw error;
      return (data ?? []) as MapeamentoEtapa[];
    },
    enabled: podeVer,
    staleTime: 30_000,
  });
  const mapeamentos = data ?? [];

  function limpar() {
    setForm(VAZIO);
    setEditandoId(null);
    setErros([]);
  }

  const salvar = useMutation({
    mutationFn: async (v: { stage: string; nome: string | null; status: string }) => {
      const linha = {
        bitrix_stage_id: v.stage,
        bitrix_stage_name: v.nome,
        [COLUNA_STATUS_INTERNO]: v.status,
      };
      // `.select('id')` porque a RLS devolve sucesso com 0 linhas quando nega o UPDATE.
      const q = editandoId
        ? supabase.from('bitrix24_stage_mappings').update(linha).eq('id', editandoId)
        : supabase.from('bitrix24_stage_mappings').insert(linha);
      const { data, error } = await q.select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para salvar este mapeamento.');
    },
    onSuccess: () => {
      toast.success(editandoId ? 'Mapeamento atualizado.' : 'Mapeamento criado.');
      limpar();
      queryClient.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e: unknown) => toast.error(mensagemDeErro(e)),
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('bitrix24_stage_mappings')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para excluir.');
    },
    onSuccess: () => {
      toast.success('Mapeamento excluído.');
      if (editandoId) limpar();
      queryClient.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e: unknown) => toast.error(mensagemDeErro(e)),
  });

  function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    const r = validarMapeamento(form, mapeamentos, editandoId ?? undefined);
    setErros(r.erros);
    if (!r.valido) return;
    salvar.mutate({
      stage: r.normalizado.bitrix_stage_id,
      nome: r.normalizado.bitrix_stage_name,
      status: r.normalizado.status,
    });
  }

  function editar(m: MapeamentoEtapa) {
    setEditandoId(m.id);
    setErros([]);
    setForm({
      bitrix_stage_id: m.bitrix_stage_id,
      bitrix_stage_name: m.bitrix_stage_name ?? '',
      // Valor legado fora da lista força a escolha de um status válido.
      status: (STATUS_INTERNOS_MAPEAVEIS as readonly string[]).includes(m.lalamove_status)
        ? m.lalamove_status
        : '',
    });
  }

  if (!podeVer) return null;

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <GitBranch className="h-4 w-4 text-primary" /> Etapas do Bitrix24 → status interno
          {mapeamentos.length > 0 && (
            <Badge variant="outline" className="text-[10px]">
              {mapeamentos.length}
            </Badge>
          )}
        </CardTitle>
        <CardDescription className="text-xs">
          Ao avisar o Bitrix de um recebimento, o sistema move o negócio para a etapa mapeada como
          “Pago”. Sem mapeamento, usa a etapa padrão <strong>WON</strong>. O mapeamento é único para
          todas as empresas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : isError ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold">Não foi possível ler os mapeamentos.</p>
              <p className="text-muted-foreground">{mensagemDeErro(error)}</p>
            </div>
          </div>
        ) : mapeamentos.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
            Nenhuma etapa mapeada. A exportação de pagamentos usa a etapa WON.
          </p>
        ) : (
          <ul className="space-y-2">
            {mapeamentos.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-card/40 p-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-semibold">
                    {m.bitrix_stage_id}
                    {m.bitrix_stage_name && (
                      <span className="ml-2 font-normal text-muted-foreground">
                        {m.bitrix_stage_name}
                      </span>
                    )}
                  </p>
                  <Badge variant="secondary" className="text-[10px]">
                    {rotuloStatusInterno(m.lalamove_status)}
                  </Badge>
                </div>
                {podeEditar && (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => editar(m)}
                      aria-label={`Editar etapa ${m.bitrix_stage_id}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {podeExcluir && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExcluir(m)}
                        aria-label={`Excluir etapa ${m.bitrix_stage_id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {podeEditar ? (
          <form onSubmit={enviar} className="space-y-3 border-t border-line pt-3" noValidate>
            <p className="text-xs font-semibold">
              {editandoId ? 'Editar mapeamento' : 'Novo mapeamento'}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="bitrix-stage-id" className="text-xs">
                  ID da etapa no Bitrix24
                </Label>
                <Input
                  id="bitrix-stage-id"
                  value={form.bitrix_stage_id}
                  onChange={(e) => setForm({ ...form, bitrix_stage_id: e.target.value })}
                  placeholder="C1:WON"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bitrix-stage-name" className="text-xs">
                  Nome da etapa (opcional)
                </Label>
                <Input
                  id="bitrix-stage-name"
                  value={form.bitrix_stage_name}
                  onChange={(e) => setForm({ ...form, bitrix_stage_name: e.target.value })}
                  placeholder="Negócio ganho"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bitrix-stage-status" className="text-xs">
                  Status interno
                </Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger id="bitrix-stage-status" className="h-8 text-xs">
                    <SelectValue placeholder="Escolha o status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_INTERNOS_MAPEAVEIS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {rotuloStatusInterno(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {erros.length > 0 && (
              <ul role="alert" className="space-y-0.5 text-xs text-destructive">
                {erros.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={salvar.isPending} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                {editandoId ? 'Salvar alterações' : 'Adicionar'}
              </Button>
              {editandoId && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={limpar}
                  className="gap-1.5"
                >
                  <X className="h-3.5 w-3.5" /> Cancelar
                </Button>
              )}
            </div>
          </form>
        ) : (
          <p className="border-t border-line pt-3 text-[11px] text-muted-foreground">
            Só administradores e o financeiro editam o mapeamento.
          </p>
        )}
      </CardContent>

      <AlertDialog open={excluir !== null} onOpenChange={(o) => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir o mapeamento da etapa {excluir?.bitrix_stage_id}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se esta era a etapa de “Pago”, a exportação de pagamentos volta a usar WON.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (excluir) remover.mutate(excluir.id);
                setExcluir(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
