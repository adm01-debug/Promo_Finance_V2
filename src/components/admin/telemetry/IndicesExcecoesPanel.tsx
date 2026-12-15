import { useState } from 'react';
import { DatabaseZap, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useExcecoesIndices,
  useGateIndices,
  useRegistrarExcecaoIndice,
} from '@/hooks/useObservabilidadeBanco';
import {
  formatarKb,
  validarExcecaoIndice,
  type ErrosExcecaoIndice,
} from '@/lib/observabilidade-banco';

const MIN_DIAS = 30;

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

/**
 * Gate #34 (índices sem nenhum uso em {MIN_DIAS}+ dias, já descontadas as
 * exceções) e o cadastro de exceções conscientes em `indices_uso_excecoes`.
 */
export function IndicesExcecoesPanel() {
  const gate = useGateIndices(MIN_DIAS);
  const excecoes = useExcecoesIndices();
  const registrar = useRegistrarExcecaoIndice();

  const [indice, setIndice] = useState('');
  const [motivo, setMotivo] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [erros, setErros] = useState<ErrosExcecaoIndice>({});

  function aoEnviar(e: React.FormEvent) {
    e.preventDefault();
    const entrada = {
      index_name: indice.trim(),
      motivo: motivo.trim(),
      justificativa: justificativa.trim(),
    };
    const invalidos = validarExcecaoIndice(entrada);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    registrar.mutate(entrada, {
      onSuccess: () => {
        setIndice('');
        setMotivo('');
        setJustificativa('');
      },
    });
  }

  const ociosos = gate.data ?? [];
  const totalKb = ociosos.reduce((soma, i) => soma + Number(i.tamanho_kb), 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <DatabaseZap className="h-4 w-4" aria-hidden />
            Índices não utilizados e exceções
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Índices sem nenhuma leitura há {MIN_DIAS} dias ou mais só custam escrita e espaço. A
            lista já desconta os índices com exceção registrada abaixo; únicos e chaves primárias
            nunca entram.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            void gate.refetch();
            void excecoes.refetch();
          }}
          disabled={gate.isFetching || excecoes.isFetching}
          aria-label="Atualizar índices e exceções"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-2" aria-label="Resultado do gate de índices">
          <p className="text-sm font-medium">Pendentes de decisão</p>
          {gate.isLoading && <Skeleton className="h-20 w-full" />}
          {gate.error && (
            <p className="text-sm text-destructive">
              Falha ao executar o gate de índices: {mensagemErro(gate.error)}
            </p>
          )}
          {!gate.isLoading && !gate.error && ociosos.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum índice ocioso pendente (ou a janela de observação ainda não completou{' '}
              {MIN_DIAS} dias).
            </p>
          )}
          {!gate.isLoading && !gate.error && ociosos.length > 0 && (
            <>
              <p className="text-xs text-muted-foreground">
                {ociosos.length} índice(s), {formatarKb(totalKb)} ocupados.
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Índice</TableHead>
                    <TableHead>Tabela</TableHead>
                    <TableHead className="text-right">Dias sem uso</TableHead>
                    <TableHead className="text-right">Tamanho</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ociosos.map((i) => (
                    <TableRow key={i.indice}>
                      <TableCell className="font-mono text-xs">{i.indice}</TableCell>
                      <TableCell>{i.tabela}</TableCell>
                      <TableCell className="text-right">{i.dias_observados}</TableCell>
                      <TableCell className="text-right">
                        {formatarKb(Number(i.tamanho_kb))}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setIndice(i.indice)}
                          aria-label={`Justificar o índice ${i.indice}`}
                        >
                          Justificar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
        </section>

        <form onSubmit={aoEnviar} className="space-y-3 rounded-md border p-3" noValidate>
          <p className="text-sm font-medium">Registrar exceção</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="excecao-indice">Índice</Label>
              <Input
                id="excecao-indice"
                value={indice}
                onChange={(e) => setIndice(e.target.value)}
                placeholder="idx_tabela_coluna"
                aria-invalid={erros.index_name ? true : undefined}
                className="font-mono"
              />
              {erros.index_name && (
                <p className="mt-1 text-xs text-destructive">{erros.index_name}</p>
              )}
            </div>
            <div>
              <Label htmlFor="excecao-motivo">Motivo</Label>
              <Input
                id="excecao-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: uso sazonal (fechamento anual)"
                maxLength={120}
                aria-invalid={erros.motivo ? true : undefined}
              />
              {erros.motivo && <p className="mt-1 text-xs text-destructive">{erros.motivo}</p>}
            </div>
          </div>
          <div>
            <Label htmlFor="excecao-justificativa">Justificativa</Label>
            <Textarea
              id="excecao-justificativa"
              value={justificativa}
              onChange={(e) => setJustificativa(e.target.value)}
              placeholder="Por que este índice deve ser mantido apesar de não ter leituras?"
              rows={3}
              maxLength={1000}
              aria-invalid={erros.justificativa ? true : undefined}
            />
            {erros.justificativa && (
              <p className="mt-1 text-xs text-destructive">{erros.justificativa}</p>
            )}
          </div>
          <Button type="submit" size="sm" disabled={registrar.isPending}>
            {registrar.isPending ? 'Registrando…' : 'Registrar exceção'}
          </Button>
        </form>

        <section className="space-y-2" aria-label="Exceções registradas">
          <p className="text-sm font-medium">Exceções registradas</p>
          {excecoes.isLoading && <Skeleton className="h-16 w-full" />}
          {excecoes.error && (
            <p className="text-sm text-destructive">
              Falha ao ler as exceções: {mensagemErro(excecoes.error)}
            </p>
          )}
          {!excecoes.isLoading && !excecoes.error && (excecoes.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma exceção registrada.</p>
          )}
          {(excecoes.data ?? []).length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Índice</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Justificativa</TableHead>
                  <TableHead>Registrada em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(excecoes.data ?? []).map((x) => (
                  <TableRow key={x.id}>
                    <TableCell className="font-mono text-xs">{x.index_name}</TableCell>
                    <TableCell>{x.motivo}</TableCell>
                    <TableCell className="max-w-[320px] whitespace-pre-wrap break-words text-xs text-muted-foreground">
                      {x.justificativa}
                    </TableCell>
                    <TableCell>{new Date(x.created_at).toLocaleDateString('pt-BR')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
