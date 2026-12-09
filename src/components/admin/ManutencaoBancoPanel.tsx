/**
 * Seção "Manutenção" do banco: ações administrativas seguras, todas
 * confirmadas por diálogo.
 *  - Limpeza diária: executa e mostra o registro gravado em cron_job_logs.
 *  - Partições antigas: SEMPRE pré-visualiza primeiro; remover exige digitar o
 *    nome da tabela.
 *  - Backfill de empresa_id: simulação (dry-run) primeiro; aplicar exige
 *    digitar APLICAR.
 * `internal_job_secret` não aparece aqui de propósito: é função interna, sem
 * EXECUTE para anon/authenticated (docs/SECURITY_DEFINER_ATTESTATION.md).
 */
import { useState } from 'react';
import { Wrench } from 'lucide-react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  useLimpezaDiaria,
  useLogsManutencao,
  usePreviewParticoes,
  useRemoverParticoes,
  useTabelasParticionadas,
} from '@/hooks/useManutencaoBanco';
import { BackfillEmpresaSection } from '@/components/admin/BackfillEmpresaSection';
import { formatBytes } from '@/lib/formatters';
import {
  ROTULO_JOB,
  confirmacaoDropValida,
  descreverLogManutencao,
  resumirPreviewParticoes,
  retencaoMesesValida,
  type ParticaoPreview,
} from '@/lib/manutencao-banco';

const MESES_PADRAO = 12;

function LimpezaDiaria({ habilitado }: { habilitado: boolean }) {
  const [aberto, setAberto] = useState(false);
  const limpeza = useLimpezaDiaria();
  const log = limpeza.data;

  const executar = () => {
    limpeza.mutate(undefined, {
      onSuccess: (l) => {
        setAberto(false);
        if (l?.success === false)
          toast.error(`Limpeza falhou: ${l.error_message ?? 'sem detalhe'}`);
        else toast.success('Limpeza diária executada.');
      },
      onError: (e) => {
        setAberto(false);
        toast.error(e.message);
      },
    });
  };

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">Limpeza diária</h3>
      <p className="text-xs text-muted-foreground">
        Apaga tokens expirados e tentativas de login antigas (a mesma rotina que roda todo dia às
        06h) e registra o resultado em cron_job_logs.
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={!habilitado || limpeza.isPending}
        onClick={() => setAberto(true)}
      >
        Executar limpeza agora
      </Button>
      {log && (
        <p className="text-xs" role="status">
          {log.success === false ? 'Falhou' : 'Concluída'}: {descreverLogManutencao(log)}
          {log.duration_ms !== null && log.duration_ms !== undefined
            ? ` · ${log.duration_ms} ms`
            : ''}
        </p>
      )}
      <AlertDialog open={aberto} onOpenChange={setAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Executar a limpeza diária agora?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove tokens expirados e tentativas de login antigas. Não afeta dados financeiros.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)} disabled={limpeza.isPending}>
              Cancelar
            </Button>
            <Button onClick={executar} disabled={limpeza.isPending}>
              {limpeza.isPending ? 'Executando…' : 'Executar'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

interface ParametrosPreview {
  tabela: string;
  meses: number;
}

function Particoes({ habilitado }: { habilitado: boolean }) {
  const tabelas = useTabelasParticionadas(habilitado);
  const [tabela, setTabela] = useState('');
  const [meses, setMeses] = useState(MESES_PADRAO);
  const [previsto, setPrevisto] = useState<{
    params: ParametrosPreview;
    linhas: ParticaoPreview[];
  } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState('');
  const preview = usePreviewParticoes();
  const remover = useRemoverParticoes();

  const lista = tabelas.data ?? [];
  const mesesOk = retencaoMesesValida(meses);
  const resumo = previsto ? resumirPreviewParticoes(previsto.linhas) : null;

  const pre = () => {
    if (!tabela || !mesesOk) return;
    const params = { tabela, meses };
    preview.mutate(params, {
      onSuccess: (linhas) => setPrevisto({ params, linhas }),
      onError: (e) => toast.error(e.message),
    });
  };

  const confirmar = () => {
    if (!previsto) return;
    const { tabela: t, meses: m } = previsto.params;
    remover.mutate(
      { tabela: t, meses: m, confirmacao: digitado.trim() },
      {
        onSuccess: (r) => {
          setAberto(false);
          setDigitado('');
          setPrevisto(null);
          toast.success(`${r.dropped_count} partição(ões) removida(s) de ${r.table}.`);
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">Partições antigas</h3>
      <p className="text-xs text-muted-foreground">
        Mostra primeiro o que seria removido (nada é apagado na pré-visualização). Remover uma
        partição apaga os dados dela e não tem volta.
      </p>

      {tabelas.isLoading && <Skeleton className="h-8 w-full" />}
      {tabelas.isError && (
        <p className="text-sm text-destructive">
          Falha ao listar tabelas particionadas: {tabelas.error.message}
        </p>
      )}
      {!tabelas.isLoading && !tabelas.isError && lista.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma tabela particionada no schema public.
        </p>
      )}

      {lista.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs">
            Tabela
            <select
              className="mt-1 block h-9 rounded-md border bg-background px-2 text-sm"
              value={tabela}
              onChange={(e) => {
                setTabela(e.target.value);
                setPrevisto(null);
              }}
            >
              <option value="">Selecione…</option>
              {lista.map((t) => (
                <option key={t.tabela} value={t.tabela}>
                  {t.tabela} ({t.particoes} partições)
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Manter (meses)
            <Input
              type="number"
              min={1}
              max={240}
              className="mt-1 w-24"
              value={meses}
              onChange={(e) => {
                setMeses(Number(e.target.value));
                setPrevisto(null);
              }}
            />
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={!tabela || !mesesOk || preview.isPending}
            onClick={pre}
          >
            {preview.isPending ? 'Calculando…' : 'Pré-visualizar'}
          </Button>
        </div>
      )}

      {previsto && resumo && (
        <div className="space-y-2">
          <p className="text-xs" role="status">
            {resumo.removiveis} de {resumo.total} partição(ões) de {previsto.params.tabela} seriam
            removidas (retenção de {previsto.params.meses} meses), liberando{' '}
            {formatBytes(resumo.bytesLiberados)}.
          </p>
          {previsto.linhas.length > 0 && (
            <ul className="divide-y rounded-md border text-xs">
              {previsto.linhas.map((l) => (
                <li
                  key={l.particao}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
                >
                  <span className="font-mono">{l.particao}</span>
                  <span className="text-muted-foreground">
                    até {l.limite_superior ?? '—'} · {formatBytes(l.tamanho_bytes)}
                  </span>
                  <Badge variant={l.sera_removida ? 'destructive' : 'secondary'}>
                    {l.sera_removida ? 'Será removida' : 'Mantida'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {resumo.removiveis > 0 && (
            <Button size="sm" variant="destructive" onClick={() => setAberto(true)}>
              Remover {resumo.removiveis} partição(ões)…
            </Button>
          )}
        </div>
      )}

      <AlertDialog
        open={aberto}
        onOpenChange={(v) => {
          setAberto(v);
          if (!v) setDigitado('');
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover partições de {previsto?.params.tabela}?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga {resumo?.removiveis ?? 0} partição(ões) e os dados delas, sem volta. Para
              confirmar, digite o nome da tabela: <strong>{previsto?.params.tabela}</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            aria-label="Confirmar nome da tabela"
            value={digitado}
            onChange={(e) => setDigitado(e.target.value)}
            autoComplete="off"
          />
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)} disabled={remover.isPending}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmar}
              disabled={
                !previsto ||
                !confirmacaoDropValida(previsto.params.tabela, digitado) ||
                remover.isPending
              }
            >
              {remover.isPending ? 'Removendo…' : 'Remover partições'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function HistoricoManutencao({ habilitado }: { habilitado: boolean }) {
  const logs = useLogsManutencao(habilitado);
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">Últimas execuções</h3>
      {logs.isLoading && <Skeleton className="h-16 w-full" />}
      {logs.isError && <p className="text-sm text-destructive">Falha ao ler o histórico.</p>}
      {logs.data && logs.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma execução de manutenção registrada ainda.
        </p>
      )}
      {logs.data && logs.data.length > 0 && (
        <ul className="divide-y rounded-md border text-xs">
          {logs.data.map((l) => (
            <li
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
            >
              <span>{ROTULO_JOB[l.job_name] ?? l.job_name}</span>
              <span className="text-muted-foreground">
                {new Date(l.executed_at).toLocaleString('pt-BR')}
              </span>
              <span className={l.success === false ? 'text-destructive' : ''}>
                {descreverLogManutencao(l)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ManutencaoBancoPanel() {
  const { role } = useAuth();
  const habilitado = role === 'admin';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Wrench className="h-4 w-4" aria-hidden />
          Manutenção do banco
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Ações administrativas com confirmação. As que alteram dados ficam registradas no histórico
          abaixo.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <LimpezaDiaria habilitado={habilitado} />
        <Particoes habilitado={habilitado} />
        <BackfillEmpresaSection habilitado={habilitado} />
        <HistoricoManutencao habilitado={habilitado} />
      </CardContent>
    </Card>
  );
}
