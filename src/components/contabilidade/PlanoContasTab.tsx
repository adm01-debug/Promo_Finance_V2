import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  ShieldCheck,
  History,
  Wand2,
  TrendingUp,
  BookOpen,
  Layers,
  CheckCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { usePlanoContas, useUpsertPlanoConta } from '@/hooks/usePlanoContas';
import { useAuditoriaCFC } from '@/hooks/useAuditoriaCFC';
import { usePlanoContaHistory } from '@/hooks/usePlanoContaHistory';
import { useEmpresas } from '@/hooks/useFinancialData';
import { AuditoriaCFCPanel } from './AuditoriaCFCPanel';
import { PlanoContaHistoryPanel } from './PlanoContaHistoryPanel';
import { ImportarPlanoContasDialog } from './ImportarPlanoContasDialog';
import type { Props } from './PlanoContasTab.types';
import { PlanoContasTabConteudo } from './PlanoContasTabConteudo';

export function PlanoContasTab({ empresaId }: Props) {
  const [busca, setBusca] = useState('');
  const [open, setOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [form, setForm] = useState({
    codigo: '',
    descricao: '',
    natureza: 'ativo',
    tipo: 'analitica',
    codigo_referencial: '',
  });
  const { data: contas = [], isLoading } = usePlanoContas(empresaId);
  const { data: empresas = [] } = useEmpresas();
  const empresa = empresas.find((e) => e.id === empresaId);
  const auditoria = useAuditoriaCFC(empresaId);
  const history = usePlanoContaHistory({ empresaId, limit: 200 });
  const upsert = useUpsertPlanoConta();

  const filtered = useMemo(() => {
    return contas.filter(
      (c) =>
        c.codigo.includes(busca) || (c.descricao || '').toLowerCase().includes(busca.toLowerCase())
    );
  }, [contas, busca]);

  const stats = useMemo(() => {
    return {
      total: contas.length,
      analiticas: contas.filter((c) => c.tipo === 'analitica').length,
      sinteticas: contas.filter((c) => c.tipo === 'sintetica').length,
      referenciadas: contas.filter((c) => !!c.codigo_referencial).length,
    };
  }, [contas]);

  const handleSalvar = async () => {
    await upsert.mutateAsync({ ...form, empresa_id: empresaId } as never);
    setOpen(false);
    setForm({
      codigo: '',
      descricao: '',
      natureza: 'ativo',
      tipo: 'analitica',
      codigo_referencial: '',
    });
  };

  return (
    <Card className="border-none bg-background/20 backdrop-blur-3xl shadow-2xl rounded-[2.5rem] overflow-hidden ring-1 ring-line-2 relative group">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-700" />
      <CardHeader className="p-8 pb-4 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="p-4 rounded-2xl bg-primary shadow-xl shadow-primary/20 text-primary-foreground transform group-hover:scale-110 transition-all duration-500">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <div>
              <CardTitle className="text-3xl font-black tracking-tighter">
                Plano de Contas
              </CardTitle>
              <CardDescription className="text-sm font-medium opacity-60">
                Governança & Estrutura contábil para ECD/ECF
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ImportarPlanoContasDialog empresaId={empresaId ?? ''} />

            <Button
              variant="outline"
              onClick={() => setHistoryOpen(true)}
              disabled={!empresaId}
              className="h-12 rounded-2xl border-line-2 bg-card/5 hover:bg-card/10 font-bold px-5 transition-all hover:translate-y-[-2px] active:translate-y-[0px]"
            >
              <History className="h-4 w-4 mr-2 text-primary" />
              Histórico
              {!history.isLoading && (history.data?.length ?? 0) > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 px-1.5 text-[10px] font-black bg-primary/20 text-primary border-none"
                >
                  {history.data!.length}
                </Badge>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => setAuditOpen(true)}
              disabled={!empresaId}
              className="h-12 rounded-2xl border-line-2 bg-card/5 hover:bg-card/10 font-bold px-5 transition-all hover:translate-y-[-2px] active:translate-y-[0px]"
            >
              <ShieldCheck className="h-4 w-4 mr-2 text-success" />
              Auditar CFC
              {!auditoria.isLoading && auditoria.totalProblemas > 0 && (
                <Badge
                  variant="destructive"
                  className="ml-2 h-5 px-1.5 text-[10px] font-black border-none"
                >
                  {auditoria.totalProblemas}
                </Badge>
              )}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="h-12 rounded-2xl font-black px-6 shadow-xl shadow-primary/20 transition-all hover:translate-y-[-2px] active:translate-y-[0px]">
                  <Plus className="h-5 w-5 mr-2" />
                  Nova Conta
                </Button>
              </DialogTrigger>
              <DialogContent
                aria-describedby={undefined}
                className="max-w-xl border-none bg-background/95 backdrop-blur-2xl shadow-3xl rounded-[2rem] p-8"
              >
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-3">
                    <Plus className="h-6 w-6 text-primary" />
                    Nova Conta Contábil
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        Código Estrutural
                      </Label>
                      <Input
                        aria-label="Código Estrutural"
                        value={form.codigo}
                        onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                        placeholder="1.1.01.001"
                        className="h-12 bg-card/5 border-line-2 rounded-xl font-bold transition-all focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        Cód. Referencial CFC
                      </Label>
                      <Input
                        aria-label="Cód. Referencial CFC"
                        value={form.codigo_referencial}
                        onChange={(e) => setForm({ ...form, codigo_referencial: e.target.value })}
                        placeholder="1.01.01.01.01"
                        className="h-12 bg-card/5 border-line-2 rounded-xl font-bold transition-all focus:ring-primary/20"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">
                      Descrição da Conta
                    </Label>
                    <Input
                      aria-label="Descrição da Conta"
                      value={form.descricao}
                      onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                      className="h-12 bg-card/5 border-line-2 rounded-xl font-bold transition-all focus:ring-primary/20"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        Natureza
                      </Label>
                      <Select
                        value={form.natureza}
                        onValueChange={(v) => setForm({ ...form, natureza: v })}
                      >
                        <SelectTrigger
                          aria-label="Natureza"
                          className="h-12 rounded-xl border-line-2 bg-card/5 font-bold"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl border-line-2 bg-background/95 backdrop-blur-xl">
                          <SelectItem value="ativo">Ativo</SelectItem>
                          <SelectItem value="passivo">Passivo</SelectItem>
                          <SelectItem value="patrimonio">Patrimônio Líquido</SelectItem>
                          <SelectItem value="receita">Receita</SelectItem>
                          <SelectItem value="despesa">Despesa</SelectItem>
                          <SelectItem value="resultado">Resultado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        Tipo
                      </Label>
                      <Select
                        value={form.tipo}
                        onValueChange={(v) => setForm({ ...form, tipo: v })}
                      >
                        <SelectTrigger
                          aria-label="Tipo"
                          className="h-12 rounded-xl border-line-2 bg-card/5 font-bold"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl border-line-2 bg-background/95 backdrop-blur-xl">
                          <SelectItem value="sintetica">Sintética</SelectItem>
                          <SelectItem value="analitica">Analítica</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    onClick={handleSalvar}
                    disabled={!form.codigo || !form.descricao || upsert.isPending}
                    className="w-full h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                  >
                    {upsert.isPending ? <Wand2 className="h-5 w-5 animate-spin" /> : 'Salvar Conta'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-8 pt-2 relative z-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="p-4 rounded-3xl bg-card/5 border border-line flex items-center gap-4 group/stat"
          >
            <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:scale-110 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-40">
                Total de Contas
              </p>
              <p className="text-xl font-black">{stats.total}</p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="p-4 rounded-3xl bg-card/5 border border-line flex items-center gap-4 group/stat"
          >
            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-400 group-hover:scale-110 transition-transform">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-40">
                Analíticas
              </p>
              <p className="text-xl font-black">{stats.analiticas}</p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="p-4 rounded-3xl bg-card/5 border border-line flex items-center gap-4 group/stat"
          >
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 group-hover:scale-110 transition-transform">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-40">
                Sintéticas
              </p>
              <p className="text-xl font-black">{stats.sinteticas}</p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="p-4 rounded-3xl bg-card/5 border border-line flex items-center gap-4 group/stat"
          >
            <div className="p-3 rounded-2xl bg-success/10 text-success group-hover:scale-110 transition-transform">
              <CheckCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-40">
                Referenciadas
              </p>
              <p className="text-xl font-black">{stats.referenciadas}</p>
            </div>
          </motion.div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex-1 min-w-[320px] group/search">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within/search:text-primary" />
            <Input
              placeholder="Buscar por código, descrição ou referencial..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-14 pl-12 bg-card/5 border-line-2 rounded-2xl font-bold text-lg transition-all focus:ring-primary/20 placeholder:text-muted-foreground/80"
            />
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 bg-card/5 px-5 py-4 rounded-2xl border border-line cursor-help">
                  {filtered.length} / {contas.length} registros
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-background/95 backdrop-blur-xl border-line-2 p-4 rounded-2xl">
                <p className="text-xs font-bold">
                  Filtro ativo: <span className="text-primary">{busca || 'Nenhum'}</span>
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground animate-pulse">
            <Wand2 className="h-8 w-8 animate-spin mr-3 opacity-20" />
            <span className="font-black uppercase tracking-widest text-xs">
              Mapeando estrutura...
            </span>
          </div>
        ) : (
          <PlanoContasTabConteudo filtered={filtered} />
        )}
        {filtered.length > 200 && (
          <p className="text-[10px] font-black uppercase tracking-widest opacity-40 text-center mt-4">
            Exibindo 200 de {filtered.length} contas. Refine a busca para ver mais.
          </p>
        )}
      </CardContent>

      <Dialog open={auditOpen} onOpenChange={setAuditOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-4xl max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>Auditoria de códigos referenciais CFC</DialogTitle>
          </DialogHeader>
          <AuditoriaCFCPanel resultado={auditoria} empresa={empresa} />
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-3xl max-h-[90vh] overflow-hidden"
        >
          <DialogHeader>
            <DialogTitle>Histórico do Plano de Contas</DialogTitle>
          </DialogHeader>
          <PlanoContaHistoryPanel entries={history.data ?? []} isLoading={history.isLoading} />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
