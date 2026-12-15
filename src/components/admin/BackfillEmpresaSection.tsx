/**
 * Backfill de empresa_id (seção da Manutenção do banco): simulação (dry-run)
 * primeiro; aplicar exige digitar APLICAR. A RPC repete a confirmação no banco.
 */
import { useState } from 'react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBackfillEmpresa } from '@/hooks/useManutencaoBanco';
import {
  PALAVRA_CONFIRMA_BACKFILL,
  confirmacaoBackfillValida,
  linhasRelevantesBackfill,
  resumirBackfill,
  type LinhaBackfill,
} from '@/lib/manutencao-banco';

export function BackfillEmpresaSection({ habilitado }: { habilitado: boolean }) {
  const [relatorio, setRelatorio] = useState<LinhaBackfill[] | null>(null);
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState('');
  const backfill = useBackfillEmpresa();

  const resumo = relatorio ? resumirBackfill(relatorio) : null;
  const relevantes = relatorio ? linhasRelevantesBackfill(relatorio) : [];

  const simular = () =>
    backfill.mutate(
      { dryRun: true },
      { onSuccess: setRelatorio, onError: (e) => toast.error(e.message) }
    );

  const aplicar = () =>
    backfill.mutate(
      { dryRun: false, confirmacao: digitado.trim() },
      {
        onSuccess: (linhas) => {
          setAberto(false);
          setDigitado('');
          setRelatorio(linhas);
          toast.success(
            `Backfill aplicado: ${resumirBackfill(linhas).registrosAjustaveis} registro(s) ajustado(s).`
          );
        },
        onError: (e) => toast.error(e.message),
      }
    );

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">Backfill de empresa (empresa_id)</h3>
      <p className="text-xs text-muted-foreground">
        Preenche empresa_id nulo a partir da tabela-pai (ou da empresa única). Comece pela
        simulação: ela não grava nada e mostra o relatório. Só depois é possível aplicar.
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={!habilitado || backfill.isPending}
        onClick={simular}
      >
        {backfill.isPending && !aberto ? 'Simulando…' : 'Simular (sem gravar)'}
      </Button>

      {resumo && (
        <div className="space-y-2">
          <p className="text-xs" role="status">
            {resumo.tabelasAnalisadas} tabela(s) analisada(s) · {resumo.registrosAjustaveis}{' '}
            registro(s) a ajustar · {resumo.pendentes} ainda sem empresa
            {resumo.puladasMultiplasEmpresas > 0
              ? ` · ${resumo.puladasMultiplasEmpresas} tabela(s) puladas por haver mais de uma empresa`
              : ''}
            .
          </p>
          {relevantes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nada a ajustar: nenhum registro sem empresa_id.
            </p>
          ) : (
            <ul className="divide-y rounded-md border text-xs">
              {relevantes.map((l) => (
                <li
                  key={l.tabela}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
                >
                  <span className="font-mono">{l.tabela}</span>
                  <span className="text-muted-foreground">{l.estrategia}</span>
                  <span>
                    {l.registros_ajustados} a ajustar · {l.pendentes} pendente(s)
                  </span>
                </li>
              ))}
            </ul>
          )}
          {resumo.registrosAjustaveis > 0 && (
            <Button size="sm" variant="destructive" onClick={() => setAberto(true)}>
              Aplicar backfill…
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
            <AlertDialogTitle>Aplicar o backfill de empresa_id?</AlertDialogTitle>
            <AlertDialogDescription>
              Grava empresa_id em {resumo?.registrosAjustaveis ?? 0} registro(s). Para confirmar,
              digite <strong>{PALAVRA_CONFIRMA_BACKFILL}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            aria-label="Confirmar aplicação do backfill"
            value={digitado}
            onChange={(e) => setDigitado(e.target.value)}
            autoComplete="off"
          />
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setAberto(false)}
              disabled={backfill.isPending}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={aplicar}
              disabled={!confirmacaoBackfillValida(digitado) || backfill.isPending}
            >
              {backfill.isPending ? 'Aplicando…' : 'Aplicar backfill'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
