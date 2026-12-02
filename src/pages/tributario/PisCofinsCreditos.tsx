import { useMemo, useState } from 'react';
import { PageHeader, PageBackground } from '@/components/layout/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Info, Plus, Receipt, Trash2 } from 'lucide-react';
import { LABEL_RECEITA, REGRAS_CREDITO, apurarPisCofins } from '@/lib/tributario/pis-cofins';
import type {
  ItemCredito,
  ItemReceita,
  NaturezaCredito,
  NaturezaReceita,
} from '@/lib/tributario/pis-cofins';
import { formatCurrency } from '@/lib/formatters';
import { pct, NATUREZAS_RECEITA, num, NATUREZAS_CREDITO } from './PisCofinsCreditos.helpers';
import { MemoriaTable } from './PisCofinsCreditos.MemoriaTable';
import { PisCofinsCreditosSaldoCredorPIS } from './PisCofinsCreditosSaldoCredorPIS';

export default function PisCofinsCreditos() {
  const [receitas, setReceitas] = useState<ItemReceita[]>([
    {
      descricao: 'Vendas no mercado interno',
      valor: 500_000,
      natureza: 'tributada',
      icmsDestacado: 90_000,
    },
  ]);
  const [creditos, setCreditos] = useState<ItemCredito[]>([
    {
      descricao: 'Insumos de produção',
      natureza: 'insumos',
      valor: 180_000,
      icmsDestacado: 32_400,
    },
  ]);
  const [saldoPis, setSaldoPis] = useState(0);
  const [saldoCofins, setSaldoCofins] = useState(0);
  const [retPis, setRetPis] = useState(0);
  const [retCofins, setRetCofins] = useState(0);

  const resultado = useMemo(
    () =>
      apurarPisCofins({
        receitas,
        creditos,
        saldoCredorAnteriorPis: saldoPis,
        saldoCredorAnteriorCofins: saldoCofins,
        retencoesPis: retPis,
        retencoesCofins: retCofins,
      }),
    [receitas, creditos, saldoPis, saldoCofins, retPis, retCofins]
  );

  const patchReceita = (i: number, patch: Partial<ItemReceita>) =>
    setReceitas((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const patchCredito = (i: number, patch: Partial<ItemCredito>) =>
    setCreditos((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  return (
    <div className="relative min-h-screen">
      <PageBackground />
      <div className="container relative z-10 mx-auto space-y-6 p-4 md:p-6">
        <PageHeader
          title="PIS/COFINS não cumulativo"
          subtitle="Apuração de débitos e créditos com exclusão do ICMS da base (Tema 69), rateio de receitas mistas e controle de saldo credor."
          badge="Etapa E"
          icon={Receipt}
          gradientFrom="from-primary/80"
          gradientVia="via-primary"
          gradientTo="to-success"
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Receita bruta ajustada</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {formatCurrency(resultado.receitaBruta)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Tributada: {formatCurrency(resultado.receitaTributada)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Créditos apropriados</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {formatCurrency(resultado.pis.creditoPeriodo + resultado.cofins.creditoPeriodo)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Rateio aplicado: {pct(resultado.percentualRateio)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total a recolher</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-primary">
                {formatCurrency(resultado.totalARecolher)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              PIS {formatCurrency(resultado.pis.aRecolher)} · COFINS{' '}
              {formatCurrency(resultado.cofins.aRecolher)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Carga efetiva</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{pct(resultado.cargaEfetiva)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Saldo credor:{' '}
              {formatCurrency(resultado.pis.saldoCredorFinal + resultado.cofins.saldoCredorFinal)}
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="receitas" className="mt-6">
          <TabsList>
            <TabsTrigger value="receitas">Receitas</TabsTrigger>
            <TabsTrigger value="creditos">Créditos</TabsTrigger>
            <TabsTrigger value="apuracao">Apuração</TabsTrigger>
            <TabsTrigger value="regras">Rol de créditos</TabsTrigger>
          </TabsList>

          <TabsContent value="receitas" className="space-y-4">
            {receitas.map((r, i) => (
              <Card key={`receita-${i}`}>
                <CardContent className="grid gap-4 pt-6 md:grid-cols-5">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`piscofins-receita-descricao-${i}`}>Descrição</Label>
                    <Input
                      id={`piscofins-receita-descricao-${i}`}
                      value={r.descricao ?? ''}
                      onChange={(e) => patchReceita(i, { descricao: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-receita-natureza-${i}`}>Natureza</Label>
                    <Select
                      value={r.natureza}
                      onValueChange={(v) => patchReceita(i, { natureza: v as NaturezaReceita })}
                    >
                      <SelectTrigger id={`piscofins-receita-natureza-${i}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {NATUREZAS_RECEITA.map((n) => (
                          <SelectItem key={n} value={n}>
                            {LABEL_RECEITA[n]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-receita-valor-${i}`}>Valor</Label>
                    <Input
                      id={`piscofins-receita-valor-${i}`}
                      inputMode="decimal"
                      value={String(r.valor)}
                      onChange={(e) => patchReceita(i, { valor: num(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-icms-destacado-${i}`}>ICMS destacado</Label>
                    <Input
                      id={`piscofins-icms-destacado-${i}`}
                      inputMode="decimal"
                      value={String(r.icmsDestacado ?? 0)}
                      onChange={(e) => patchReceita(i, { icmsDestacado: num(e.target.value) })}
                    />
                  </div>
                  <div className="md:col-span-5 flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setReceitas((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Remover
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            <Button
              variant="outline"
              onClick={() => setReceitas((prev) => [...prev, { valor: 0, natureza: 'tributada' }])}
            >
              <Plus className="mr-2 h-4 w-4" /> Adicionar receita
            </Button>
          </TabsContent>

          <TabsContent value="creditos" className="space-y-4">
            {creditos.map((c, i) => (
              <Card key={`credito-${i}`}>
                <CardContent className="grid gap-4 pt-6 md:grid-cols-5">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`piscofins-credito-descricao-${i}`}>Descrição</Label>
                    <Input
                      id={`piscofins-credito-descricao-${i}`}
                      value={c.descricao ?? ''}
                      onChange={(e) => patchCredito(i, { descricao: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor={`piscofins-natureza-do-credito-${i}`}>
                      Natureza do crédito
                    </Label>
                    <Select
                      value={c.natureza}
                      onValueChange={(v) => patchCredito(i, { natureza: v as NaturezaCredito })}
                    >
                      <SelectTrigger id={`piscofins-natureza-do-credito-${i}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {NATUREZAS_CREDITO.map((n) => (
                          <SelectItem key={n} value={n}>
                            {REGRAS_CREDITO[n].descricao}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-credito-valor-${i}`}>Valor</Label>
                    <Input
                      id={`piscofins-credito-valor-${i}`}
                      inputMode="decimal"
                      value={String(c.valor)}
                      onChange={(e) => patchCredito(i, { valor: num(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-icms-na-entrada-${i}`}>ICMS na entrada</Label>
                    <Input
                      id={`piscofins-icms-na-entrada-${i}`}
                      inputMode="decimal"
                      value={String(c.icmsDestacado ?? 0)}
                      onChange={(e) => patchCredito(i, { icmsDestacado: num(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`piscofins-parcelas-${i}`}>Parcelas</Label>
                    <Input
                      id={`piscofins-parcelas-${i}`}
                      inputMode="numeric"
                      value={String(c.parcelas ?? 1)}
                      onChange={(e) => patchCredito(i, { parcelas: num(e.target.value) })}
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-8">
                    <Switch
                      id={`piscofins-fornecedor-pf-${i}`}
                      checked={c.fornecedorPessoaFisica ?? false}
                      onCheckedChange={(v) => patchCredito(i, { fornecedorPessoaFisica: v })}
                    />
                    <Label htmlFor={`piscofins-fornecedor-pf-${i}`} className="text-sm">
                      Fornecedor PF
                    </Label>
                  </div>
                  <div className="flex items-center gap-2 pt-8">
                    <Switch
                      id={`piscofins-entrada-sem-incidencia-${i}`}
                      checked={c.entradaSemIncidencia ?? false}
                      onCheckedChange={(v) => patchCredito(i, { entradaSemIncidencia: v })}
                    />
                    <Label htmlFor={`piscofins-entrada-sem-incidencia-${i}`} className="text-sm">
                      Entrada sem incidência
                    </Label>
                  </div>
                  <div className="md:col-span-5 flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCreditos((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Remover
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            <Button
              variant="outline"
              onClick={() => setCreditos((prev) => [...prev, { natureza: 'insumos', valor: 0 }])}
            >
              <Plus className="mr-2 h-4 w-4" /> Adicionar crédito
            </Button>
          </TabsContent>

          <TabsContent value="apuracao" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Saldos e retenções</CardTitle>
                <CardDescription>
                  Saldo credor de períodos anteriores e CSRF retida na fonte.
                </CardDescription>
              </CardHeader>
              <PisCofinsCreditosSaldoCredorPIS
                saldoPis={saldoPis}
                setSaldoPis={setSaldoPis}
                saldoCofins={saldoCofins}
                setSaldoCofins={setSaldoCofins}
                retPis={retPis}
                setRetPis={setRetPis}
                retCofins={retCofins}
                setRetCofins={setRetCofins}
              />
            </Card>

            {resultado.alertas.length > 0 && (
              <div className="space-y-2">
                {resultado.alertas.map((a, i) => (
                  <Alert key={`alerta-${i}`}>
                    <Info className="h-4 w-4" />
                    <AlertDescription>{a}</AlertDescription>
                  </Alert>
                ))}
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Memória de cálculo</CardTitle>
              </CardHeader>
              <CardContent>
                <MemoriaTable linhas={resultado.memoria} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="regras">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Rol de créditos (art. 3º das Leis 10.637/02 e 10.833/03)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Natureza</TableHead>
                        <TableHead>Fundamento</TableHead>
                        <TableHead>Observação</TableHead>
                        <TableHead className="text-right">Crédito</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {NATUREZAS_CREDITO.map((n) => {
                        const regra = REGRAS_CREDITO[n];
                        return (
                          <TableRow key={n}>
                            <TableCell className="font-medium">{regra.descricao}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {regra.fundamento}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {regra.observacao ?? '—'}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge variant={regra.permiteCredito ? 'default' : 'secondary'}>
                                {regra.permiteCredito ? 'Permitido' : 'Vedado'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
