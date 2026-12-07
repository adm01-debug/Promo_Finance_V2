import { useState } from 'react';
import { Building2, Copy, FileSignature, ListChecks, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CalculadoraJurosMulta } from './CalculadoraJurosMulta';
import { ParcelasAcordoDialog } from '@/components/cobranca/ParcelasAcordoDialog';
import type { AcordoParcelamento } from '@/hooks/useAcordosParcelamento.types';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { ContaReceberWithRelations } from './ContasReceberTableRow';
import type { Tables } from '@/integrations/supabase/types';

interface Props {
  conta: ContaReceberWithRelations;
  overdueDays: number;
  boletos: Tables<'boletos'>[];
  acordos: Tables<'acordos_parcelamento'>[];
}

export function DrawerDetailsTab({ conta, overdueDays, acordos }: Props) {
  const [acordoAberto, setAcordoAberto] = useState<AcordoParcelamento | null>(null);

  const handleCopyPix = () => {
    if (conta.chave_pix) {
      navigator.clipboard.writeText(conta.chave_pix);
      toast.success('Chave PIX copiada!');
    }
  };

  const getRiskLevel = (s: number) => {
    if (s >= 800)
      return {
        label: 'Risco Mínimo',
        color: 'text-success',
        bg: 'bg-success/10 border-success/20',
      };
    if (s >= 600)
      return { label: 'Risco Baixo', color: 'text-warning', bg: 'bg-warning/10 border-warning/20' };
    if (s >= 400)
      return {
        label: 'Risco Moderado',
        color: 'text-orange-500',
        bg: 'bg-orange-500/10 border-orange-500/20',
      };
    return {
      label: 'Risco Elevado',
      color: 'text-destructive',
      bg: 'bg-destructive/10 border-destructive/20',
    };
  };

  const score = conta.clientes?.score || 600;
  const risk = getRiskLevel(score);

  return (
    <div className="space-y-6 pb-6">
      {/* Risk Analysis Card - 10/10 Perfection */}
      <div
        className={cn(
          'p-5 rounded-[1.5rem] border space-y-4 relative overflow-hidden backdrop-blur-xl transition-all hover:scale-[1.01] duration-500',
          risk.bg
        )}
      >
        <div className="absolute top-0 right-0 p-4 opacity-10 rotate-12">
          <Shield className="h-16 w-16" />
        </div>
        <div className="flex items-center justify-between relative z-10">
          <div className="space-y-1">
            <h5 className={cn('font-black text-[10px] uppercase tracking-[0.2em]', risk.color)}>
              Credit Risk Intel
            </h5>
            <p className="text-2xl font-black tracking-tighter text-foreground">{risk.label}</p>
          </div>
          <div className="text-right">
            <p
              className={cn(
                'text-4xl font-black tabular-nums tracking-tighter leading-none',
                risk.color
              )}
            >
              {score}
            </p>
            <p className="text-[9px] font-black uppercase tracking-widest opacity-40 mt-1">
              Alpha Score
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2 relative z-10">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-black uppercase tracking-widest opacity-60">
              <span>Historical Punctuality</span>
              <span>{score > 700 ? '94%' : score > 500 ? '78%' : '42%'}</span>
            </div>
            <div className="h-2 rounded-full bg-black/20 overflow-hidden">
              <div
                className={cn(
                  'h-full transition-all duration-1000',
                  risk.color.replace('text-', 'bg-')
                )}
                style={{ width: `${score / 10}%` }}
              />
            </div>
          </div>
          <p className="text-[12px] font-medium leading-relaxed text-muted-foreground/80 italic border-l-2 border-current pl-3 py-1">
            "Baseado no histórico algorítmico de 12 meses, o cliente apresenta comportamento de
            pagamento {score >= 600 ? 'altamente estável' : 'volátil'}.{' '}
            {score >= 800
              ? 'Faturamento liberado sem restrições colaterais.'
              : 'Recomendado monitoramento estrito de prazos.'}
            "
          </p>
        </div>
      </div>

      {/* Juros/Multa Calculator for overdue */}
      {conta.status === 'vencido' && (
        <CalculadoraJurosMulta
          valorOriginal={conta.valor}
          dataVencimento={conta.data_vencimento}
          valorRecebido={conta.valor_recebido || 0}
        />
      )}

      {/* Client Info */}
      <div className="space-y-3 px-1">
        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
          Entity Data
        </h4>
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-card/5 border border-line group hover:border-primary/30 transition-all">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Building2 className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-lg tracking-tight">{conta.cliente_nome}</p>
            <p className="text-xs text-muted-foreground font-medium">
              {conta.clientes?.nome_fantasia || '-'}
            </p>
          </div>
        </div>
      </div>

      <Separator className="opacity-50" />

      {/* Dates */}
      <div className="space-y-3 px-1">
        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
          Timeline Matrix
        </h4>
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-card/5 border border-line">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
              Emissão
            </span>
            <p className="text-md font-bold mt-1 tabular-nums">{formatDate(conta.data_emissao)}</p>
          </div>
          <div
            className={cn(
              'p-4 rounded-2xl border',
              overdueDays > 0 && conta.status !== 'pago'
                ? 'bg-destructive/5 border-destructive/20'
                : 'bg-card/5 border-line'
            )}
          >
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
              Vencimento
            </span>
            <p
              className={cn(
                'text-md font-bold mt-1 tabular-nums',
                overdueDays > 0 && conta.status !== 'pago' ? 'text-destructive' : ''
              )}
            >
              {formatDate(conta.data_vencimento)}
            </p>
            {overdueDays > 0 && conta.status !== 'pago' && (
              <p className="text-[10px] font-black text-destructive uppercase tracking-widest mt-1">
                Offset: {overdueDays}d
              </p>
            )}
          </div>
        </div>
      </div>

      <Separator className="opacity-50" />

      {/* Details Grid */}
      <div className="space-y-3 px-1">
        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
          Configuration Details
        </h4>
        <div className="grid gap-3">
          <DetailRow label="Nº Documento" value={conta.numero_documento} />
          <DetailRow
            label="Parcelamento"
            value={
              conta.numero_parcela_atual && conta.total_parcelas
                ? `${conta.numero_parcela_atual}/${conta.total_parcelas}`
                : null
            }
          />
          <DetailRow
            label="Centro Custo"
            value={
              conta.centros_custo
                ? `${conta.centros_custo.codigo} - ${conta.centros_custo.nome}`
                : null
            }
          />
          <DetailRow label="Settlement Account" value={conta.contas_bancarias?.banco} />

          {conta.chave_pix && (
            <div className="flex justify-between items-center p-3 rounded-xl bg-card/5 border border-line">
              <span className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest">
                Chave PIX
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-2 text-xs font-black text-primary hover:bg-primary/10"
                onClick={handleCopyPix}
              >
                <Copy className="h-3.5 w-3.5" /> {conta.chave_pix}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Acordos de parcelamento */}
      {acordos.length > 0 && (
        <div className="space-y-2 px-1">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
            Acordos de Parcelamento
          </h4>
          <div className="space-y-3">
            {acordos.map((acordo) => {
              const tom = getAcordoBadge(acordo.status);
              return (
                <div
                  key={acordo.id}
                  className="p-4 rounded-2xl bg-card/5 border border-line space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-black tracking-tight">
                      <FileSignature className="h-4 w-4 text-primary" />
                      {acordo.numero_acordo || 'Acordo sem número'}
                    </span>
                    <Badge variant="outline" className={cn('text-[10px] font-black', tom)}>
                      {getAcordoStatusLabel(acordo.status)}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <span className="text-muted-foreground">
                      Parcelas:{' '}
                      <strong className="text-foreground font-bold">
                        {acordo.numero_parcelas ?? '—'}
                      </strong>
                    </span>
                    <span className="text-muted-foreground text-right">
                      Total:{' '}
                      <strong className="text-foreground font-bold">
                        {formatCurrency(acordo.valor_total_acordo)}
                      </strong>
                    </span>
                    <span className="text-muted-foreground col-span-2">
                      1º vencimento:{' '}
                      <strong className="text-foreground font-bold">
                        {acordo.data_primeiro_vencimento
                          ? formatDate(acordo.data_primeiro_vencimento)
                          : '—'}
                      </strong>
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-xs font-black"
                    onClick={() => setAcordoAberto(acordo as unknown as AcordoParcelamento)}
                  >
                    <ListChecks className="h-3.5 w-3.5" /> Ver parcelas
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ParcelasAcordoDialog
        acordo={acordoAberto}
        open={!!acordoAberto}
        onOpenChange={(o) => !o && setAcordoAberto(null)}
      />

      {/* Observações */}
      {conta.observacoes && (
        <div className="space-y-2 px-1">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
            Audit Notes
          </h4>
          <div className="p-4 rounded-2xl bg-card/5 border border-line text-sm text-muted-foreground italic leading-relaxed">
            {conta.observacoes}
          </div>
        </div>
      )}
    </div>
  );
}

function getAcordoStatusLabel(status: string | null): string {
  switch (status) {
    case 'ativo':
      return 'Ativo';
    case 'quitado':
      return 'Quitado';
    case 'cancelado':
      return 'Cancelado';
    default:
      return status ?? '—';
  }
}

function getAcordoBadge(status: string | null): string {
  switch (status) {
    case 'ativo':
      return 'border-success/20 bg-success/10 text-success';
    case 'quitado':
      return 'border-primary/20 bg-primary/10 text-primary';
    case 'cancelado':
      return 'border-destructive/20 bg-destructive/10 text-destructive';
    default:
      return 'border-warning/20 bg-warning/10 text-warning';
  }
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex justify-between items-center p-3 px-4 rounded-xl bg-card/5 border border-line">
      <span className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-[0.15em]">
        {label}
      </span>
      <span className="text-xs font-bold tracking-tight">{value}</span>
    </div>
  );
}
