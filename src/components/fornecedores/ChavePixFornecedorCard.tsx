/**
 * Chave PIX do fornecedor — porta de entrada da trava antifraude da #772.
 *
 * As regras valem no banco (ver `src/hooks/useChavesPixFornecedor.ts`); esta
 * tela existe para que elas sejam alcançáveis: antes dela as duas funções e a
 * tabela não tinham nenhum chamador em `src/`.
 */
import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { KeyRound, ShieldCheck, Video, Ban } from 'lucide-react';
import { formatDate } from '@/lib/formatters';
import { useAuth } from '@/hooks/useAuth';
import {
  chaveVigente,
  somenteDigitos,
  useChavesPixFornecedor,
  useTenhoPapelDeAlcada,
  type ChavePixFornecedor,
  type StatusChavePix,
} from '@/hooks/useChavesPixFornecedor';
import { CadastrarChavePixDialog, ValidarChavePixDialog } from './ChavePixFornecedorDialogs';

const CLASSE_STATUS: Record<StatusChavePix, string> = {
  pendente: 'bg-warning/10 text-warning border-warning/20',
  validada: 'bg-success/10 text-success border-success/20',
  revogada: 'bg-muted text-muted-foreground',
};

const ROTULO_STATUS: Record<StatusChavePix, string> = {
  pendente: 'Pendente de validação',
  validada: 'Validada',
  revogada: 'Revogada',
};

function documentoFormatado(doc: string): string {
  const d = somenteDigitos(doc);
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return doc;
}

interface ChavePixFornecedorCardProps {
  fornecedorId: string;
  /** CNPJ do fornecedor: o banco exige que o titular da chave seja ele. */
  fornecedorCnpj: string | null;
  fornecedorNome: string;
}

export function ChavePixFornecedorCard({
  fornecedorId,
  fornecedorCnpj,
  fornecedorNome,
}: ChavePixFornecedorCardProps) {
  const { hasRole } = useAuth();
  const podeOperar = hasRole(['admin', 'financeiro']);
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [chaveEmValidacao, setChaveEmValidacao] = useState<ChavePixFornecedor | null>(null);

  const {
    data: chaves,
    isLoading,
    error,
  } = useChavesPixFornecedor(podeOperar ? fornecedorId : null);
  const { data: tenhoAlcada = false } = useTenhoPapelDeAlcada();

  const vigente = useMemo(() => chaveVigente(chaves), [chaves]);
  const revogadas = useMemo(() => (chaves ?? []).filter((c) => c.status === 'revogada'), [chaves]);
  const cnpjLimpo = somenteDigitos(fornecedorCnpj);

  if (!podeOperar) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" /> Chave PIX
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertDescription>
              Ver e cadastrar chave PIX de fornecedor exige papel admin ou financeiro.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> Chave PIX
        </CardTitle>
        <Button
          size="sm"
          variant={vigente ? 'outline' : 'default'}
          onClick={() => setCadastroAberto(true)}
          disabled={!cnpjLimpo}
        >
          {vigente ? 'Trocar chave' : 'Cadastrar chave'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {!cnpjLimpo && (
          <Alert variant="error">
            <AlertDescription>
              Cadastre o CNPJ de {fornecedorNome} antes da chave PIX — o banco recusa chave cujo
              titular não seja o CNPJ do fornecedor.
            </AlertDescription>
          </Alert>
        )}

        {isLoading && <Skeleton className="h-24 w-full" />}

        {error && (
          <Alert variant="error">
            <AlertDescription>{(error as Error).message}</AlertDescription>
          </Alert>
        )}

        {!isLoading && !error && !vigente && (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhuma chave PIX cadastrada. Sem chave validada, pagamento a este fornecedor fica sem
            trava antifraude.
          </div>
        )}

        {vigente && (
          <div className="space-y-3 rounded-md border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{vigente.tipo_chave}</Badge>
              <Badge variant="outline" className={CLASSE_STATUS[vigente.status]}>
                {ROTULO_STATUS[vigente.status]}
              </Badge>
              <span className="font-mono text-sm break-all">{vigente.chave_pix}</span>
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Titular:</dt>
                <dd className="font-medium">{documentoFormatado(vigente.titular_documento)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Cadastrada em:</dt>
                <dd>{formatDate(vigente.cadastrada_em)}</dd>
              </div>
              {vigente.validada_em && (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Validada em:</dt>
                  <dd>{formatDate(vigente.validada_em)}</dd>
                </div>
              )}
              {vigente.video_validacao_ref && (
                <div className="flex gap-2">
                  <dt className="flex items-center gap-1 text-muted-foreground">
                    <Video className="h-3 w-3" /> Videochamada:
                  </dt>
                  <dd className="break-all">{vigente.video_validacao_ref}</dd>
                </div>
              )}
            </dl>

            {vigente.status === 'pendente' && (
              <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Chave pendente: exige videochamada gravada com o fornecedor antes de receber
                  pagamento.
                </p>
                <Button
                  size="sm"
                  onClick={() => setChaveEmValidacao(vigente)}
                  disabled={!tenhoAlcada}
                  title={
                    tenhoAlcada ? undefined : 'Validar exige papel de alçada de pagamento ativo'
                  }
                >
                  <ShieldCheck className="mr-2 h-4 w-4" /> Validar chave
                </Button>
              </div>
            )}

            {vigente.status === 'pendente' && !tenhoAlcada && (
              <Alert>
                <AlertDescription>
                  Você não tem papel de alçada de pagamento ativo. Peça ao admin para atribuir o seu
                  em <code>papeis_alcada_pagamento</code> — sem ele ninguém valida a chave.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {revogadas.length > 0 && (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Ban className="h-3 w-3" /> Chaves revogadas ({revogadas.length})
            </h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Chave</TableHead>
                  <TableHead>Revogada em</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {revogadas.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.tipo_chave}</TableCell>
                    <TableCell className="font-mono text-xs break-all">{c.chave_pix}</TableCell>
                    <TableCell>{c.revogada_em ? formatDate(c.revogada_em) : '—'}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.motivo_revogacao ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <CadastrarChavePixDialog
        open={cadastroAberto}
        onOpenChange={setCadastroAberto}
        fornecedorId={fornecedorId}
        fornecedorNome={fornecedorNome}
        cnpjFornecedor={cnpjLimpo}
        temChaveVigente={!!vigente}
      />
      <ValidarChavePixDialog
        chave={chaveEmValidacao}
        onOpenChange={(aberto) => !aberto && setChaveEmValidacao(null)}
      />
    </Card>
  );
}
