/**
 * /admin/barramento — painel de saúde do barramento de eventos.
 *
 * O kit de eventos (RB-004) estava completo no banco e em
 * `supabase/functions/_shared/promo-tarefas/`, mas sem nenhuma porta de entrada:
 * não havia tela para cadastrar uma rota, ver a fila ou destravar uma entrega
 * morta, e a própria migration 20261214100000 registrou que o painel "se vier,
 * entra com o promo-acessos". Medido em 09/12/2026 no banco oficial: 0 rotas,
 * 0 eventos, 0 entregas — o barramento nunca rodou por falta disto.
 *
 * O painel nunca mostra `dados`/`ids` do envelope (a carga é dado de negócio, e
 * pode ter PII) e nunca mostra segredo: o banco guarda só o NOME da variável de
 * ambiente da edge. Tudo passa pelas RPCs `eventos_painel_*`, que exigem
 * `is_user_admin()` no servidor — as tabelas seguem deny-all.
 */
import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, RefreshCw, Radio } from 'lucide-react';
import { RotasBarramento } from '@/components/admin/barramento/RotasBarramento';
import { FilaSaidaBarramento } from '@/components/admin/barramento/FilaSaidaBarramento';
import { EntradaErrosBarramento } from '@/components/admin/barramento/EntradaErrosBarramento';
import {
  useBarramentoDestinos,
  useBarramentoEntradaErros,
  useBarramentoFila,
  useBarramentoResumo,
  type StatusEntrega,
} from '@/hooks/admin/useBarramento';

function Kpi({ rotulo, valor, alerta }: { rotulo: string; valor: string; alerta?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{rotulo}</p>
        <p className={`text-2xl font-semibold ${alerta ? 'text-destructive' : ''}`}>{valor}</p>
      </CardContent>
    </Card>
  );
}

export default function AdminBarramento() {
  const [status, setStatus] = useState<StatusEntrega | 'todos'>('todos');
  const [verResolvidos, setVerResolvidos] = useState(false);

  const resumoQ = useBarramentoResumo();
  const destinosQ = useBarramentoDestinos();
  const filaQ = useBarramentoFila(status);
  const errosQ = useBarramentoEntradaErros(verResolvidos);

  const resumo = resumoQ.data;
  const destinos = useMemo(() => destinosQ.data ?? [], [destinosQ.data]);
  const fila = useMemo(() => filaQ.data ?? [], [filaQ.data]);
  const erros = useMemo(() => errosQ.data ?? [], [errosQ.data]);

  const semRota = !destinosQ.isLoading && destinos.length === 0;

  function atualizarTudo() {
    resumoQ.refetch();
    destinosQ.refetch();
    filaQ.refetch();
    errosQ.refetch();
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Radio className="h-6 w-6" /> Barramento de eventos
          </h1>
          <p className="text-sm text-muted-foreground">
            Fila de saída assinada, caixa de entrada e rotas para os outros sistemas do ecossistema.
          </p>
        </div>
        <Button variant="outline" onClick={atualizarTudo}>
          <RefreshCw className="mr-2 h-4 w-4" /> Atualizar
        </Button>
      </div>

      {semRota && (
        <Card className="border-yellow-500/40 bg-yellow-500/5">
          <CardContent className="flex items-start gap-3 pt-6">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-yellow-600" />
            <div className="text-sm">
              <p className="font-medium">Nenhuma rota cadastrada: o barramento não envia nada.</p>
              <p className="text-muted-foreground">
                Sem destino ativo, <code>eventos_publicar</code> grava o evento e não cria entrega.
                Cadastre a rota abaixo e guarde o segredo HMAC na variável de ambiente que você
                informar em <code>segredo_env</code> (nome com o prefixo <code>PROMO_EVENTOS_</code>
                ).
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {resumoQ.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : resumo ? (
        <div className="grid gap-4 md:grid-cols-4 xl:grid-cols-6">
          <Kpi rotulo="Rotas ativas" valor={`${resumo.destinos_ativos}/${resumo.destinos_total}`} />
          <Kpi rotulo="Eventos publicados" valor={String(resumo.eventos_total)} />
          <Kpi rotulo="Na fila" valor={String(resumo.saida_pendente + resumo.saida_enviando)} />
          <Kpi rotulo="Entregues" valor={String(resumo.saida_entregue)} />
          <Kpi rotulo="Mortas" valor={String(resumo.saida_morta)} alerta={resumo.saida_morta > 0} />
          <Kpi
            rotulo="Atraso da fila"
            valor={`${resumo.atraso_minutos} min`}
            alerta={resumo.atraso_minutos > 15}
          />
        </div>
      ) : null}

      <RotasBarramento destinos={destinos} carregando={destinosQ.isLoading} />

      <FilaSaidaBarramento
        entregas={fila}
        carregando={filaQ.isLoading}
        status={status}
        onStatus={setStatus}
      />

      <EntradaErrosBarramento
        erros={erros}
        carregando={errosQ.isLoading}
        verResolvidos={verResolvidos}
        onVerResolvidos={setVerResolvidos}
      />
    </div>
  );
}
