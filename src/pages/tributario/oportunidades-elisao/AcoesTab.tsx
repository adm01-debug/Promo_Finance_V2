import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TabsContent } from '@/components/ui/tabs';
import { CheckCircle2, ClipboardCheck, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import type { Database } from '@/integrations/supabase/types';

interface RegistroResumo {
  id: string;
  chave_unica: string;
}

interface AcoesTabProps {
  tarefasAcionaveis: Database['public']['Tables']['elisao_tarefas_acionaveis']['Row'][];
  registrarTarefa: { mutate: (id: string) => void; isPending: boolean };
  /** Fatos de elisao ja gravados no Registro Operacional (substituto do Bitrix24). */
  registrosElisao?: RegistroResumo[];
}

export function AcoesTab({
  tarefasAcionaveis,
  registrarTarefa,
  registrosElisao = [],
}: AcoesTabProps) {
  const chaves = new Set(registrosElisao.map((r) => r.chave_unica));
  return (
    <TabsContent value="acoes" className="space-y-4 mt-4">
      {tarefasAcionaveis.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
          Nenhuma tarefa de recuperação ativa.
        </div>
      ) : (
        tarefasAcionaveis.map((t) => (
          <Card key={t.id}>
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start">
                <CardTitle className="text-base">{t.titulo}</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  {chaves.has(`elisao.tarefa:${t.empresa_id}:${t.id}`) ? (
                    <Badge variant="success" className="gap-1">
                      <ClipboardCheck className="h-3 w-3" />
                      No registro operacional
                    </Badge>
                  ) : null}
                  <Badge variant={t.sincronizado_em ? 'success' : 'outline'} className="gap-1">
                    {t.sincronizado_em && <CheckCircle2 className="h-3 w-3" />}
                    {t.sincronizado_em ? 'Tarefa registrada' : 'Sem tarefa'}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{t.descricao}</p>
              <div className="flex items-center justify-between mt-4">
                <div className="text-xs">
                  <span className="text-muted-foreground">Valor em jogo: </span>
                  <span className="font-semibold text-primary">
                    {formatCurrency(t.valor_envolvido)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" className="gap-2" asChild>
                    <Link to={`/registro-operacional?registro=nova&tipo=elisao.tarefa`}>
                      <ClipboardCheck className="h-4 w-4" />
                      Ver no registro
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    onClick={() => registrarTarefa.mutate(t.id)}
                    disabled={registrarTarefa.isPending}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${registrarTarefa.isPending && 'animate-spin'}`}
                    />
                    {t.sincronizado_em ? 'Atualizar tarefa' : 'Criar tarefa'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </TabsContent>
  );
}
