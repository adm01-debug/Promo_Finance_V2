import { useState } from 'react';
import { FileText, Plus, Trash2, Loader2, Pencil } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate } from '@/lib/formatters';
import {
  useContratos,
  useCreateContrato,
  useDeleteContrato,
  useUpdateContrato,
} from '@/hooks/useContratos';
import { useAuth } from '@/hooks/useAuth';

const statusColors: Record<string, string> = {
  ativo: 'bg-success/10 text-success border-success/30',
  suspenso: 'bg-warning/10 text-warning border-warning/30',
  cancelado: 'bg-destructive/10 text-destructive border-destructive/30',
  vencido: 'bg-muted text-muted-foreground',
};

const FORM_VAZIO = {
  descricao: '',
  tipo: 'servico',
  data_inicio: '',
  data_fim: '',
  valor_mensal: '',
  valor_total: '',
  numero_contrato: '',
  renovacao_automatica: false,
};

export function GestaoContratos() {
  const { currentEmpresaId } = useAuth();
  const { data: contratos, isLoading } = useContratos(currentEmpresaId ?? undefined);
  const createContrato = useCreateContrato();
  const deleteContrato = useDeleteContrato();
  const updateContrato = useUpdateContrato();
  const [formOpen, setFormOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const salvando = createContrato.isPending || updateContrato.isPending;

  const alterarDialogo = (aberto: boolean) => {
    setFormOpen(aberto);
    if (!aberto) {
      setEditandoId(null);
      setForm(FORM_VAZIO);
    }
  };

  const abrirEdicao = (c: NonNullable<typeof contratos>[number]) => {
    setEditandoId(c.id);
    setForm({
      descricao: c.descricao,
      tipo: c.tipo ?? 'servico',
      data_inicio: c.data_inicio ?? '',
      data_fim: c.data_fim ?? '',
      valor_mensal: c.valor_mensal?.toString() ?? '',
      valor_total: c.valor_total?.toString() ?? '',
      numero_contrato: c.numero_contrato ?? '',
      renovacao_automatica: c.renovacao_automatica ?? false,
    });
    setFormOpen(true);
  };

  const handleSubmit = () => {
    const opcoes = { onSuccess: () => alterarDialogo(false) };
    const comum = {
      descricao: form.descricao,
      tipo: form.tipo,
      data_inicio: form.data_inicio,
      renovacao_automatica: form.renovacao_automatica,
    };
    if (editandoId) {
      updateContrato.mutate(
        {
          id: editandoId,
          ...comum,
          data_fim: form.data_fim || null,
          valor_mensal: form.valor_mensal ? Number(form.valor_mensal) : null,
          valor_total: form.valor_total ? Number(form.valor_total) : null,
          numero_contrato: form.numero_contrato || null,
        },
        opcoes
      );
      return;
    }
    createContrato.mutate(
      {
        ...comum,
        // Sem empresa_id a RLS de contratos recusa o cadastro.
        empresa_id: currentEmpresaId ?? undefined,
        data_fim: form.data_fim || undefined,
        valor_mensal: form.valor_mensal ? Number(form.valor_mensal) : undefined,
        valor_total: form.valor_total ? Number(form.valor_total) : undefined,
        numero_contrato: form.numero_contrato || undefined,
      },
      opcoes
    );
  };

  if (isLoading)
    return (
      <Card>
        <CardContent className="p-6">
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        </CardContent>
      </Card>
    );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Gestão de Contratos</CardTitle>
              <CardDescription>Contratos com clientes e fornecedores</CardDescription>
            </div>
          </div>
          <Dialog open={formOpen} onOpenChange={alterarDialogo}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2">
                <Plus className="h-4 w-4" />
                Novo Contrato
              </Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined} className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editandoId ? 'Editar Contrato' : 'Novo Contrato'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Descrição *</Label>
                  <Input
                    aria-label="Descrição"
                    value={form.descricao}
                    onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Tipo</Label>
                    <Select
                      value={form.tipo}
                      onValueChange={(v) => setForm((f) => ({ ...f, tipo: v }))}
                    >
                      <SelectTrigger aria-label="Tipo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="servico">Serviço</SelectItem>
                        <SelectItem value="aluguel">Aluguel</SelectItem>
                        <SelectItem value="fornecimento">Fornecimento</SelectItem>
                        <SelectItem value="outro">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Nº Contrato</Label>
                    <Input
                      aria-label="Nº Contrato"
                      value={form.numero_contrato}
                      onChange={(e) => setForm((f) => ({ ...f, numero_contrato: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Data Início *</Label>
                    <Input
                      aria-label="Data Início"
                      type="date"
                      value={form.data_inicio}
                      onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Data Fim</Label>
                    <Input
                      aria-label="Data Fim"
                      type="date"
                      value={form.data_fim}
                      onChange={(e) => setForm((f) => ({ ...f, data_fim: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Valor Mensal</Label>
                    <Input
                      aria-label="Valor Mensal"
                      type="number"
                      value={form.valor_mensal}
                      onChange={(e) => setForm((f) => ({ ...f, valor_mensal: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Valor Total</Label>
                    <Input
                      aria-label="Valor Total"
                      type="number"
                      value={form.valor_total}
                      onChange={(e) => setForm((f) => ({ ...f, valor_total: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Label>Renovação Automática</Label>
                  <Switch
                    aria-label="Renovação automática"
                    checked={form.renovacao_automatica}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, renovacao_automatica: v }))}
                  />
                </div>
                <Button
                  onClick={handleSubmit}
                  disabled={salvando || !currentEmpresaId || !form.descricao || !form.data_inicio}
                  className="w-full"
                >
                  {salvando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  {editandoId ? 'Salvar Alterações' : 'Criar Contrato'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {!contratos || contratos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>Nenhum contrato cadastrado</p>
          </div>
        ) : (
          <div className="space-y-3">
            {contratos.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{c.descricao}</p>
                    {c.numero_contrato && (
                      <Badge variant="outline" className="text-xs">
                        {c.numero_contrato}
                      </Badge>
                    )}
                    <Badge className={statusColors[c.status ?? ''] || ''} variant="outline">
                      {c.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {c.tipo} • {formatDate(c.data_inicio)}{' '}
                    {c.data_fim ? `→ ${formatDate(c.data_fim)}` : '(indefinido)'}
                    {c.renovacao_automatica && <span className="ml-2">🔄 Auto-renova</span>}
                  </p>
                </div>
                <div className="text-right mr-4">
                  {c.valor_mensal && (
                    <p className="font-semibold">{formatCurrency(c.valor_mensal)}/mês</p>
                  )}
                  {c.valor_total && (
                    <p className="text-sm text-muted-foreground">
                      Total: {formatCurrency(c.valor_total)}
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  {c.status !== 'cancelado' && (
                    <Button
                      aria-label="Editar contrato"
                      size="icon"
                      variant="ghost"
                      onClick={() => abrirEdicao(c)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {c.status === 'ativo' && (
                    <Button
                      aria-label="Excluir contrato"
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteContrato.mutate(c.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
