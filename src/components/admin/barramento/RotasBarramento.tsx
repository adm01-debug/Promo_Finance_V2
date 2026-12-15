/** Rotas (destinos) do barramento: lista com a fila de cada uma e o formulário. */
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAtivarDestino,
  useSalvarDestino,
  type DestinoBarramento,
} from '@/hooks/admin/useBarramento';
import { mensagemDoErro } from './barramentoUi';

export interface RotasBarramentoProps {
  destinos: DestinoBarramento[];
  carregando: boolean;
}

export function RotasBarramento({ destinos, carregando }: RotasBarramentoProps) {
  const [nome, setNome] = useState('');
  const [url, setUrl] = useState('');
  const [tipos, setTipos] = useState('');
  const [segredoEnv, setSegredoEnv] = useState('PROMO_EVENTOS_');
  const [maxTentativas, setMaxTentativas] = useState('8');

  const salvar = useSalvarDestino();
  const ativar = useAtivarDestino();

  async function onSalvar() {
    const lista = tipos
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      await salvar.mutateAsync({
        nome: nome.trim(),
        url: url.trim(),
        tipos: lista,
        segredo_env: segredoEnv.trim(),
        max_tentativas: Number(maxTentativas) || 8,
      });
      toast.success(`Rota "${nome.trim()}" salva.`);
      setNome('');
      setUrl('');
      setTipos('');
      setSegredoEnv('PROMO_EVENTOS_');
      setMaxTentativas('8');
    } catch (erro) {
      toast.error(mensagemDoErro(erro, 'Não foi possível salvar a rota.'));
    }
  }

  async function onAtivar(nomeDestino: string, ativo: boolean) {
    try {
      await ativar.mutateAsync({ nome: nomeDestino, ativo });
      toast.success(`Rota "${nomeDestino}" ${ativo ? 'ativada' : 'desativada'}.`);
    } catch (erro) {
      toast.error(mensagemDoErro(erro, 'Não foi possível mudar a rota.'));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Send className="h-4 w-4" /> Rotas (destinos)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {carregando ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2">Nome</th>
                  <th className="py-2">URL</th>
                  <th className="py-2">Tipos</th>
                  <th className="py-2">Variável do segredo</th>
                  <th className="py-2">Fila</th>
                  <th className="py-2">Último erro</th>
                  <th className="py-2">Ativa</th>
                </tr>
              </thead>
              <tbody>
                {destinos.map((d) => (
                  <tr key={d.nome} className="border-b last:border-0">
                    <td className="py-2 font-medium">{d.nome}</td>
                    <td className="max-w-[240px] truncate py-2" title={d.url}>
                      {d.url}
                    </td>
                    <td className="py-2">{d.tipos.join(', ')}</td>
                    <td className="py-2">
                      <code className="text-xs">{d.segredo_env}</code>
                    </td>
                    <td className="py-2 whitespace-nowrap">
                      {d.pendentes} na fila · {d.entregues} ok ·{' '}
                      <span className={d.mortos > 0 ? 'text-destructive' : ''}>
                        {d.mortos} mortas
                      </span>
                    </td>
                    <td className="max-w-[200px] truncate py-2" title={d.ultimo_erro ?? ''}>
                      {d.ultimo_erro ?? '—'}
                    </td>
                    <td className="py-2">
                      <Switch
                        checked={d.ativo}
                        onCheckedChange={(v) => onAtivar(d.nome, v)}
                        aria-label={`Ativar rota ${d.nome}`}
                      />
                    </td>
                  </tr>
                ))}
                {destinos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-4 text-center text-muted-foreground">
                      Nenhuma rota cadastrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="rounded-md border p-4">
          <p className="mb-3 text-sm font-medium">Cadastrar / alterar rota</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div>
              <Label htmlFor="barramento-nome">Nome</Label>
              <Input
                id="barramento-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="finance.tarefas"
              />
            </div>
            <div>
              <Label htmlFor="barramento-url">URL (https)</Label>
              <Input
                id="barramento-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://tarefas.exemplo/functions/v1/eventos-inbox"
              />
            </div>
            <div>
              <Label htmlFor="barramento-tipos">Tipos (vírgula, ou *)</Label>
              <Input
                id="barramento-tipos"
                value={tipos}
                onChange={(e) => setTipos(e.target.value)}
                placeholder="pagamento.solicitado, compra.aprovada"
              />
            </div>
            <div>
              <Label htmlFor="barramento-segredo">Variável do segredo</Label>
              <Input
                id="barramento-segredo"
                value={segredoEnv}
                onChange={(e) => setSegredoEnv(e.target.value)}
                placeholder="PROMO_EVENTOS_TAREFAS"
              />
            </div>
            <div>
              <Label htmlFor="barramento-tentativas">Máx. tentativas</Label>
              <Input
                id="barramento-tentativas"
                type="number"
                min={1}
                max={20}
                value={maxTentativas}
                onChange={(e) => setMaxTentativas(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button onClick={onSalvar} disabled={salvar.isPending}>
              Salvar rota
            </Button>
            <p className="text-xs text-muted-foreground">
              O valor do segredo nunca entra no banco: só o nome da variável de ambiente da edge.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
