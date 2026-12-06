// COMPONENTE: CALCULADORA DE IVA (CBS + IBS) — chama a edge function `calculo-iva`

import { useState } from 'react';
import { Calculator, Loader2, TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ANOS_IVA, SETORES_IVA, useCalculoIva, type AnoIva } from '@/hooks/useCalculoIva';
import { formatCurrency } from '@/lib/formatters';

export function CalculoIvaPanel() {
  const [faturamento, setFaturamento] = useState('');
  const [ano, setAno] = useState<AnoIva>(2026);
  const [setor, setSetor] = useState<string>('geral');

  const { calcular, resultado, carregando, erro, jaCalculou } = useCalculoIva();

  const valor = Number(faturamento);
  const faturamentoValido = faturamento.trim() !== '' && Number.isFinite(valor) && valor > 0;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!faturamentoValido || carregando) return;
    calcular({ faturamentoAnual: valor, ano, setor });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="text-lg">Parâmetros</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="iva-faturamento">Faturamento anual (R$)</Label>
              <Input
                id="iva-faturamento"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                placeholder="1000000"
                value={faturamento}
                onChange={(e) => setFaturamento(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="iva-ano">Ano da transição</Label>
              <Select value={String(ano)} onValueChange={(v) => setAno(Number(v) as AnoIva)}>
                <SelectTrigger id="iva-ano">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ANOS_IVA.map((a) => (
                    <SelectItem key={a} value={String(a)}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="iva-setor">Setor</Label>
              <Select value={setor} onValueChange={setSetor}>
                <SelectTrigger id="iva-setor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SETORES_IVA.map((s) => (
                    <SelectItem key={s.valor} value={s.valor}>
                      {s.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button type="submit" className="w-full" disabled={!faturamentoValido || carregando}>
              {carregando ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Calculando…
                </>
              ) : (
                <>
                  <Calculator className="mr-2 h-4 w-4" /> Calcular IVA
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4 lg:col-span-2">
        {erro && (
          <Alert variant="error">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Não foi possível calcular</AlertTitle>
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}

        {!jaCalculou && !carregando && (
          <Card className="border-dashed">
            <CardContent className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-center">
              <Calculator className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Informe o faturamento anual, o ano da transição e o setor para ver quanto a empresa
                paga de CBS e IBS.
              </p>
            </CardContent>
          </Card>
        )}

        {carregando && (
          <Card>
            <CardContent className="flex min-h-[220px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {resultado && !carregando && !erro && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">CBS (federal)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{formatCurrency(resultado.cbs)}</div>
                  <p className="text-xs text-muted-foreground">
                    Alíquota {resultado.config.aliq_cbs.toFixed(2)}%
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    IBS (estadual/municipal)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{formatCurrency(resultado.ibs)}</div>
                  <p className="text-xs text-muted-foreground">
                    Alíquota {resultado.config.aliq_ibs.toFixed(2)}%
                  </p>
                </CardContent>
              </Card>
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">Total do IVA</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">
                    {formatCurrency(resultado.totalIVA)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Carga efetiva {resultado.cargaEfetiva.toFixed(2)}%
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Como esse valor foi formado</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Ano da transição</span>
                  <span className="font-medium">{resultado.ano}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Redutor do setor</span>
                  <span className="font-medium">
                    {resultado.config.redutor_setorial.toFixed(0)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Faturamento informado</span>
                  <span className="font-medium">{formatCurrency(valor)}</span>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
