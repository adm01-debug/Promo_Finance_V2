import { useMemo, useState } from 'react';
import { Ban, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { useConfirm } from '@/hooks/useConfirm';
import {
  GEO_BLOCK_TIPOS,
  nomePais,
  useGeoBlocks,
  type GeoBlock,
  type GeoBlockTipo,
} from '@/hooks/useGeoBlocks';

interface FormState {
  id: string | null;
  codigo: string;
  tipo: GeoBlockTipo;
  motivo: string;
  expira: string; // yyyy-MM-dd (campo date); vazio = sem expiração
  ativo: boolean;
}

const FORM_VAZIO: FormState = {
  id: null,
  codigo: '',
  tipo: 'full',
  motivo: '',
  expira: '',
  ativo: true,
};

function rotuloTipo(tipo: string): string {
  return GEO_BLOCK_TIPOS.find((t) => t.value === tipo)?.label ?? tipo;
}

/** yyyy-MM-dd (local) -> ISO no fim daquele dia local. */
function fimDoDia(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(a, m - 1, d, 23, 59, 59).toISOString();
}

/** ISO -> yyyy-MM-dd local, para o campo date. */
function paraCampoData(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR');
}

function expirado(b: GeoBlock): boolean {
  return b.expires_at !== null && new Date(b.expires_at).getTime() <= Date.now();
}

/**
 * Lista/CRUD de países bloqueados (`geo_blocks`). Admin cria, edita e remove;
 * os demais papéis que chegam aqui (manager) só leem.
 */
export function GeoBlocksSection() {
  const { isAdmin } = useAuth();
  const {
    data: bloqueios,
    isLoading,
    isError,
    refetch,
    criar,
    atualizar,
    remover,
  } = useGeoBlocks();
  const { confirmar, confirmDialog } = useConfirm();
  const [form, setForm] = useState<FormState | null>(null);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | GeoBlockTipo>('todos');

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (bloqueios ?? []).filter(
      (b) =>
        (filtroTipo === 'todos' || b.block_type === filtroTipo) &&
        (!termo ||
          b.country_name.toLowerCase().includes(termo) ||
          b.country_code.toLowerCase().includes(termo) ||
          (b.reason ?? '').toLowerCase().includes(termo))
    );
  }, [bloqueios, busca, filtroTipo]);

  const codigo = form?.codigo.toUpperCase() ?? '';
  const nome = nomePais(codigo);
  const salvando = criar.isPending || atualizar.isPending;
  const hoje = paraCampoData(new Date().toISOString());
  const formValido =
    !!form && nome !== null && (form.id !== null || !form.expira || form.expira >= hoje);

  const salvar = () => {
    if (!form || !nome) return;
    const dados = {
      country_code: codigo,
      country_name: nome,
      block_type: form.tipo,
      reason: form.motivo.trim() || null,
      expires_at: form.expira ? fimDoDia(form.expira) : null,
      is_blocked: form.ativo,
    };
    const fechar = { onSuccess: () => setForm(null) };
    if (form.id) atualizar.mutate({ id: form.id, ...dados }, fechar);
    else criar.mutate(dados, fechar);
  };

  const editar = (b: GeoBlock) =>
    setForm({
      id: b.id,
      codigo: b.country_code,
      tipo: b.block_type === 'login_only' ? 'login_only' : 'full',
      motivo: b.reason ?? '',
      expira: paraCampoData(b.expires_at),
      ativo: b.is_blocked,
    });

  return (
    <section className="space-y-3" aria-label="Países bloqueados">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-medium">Países Bloqueados</h3>
          <p className="text-sm text-muted-foreground">
            Bloqueio total ou apenas de login por país, com motivo e prazo opcional
          </p>
        </div>
        {isAdmin && (
          <Button variant="outline" size="sm" onClick={() => setForm({ ...FORM_VAZIO })}>
            <Plus className="h-4 w-4 mr-2" />
            Bloquear País
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por país, código ou motivo"
          aria-label="Buscar bloqueios"
          className="max-w-xs"
        />
        <Select
          value={filtroTipo}
          onValueChange={(v) => setFiltroTipo(v as 'todos' | GeoBlockTipo)}
        >
          <SelectTrigger className="w-[180px]" aria-label="Filtrar por tipo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os tipos</SelectItem>
            {GEO_BLOCK_TIPOS.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center border rounded-lg">
          <p className="text-sm text-destructive">Erro ao carregar os países bloqueados</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center border rounded-lg bg-muted/30">
          <Ban className="h-12 w-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground">
            {bloqueios && bloqueios.length > 0
              ? 'Nenhum bloqueio encontrado com esses filtros'
              : 'Nenhum país bloqueado'}
          </p>
        </div>
      ) : (
        <div className="grid gap-2">
          {filtrados.map((b) => (
            <div
              key={b.id}
              className="flex items-start justify-between gap-3 p-3 rounded-lg border bg-card"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{b.country_name}</p>
                  <span className="text-xs text-muted-foreground">{b.country_code}</span>
                  <Badge variant="outline">{rotuloTipo(b.block_type)}</Badge>
                  {expirado(b) ? (
                    <Badge variant="secondary">Expirado</Badge>
                  ) : (
                    <Badge variant={b.is_blocked ? 'destructive' : 'secondary'}>
                      {b.is_blocked ? 'Bloqueado' : 'Inativo'}
                    </Badge>
                  )}
                </div>
                {b.reason && <p className="text-sm text-muted-foreground">{b.reason}</p>}
                <p className="text-xs text-muted-foreground">
                  {b.expires_at ? `Expira em ${formatarData(b.expires_at)}` : 'Sem expiração'}
                  {' · '}Criado em {formatarData(b.created_at)}
                </p>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar bloqueio de ${b.country_name}`}
                    onClick={() => editar(b)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover bloqueio de ${b.country_name}`}
                    disabled={remover.isPending}
                    onClick={() =>
                      confirmar(
                        {
                          title: `Remover o bloqueio de ${b.country_name}?`,
                          description:
                            'O país deixa de constar na lista de bloqueios. Para manter o registro sem bloquear, edite e desative.',
                          confirmText: 'Remover',
                        },
                        () => remover.mutate(b.id)
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={form !== null} onOpenChange={(aberto) => !aberto && setForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form?.id ? 'Editar bloqueio' : 'Bloquear país'}</DialogTitle>
            <DialogDescription>
              Informe o código do país (ISO de 2 letras, ex.: KP) e o tipo de bloqueio
            </DialogDescription>
          </DialogHeader>

          {form && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="geo-block-codigo">País (código ISO)</Label>
                <Input
                  id="geo-block-codigo"
                  value={form.codigo}
                  maxLength={2}
                  disabled={form.id !== null}
                  onChange={(e) => setForm({ ...form, codigo: e.target.value.toUpperCase() })}
                />
                {form.codigo.length === 2 && (
                  <p className={`text-xs ${nome ? 'text-muted-foreground' : 'text-destructive'}`}>
                    {nome ?? 'Código de país inválido'}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="geo-block-tipo">Tipo</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) => setForm({ ...form, tipo: v as GeoBlockTipo })}
                >
                  <SelectTrigger id="geo-block-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GEO_BLOCK_TIPOS.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="geo-block-motivo">Motivo</Label>
                <Textarea
                  id="geo-block-motivo"
                  value={form.motivo}
                  onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="geo-block-expira">Expira em (opcional)</Label>
                <Input
                  id="geo-block-expira"
                  type="date"
                  min={form.id === null ? hoje : undefined}
                  value={form.expira}
                  onChange={(e) => setForm({ ...form, expira: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="geo-block-ativo">Bloqueio ativo</Label>
                <Switch
                  id="geo-block-ativo"
                  checked={form.ativo}
                  onCheckedChange={(v) => setForm({ ...form, ativo: v })}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={!formValido || salvando}>
              {salvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </section>
  );
}
