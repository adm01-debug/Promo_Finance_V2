import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TabsContent } from '@/components/ui/tabs';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import type { Database } from '@/integrations/supabase/types';

interface AcoesTabProps {
  tarefasAcionaveis: Database['public']['Tables']['elisao_tarefas_acionaveis']['Row'][];
<<<<<<< HEAD
  registrarTarefa: { mutate: (id: string) => void; isPending: boolean };
}

export function AcoesTab({ tarefasAcionaveis, registrarTarefa }: AcoesTabProps) {
=======
  sincronizarBitrix: { mutate: (id: string) => void; isPending: boolean };
  registrosElisao?: { origem_id: string | null }[];
}

export function AcoesTab({
  tarefasAcionaveis,
  sincronizarBitrix,
  registrosElisao = [],
}: AcoesTabProps) {
  const registradas = new Set(
    registrosElisao.map((r) => r.origem_id).filter((id): id is string => !!id)
  );
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
  return (
    <TabsContent value="acoes" className="space-y-4 mt-4">
      {tarefasAcionaveis.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border rounded-lg border-dashed">
          Nenhuma tarefa de recuperação ativa.
        </div>
      ) : (
<<<<<<< HEAD
        tarefasAcionaveis.map((t) => (
          <Card key={t.id}>
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start">
                <CardTitle className="text-base">{t.titulo}</CardTitle>
                <Badge variant={t.sincronizado_em ? 'success' : 'outline'} className="gap-1">
                  {t.sincronizado_em && <CheckCircle2 className="h-3 w-3" />}
                  {t.sincronizado_em ? 'Tarefa registrada' : 'Sem tarefa'}
                </Badge>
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
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  onClick={() => registrarTarefa.mutate(t.id)}
                  disabled={registrarTarefa.isPending}
                >
                  <RefreshCw className={`h-4 w-4 ${registrarTarefa.isPending && 'animate-spin'}`} />
                  {t.sincronizado_em ? 'Atualizar tarefa' : 'Criar tarefa'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
=======
        tarefasAcionaveis.map((t) => {
          const registrada = registradas.has(t.id);
          return (
            <Card key={t.id}>
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-base">{t.titulo}</CardTitle>
                  <Badge variant={registrada ? 'success' : 'outline'} className="gap-1">
                    {registrada && <CheckCircle2 className="h-3 w-3" />}
                    {registrada ? 'Registrado' : 'Não registrado'}
                  </Badge>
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
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    onClick={() => sincronizarBitrix.mutate(t.id)}
                    disabled={sincronizarBitrix.isPending}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${sincronizarBitrix.isPending && 'animate-spin'}`}
                    />
                    {registrada
                      ? 'Atualizar no Registro Operacional'
                      : 'Registrar no Registro Operacional'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
      )}
    </TabsContent>
  );
}
