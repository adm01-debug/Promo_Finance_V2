import { useEffect, useMemo, useState } from 'react';
import { BookText, Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useEmpresas } from '@/hooks/useFinancialData';
import { useBalancete } from '@/hooks/useBalancete';
import { useLivroRazao } from '@/hooks/useLivroRazao';
import { downloadCSV } from '@/lib/export-contabil/utils';
import { formatCNPJ } from '@/lib/brazilian-validators';
import {
  calcularLivroRazao,
  formatarSaldoDC,
  montarCsvLivroRazao,
  montarHtmlImpressaoLivroRazao,
  nomeArquivoLivroRazao,
  periodoRazaoValido,
  type CabecalhoRazao,
} from '@/lib/contabil/livro-razao';
import { formatCurrency } from '@/lib/formatters';

interface Props {
  empresaId?: string;
  ano: number;
}

const dataBR = (iso: string) => iso.split('-').reverse().join('/');

/** Imprime o HTML em um iframe oculto (sem depender de pop-up). O HTML já vem escapado por montarHtmlImpressaoLivroRazao. */
function imprimirHtml(html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  const limpar = () =>
    window.setTimeout(() => {
      iframe.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      limpar();
      toast.error('Não foi possível preparar a impressão.');
      return;
    }
    win.onafterprint = limpar;
    win.focus();
    win.print();
    limpar();
  };
  iframe.src = url;
  document.body.appendChild(iframe);
}

export function LivroRazaoTab({ empresaId, ano }: Props) {
  const { data: empresas = [] } = useEmpresas();
  const [dataInicio, setDataInicio] = useState(`${ano}-01-01`);
  const [dataFim, setDataFim] = useState(`${ano}-12-31`);
  const [contaId, setContaId] = useState('');

  useEffect(() => {
    setDataInicio(`${ano}-01-01`);
    setDataFim(`${ano}-12-31`);
  }, [ano]);

  useEffect(() => {
    setContaId('');
  }, [empresaId]);

  const periodoOk = periodoRazaoValido(dataInicio, dataFim);

  // O balancete do mesmo período fornece o plano (contas analíticas) e o saldo
  // anterior de cada conta — fn_livro_razao só devolve o movimento do período.
  const balancete = useBalancete({ empresaId, dataInicio, dataFim });
  const razao = useLivroRazao({ empresaId, contaId: contaId || undefined, dataInicio, dataFim });

  const contas = useMemo(
    () => (balancete.data ?? []).filter((c) => c.aceita_lancamento),
    [balancete.data]
  );
  const conta = useMemo(() => contas.find((c) => c.conta_id === contaId), [contas, contaId]);

  const calculado = useMemo(
    () => (conta && razao.data ? calcularLivroRazao(conta.saldo_anterior, razao.data) : null),
    [conta, razao.data]
  );

  const empresa = empresas.find((e) => e.id === empresaId);
  const cabecalho: CabecalhoRazao | null = conta
    ? {
        empresa: empresa?.razao_social ?? '',
        cnpj: empresa?.cnpj ? formatCNPJ(empresa.cnpj) : '',
        conta: `${conta.codigo} - ${conta.nome}`,
        dataInicio,
        dataFim,
      }
    : null;

  const exportarCsv = () => {
    if (!calculado || !cabecalho || !conta) return;
    downloadCSV(
      montarCsvLivroRazao(cabecalho, calculado),
      nomeArquivoLivroRazao(conta.codigo, dataInicio, dataFim)
    );
    toast.success(`Livro Razão exportado (${calculado.linhas.length} lançamentos).`);
  };

  const imprimir = () => {
    if (!calculado || !cabecalho) return;
    imprimirHtml(montarHtmlImpressaoLivroRazao(cabecalho, calculado));
  };

  if (!empresaId) {
    return (
      <Card className="p-12 text-center">
        <CardContent className="space-y-3">
          <BookText className="mx-auto h-12 w-12 text-primary opacity-40" aria-hidden />
          <p className="text-xl font-black tracking-tight">Livro Razão</p>
          <p className="text-sm text-muted-foreground">
            Selecione uma empresa para consultar o Livro Razão.
          </p>
        </CardContent>
      </Card>
    );
  }

  const erro = balancete.error ?? razao.error;
  const carregando = balancete.isLoading || (Boolean(contaId) && razao.isLoading);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div>
          <CardTitle className="text-2xl font-black tracking-tighter">Livro Razão</CardTitle>
          <CardDescription>
            Movimento de uma conta no período, com saldo anterior e saldo corrente por lançamento.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="rounded-2xl"
            onClick={exportarCsv}
            disabled={!calculado}
          >
            <Download className="mr-2 h-4 w-4" aria-hidden /> CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-2xl"
            onClick={imprimir}
            disabled={!calculado}
          >
            <Printer className="mr-2 h-4 w-4" aria-hidden /> Imprimir
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label
              htmlFor="razao-conta"
              className="text-[10px] font-black uppercase tracking-widest opacity-60"
            >
              Conta
            </Label>
            <Select value={contaId} onValueChange={setContaId}>
              <SelectTrigger id="razao-conta" className="rounded-2xl">
                <SelectValue
                  placeholder={balancete.isLoading ? 'Carregando contas…' : 'Selecione a conta'}
                />
              </SelectTrigger>
              <SelectContent>
                {contas.map((c) => (
                  <SelectItem key={c.conta_id} value={c.conta_id}>
                    {c.codigo} — {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="razao-inicio"
              className="text-[10px] font-black uppercase tracking-widest opacity-60"
            >
              Data inicial
            </Label>
            <Input
              id="razao-inicio"
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="razao-fim"
              className="text-[10px] font-black uppercase tracking-widest opacity-60"
            >
              Data final
            </Label>
            <Input
              id="razao-fim"
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="rounded-2xl"
            />
          </div>
        </div>

        {!periodoOk && (
          <p role="alert" className="text-sm font-medium text-destructive">
            Período inválido: a data inicial deve ser anterior ou igual à data final.
          </p>
        )}

        {erro && (
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            Não foi possível carregar o Livro Razão: {erro.message}
          </p>
        )}

        {!contaId && !erro && (
          <p className="rounded-2xl border border-dashed border-border/60 px-4 py-10 text-center text-sm text-muted-foreground">
            Selecione uma conta para ver o razão.
          </p>
        )}

        {contaId && carregando && (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-xl" />
            ))}
          </div>
        )}

        {calculado && !carregando && (
          <>
            {calculado.totais.linhasInvalidas > 0 && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {calculado.totais.linhasInvalidas} movimento(s) com valor ou tipo inválido foram
                desconsiderados — confira a escrituração.
              </p>
            )}
            <div className="rounded-3xl border border-border/40 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[7rem]">Data</TableHead>
                    <TableHead>Histórico</TableHead>
                    <TableHead className="text-right">Débito</TableHead>
                    <TableHead className="text-right">Crédito</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="bg-muted/20 font-semibold">
                    <TableCell />
                    <TableCell>Saldo anterior</TableCell>
                    <TableCell />
                    <TableCell />
                    <TableCell className="text-right tabular-nums">
                      {formatarSaldoDC(calculado.totais.saldoAnterior)}
                    </TableCell>
                  </TableRow>
                  {calculado.linhas.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Nenhum lançamento nesta conta entre {dataBR(dataInicio)} e {dataBR(dataFim)}
                        .
                      </TableCell>
                    </TableRow>
                  )}
                  {calculado.linhas.map((l, i) => (
                    <TableRow key={`${l.data}-${i}`}>
                      <TableCell className="tabular-nums">{dataBR(l.data)}</TableCell>
                      <TableCell>{l.historico}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.debito ? formatCurrency(l.debito) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.credito ? formatCurrency(l.credito) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarSaldoDC(l.saldo)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="font-bold">
                    <TableCell />
                    <TableCell>Totais do período</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(calculado.totais.debitos)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(calculado.totais.creditos)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatarSaldoDC(calculado.totais.saldoFinal)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
