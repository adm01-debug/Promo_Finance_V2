import { format } from 'date-fns';
import { Activity } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { useVirtualRows } from '@/hooks/useVirtualRows';
import type { PartidaFlat } from './types';

interface Props {
  diario: PartidaFlat[];
  totais: { debito: number; credito: number };
}

const LIMITE_PARTIDAS = 1000;

export function DiarioTable({ diario, totais }: Props) {
  // E-070: até 1.000 partidas; acima de 50 só as linhas visíveis entram no
  // <tbody> (linhas de espaçamento mantêm a altura), sem motion por linha.
  const partidas = diario.slice(0, LIMITE_PARTIDAS);
  const { parentRef, virtualizer, enabled } = useVirtualRows({
    count: partidas.length,
    estimateSize: 72,
  });

  if (diario.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground border border-dashed border-white/10 rounded-[2.5rem] bg-card/[0.02]">
        <Activity className="h-10 w-10 opacity-20 mb-4" />
        <p className="text-sm font-bold uppercase tracking-widest">Nenhuma partida no período</p>
      </div>
    );
  }
  const diff = totais.debito - totais.credito;
  const ok = Math.abs(diff) < 0.01;
  const itens = enabled ? virtualizer.getVirtualItems() : [];
  const linhas = enabled ? itens.map((vi) => ({ p: partidas[vi.index], i: vi.index })) : null;
  const paddingTop = itens.length > 0 ? itens[0].start : 0;
  const paddingBottom =
    itens.length > 0 ? virtualizer.getTotalSize() - itens[itens.length - 1].end : 0;
  return (
    <div
      ref={parentRef}
      className={cn(
        'rounded-[2rem] border border-white/5 bg-card/[0.01] shadow-inner',
        enabled ? 'max-h-[70vh] overflow-auto' : 'overflow-hidden'
      )}
    >
      <Table>
        <TableHeader className="bg-card/5">
          <TableRow className="border-white/5 hover:bg-transparent">
            <TableHead className="text-[10px] font-black uppercase tracking-widest p-6">
              Data
            </TableHead>
            <TableHead className="text-[10px] font-black uppercase tracking-widest">Nº</TableHead>
            <TableHead className="text-[10px] font-black uppercase tracking-widest">
              Histórico
            </TableHead>
            <TableHead className="text-[10px] font-black uppercase tracking-widest">
              Conta Contábil
            </TableHead>
            <TableHead className="text-right text-[10px] font-black uppercase tracking-widest">
              Débito
            </TableHead>
            <TableHead className="text-right text-[10px] font-black uppercase tracking-widest">
              Crédito
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paddingTop > 0 && (
            <tr aria-hidden style={{ height: paddingTop }}>
              <td colSpan={6} />
            </tr>
          )}
          {(linhas ?? partidas.map((p, i) => ({ p, i }))).map(({ p, i }) => (
            <tr key={i} className="border-white/5 hover:bg-card/5 transition-colors group/row">
              <TableCell className="p-6 text-[10px] font-black uppercase tracking-widest opacity-60">
                {format(new Date(`${p.data}T00:00:00`), 'dd/MM/yyyy')}
              </TableCell>
              <TableCell>
                <Badge
                  variant="outline"
                  className="font-mono font-black text-[10px] border-none bg-primary/10 text-primary px-2 rounded-lg"
                >
                  {p.numero ?? '—'}
                </Badge>
              </TableCell>
              <TableCell
                className="max-w-[300px] truncate font-bold text-foreground/80"
                title={p.historico}
              >
                {p.historico}
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-mono text-[11px] font-black text-primary">
                    {p.conta_codigo}
                  </span>
                  <span className="text-[10px] font-bold opacity-40 uppercase tracking-widest truncate max-w-[200px]">
                    {p.conta_nome}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-right font-mono font-black text-xs tabular-nums text-success">
                {p.debito ? formatCurrency(p.debito) : '—'}
              </TableCell>
              <TableCell className="text-right font-mono font-black text-xs tabular-nums text-destructive">
                {p.credito ? formatCurrency(p.credito) : '—'}
              </TableCell>
            </tr>
          ))}
          {paddingBottom > 0 && (
            <tr aria-hidden style={{ height: paddingBottom }}>
              <td colSpan={6} />
            </tr>
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4} className="font-semibold">
              Totais
            </TableCell>
            <TableCell className="text-right font-mono font-semibold">
              {formatCurrency(totais.debito)}
            </TableCell>
            <TableCell className="text-right font-mono font-semibold">
              {formatCurrency(totais.credito)}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell colSpan={6} className="py-2">
              <div
                className={`flex flex-wrap items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium ${
                  ok
                    ? 'bg-success/10 text-success border border-success/20'
                    : 'bg-warning/10 text-warning border border-warning/20'
                }`}
                role="status"
                aria-live="polite"
              >
                <span aria-hidden>{ok ? '✓' : '⚠'}</span>
                {ok ? (
                  <span>Validação OK · Débitos = Créditos = {formatCurrency(totais.debito)}</span>
                ) : (
                  <span>
                    Partidas dobradas não fecham · Diferença: {formatCurrency(Math.abs(diff))}
                  </span>
                )}
              </div>
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
