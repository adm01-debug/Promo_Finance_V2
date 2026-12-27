import { useState } from 'react';
import { PageHeader, PageBackground } from '@/components/layout/PageHeader';
import { ShieldCheck, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { AvisoFaixaSemAprovador } from '@/components/admin/AvisoFaixaSemAprovador';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExigenciaFornecedorCard } from '@/components/admin/ExigenciaFornecedorCard';
import {
  usePapeisAlcadaPagamento,
  useUsuariosParaAlcada,
  useAtribuirPapelAlcada,
  useRevogarPapelAlcada,
  type PapelAlcada,
} from '@/hooks/usePapeisAlcadaPagamento';

const PAPEL_LABEL: Record<PapelAlcada, string> = {
  analista_financeiro: 'Analista financeiro (até R$ 5.000)',
  diretora_financeira: 'Diretora Financeira (sem teto)',
  socio: 'Sócio (sem teto)',
  substituto_diretora: 'Substituto (assina em dupla na ausência)',
  substituto_reserva: 'Reserva (entra se faltar um substituto)',
};
const PAPEIS = Object.keys(PAPEL_LABEL) as PapelAlcada[];

export default function AlcadaPagamentoAdmin() {
  const { data: papeis = [], isLoading } = usePapeisAlcadaPagamento();
  const { data: usuarios = [] } = useUsuariosParaAlcada();
  const atribuir = useAtribuirPapelAlcada();
  const revogar = useRevogarPapelAlcada();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [papel, setPapel] = useState<PapelAlcada>('analista_financeiro');

  const ativos = papeis.filter((p) => p.ativo);

  const handleSave = async () => {
    if (!userId) return;
    await atribuir.mutateAsync({ userId, papel });
    setIsDialogOpen(false);
    setUserId('');
    setPapel('analista_financeiro');
  };

  return (
    <>
      <div className="relative min-h-screen">
        <PageBackground />

        <div className="container mx-auto p-6 relative z-10 space-y-8">
          <PageHeader
            title="Alçada de Pagamento a Fornecedor"
            subtitle="Quem aprova pagamento a fornecedor: até R$ 5.000 o analista financeiro, acima a Diretora Financeira ou um sócio, sem teto. Com ela fora, dois substitutos também podem assinar juntos. Quem pede não aprova nem paga. Contam o total da ordem de compra e o que soma para quem recebe, no dia e em sete dias."
            badge="RB-010 / RB-228"
            icon={ShieldCheck}
            gradientFrom="from-purple-600"
            gradientVia="via-primary"
            gradientTo="to-indigo-500"
          >
            <Button
              onClick={() => setIsDialogOpen(true)}
              className="bg-primary hover:bg-primary/90 gap-2"
            >
              <Plus className="h-4 w-4" />
              Atribuir Papel
            </Button>
          </PageHeader>

          <AvisoFaixaSemAprovador />

          <div className="grid grid-cols-1 gap-6">
            <Card className="bg-card/5 border-border backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="text-foreground">Papéis ativos</CardTitle>
                <CardDescription>
                  Papel atribuído por tabela, não por nome de pessoa: quem sai do cargo precisa ser
                  revogado aqui.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead className="text-foreground/40">Usuário</TableHead>
                      <TableHead className="text-foreground/40">Papel</TableHead>
                      <TableHead className="text-right text-foreground/40">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-8 text-foreground/40">
                          Carregando...
                        </TableCell>
                      </TableRow>
                    ) : ativos.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-12 text-foreground/20">
                          Nenhum papel de alçada atribuído. Sem isso, nenhum pagamento a fornecedor
                          pode ser aprovado.
                        </TableCell>
                      </TableRow>
                    ) : (
                      ativos.map((p) => (
                        <TableRow
                          key={p.id}
                          className="border-line hover:bg-card/5 transition-colors"
                        >
                          <TableCell className="font-bold text-foreground">
                            {p.profile?.full_name || p.profile?.email || p.user_id}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                p.papel === 'diretora_financeira' || p.papel === 'socio'
                                  ? 'bg-destructive/10 text-destructive border-destructive/20'
                                  : 'bg-primary/10 text-primary border-primary/20'
                              }
                            >
                              {PAPEL_LABEL[p.papel]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              aria-label="Revogar papel"
                              variant="ghost"
                              size="icon"
                              className="text-foreground/20 hover:text-destructive"
                              onClick={() => revogar.mutate(p.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <ExigenciaFornecedorCard />
          </div>
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-popover border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle>Atribuir Papel de Alçada</DialogTitle>
            <DialogDescription className="text-foreground/40">
              O papel decide até qual valor o usuário pode aprovar pagamento a fornecedor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Usuário</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger aria-label="Usuário" className="bg-card/5 border-border">
                  <SelectValue placeholder="Selecione um usuário" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  {usuarios.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.full_name || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Papel</Label>
              <Select value={papel} onValueChange={(v: PapelAlcada) => setPapel(v)}>
                <SelectTrigger aria-label="Papel" className="bg-card/5 border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  {PAPEIS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PAPEL_LABEL[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setIsDialogOpen(false)}
              className="text-foreground/40"
            >
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!userId} className="bg-primary">
              Atribuir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
