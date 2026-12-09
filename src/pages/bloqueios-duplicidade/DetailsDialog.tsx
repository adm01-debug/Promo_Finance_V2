import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Copy, Lock, ShieldAlert, Zap } from 'lucide-react';
import { toast } from 'sonner';
import type { BloqueioRow } from './types';
import { ResolverBloqueioPanel } from './ResolverBloqueioPanel';

interface DetailsDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  selectedBlock: BloqueioRow | null;
}

export function DetailsDialog({ open, onOpenChange, selectedBlock }: DetailsDialogProps) {
  const idempotencyKey = selectedBlock?.dados_tentativa?.idempotency_key;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-popover/95 border-border backdrop-blur-2xl rounded-[2.5rem] p-8">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-destructive/10 flex items-center justify-center">
              <ShieldAlert className="h-6 w-6 text-destructive" />
            </div>
            Detalhes do Bloqueio Cyber-Neural
          </DialogTitle>
          <DialogDescription className="text-muted-foreground font-medium pt-2">
            Análise técnica da tentativa de pagamento bloqueada pelo motor de integridade.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-card/[0.03] border border-line space-y-1">
              <span className="text-[10px] uppercase font-black text-muted-foreground/60 tracking-widest">
                ID do Evento
              </span>
              <p className="text-xs font-mono truncate">{selectedBlock?.id}</p>
            </div>
            <div className="p-4 rounded-2xl bg-card/[0.03] border border-line space-y-1">
              <span className="text-[10px] uppercase font-black text-muted-foreground/60 tracking-widest">
                Tipo de Bloqueio
              </span>
              <Badge className="bg-destructive/20 text-destructive border-none text-[10px] uppercase font-black">
                {selectedBlock?.match_type || 'EXACT MATCH'}
              </Badge>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black uppercase tracking-widest text-primary flex items-center gap-2">
                <Zap className="h-4 w-4" /> Idempotency Context
              </h4>
              {idempotencyKey && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-[10px] font-black uppercase tracking-widest gap-2 hover:bg-card/5"
                  onClick={() => {
                    void navigator.clipboard.writeText(idempotencyKey);
                    toast.success('Chave de idempotência copiada!');
                  }}
                >
                  <Copy className="h-3 w-3" /> Copiar Key
                </Button>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-black/40 border border-line font-mono text-xs overflow-hidden relative group">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity" />
              <p className="text-primary font-black mb-2 flex items-center gap-2">
                <Lock className="h-3 w-3" /> KEY:{' '}
                {selectedBlock?.dados_tentativa?.idempotency_key || 'GERADA_PELO_SISTEMA'}
              </p>
              <ScrollArea className="h-40 w-full rounded-md border-none">
                <pre className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {JSON.stringify(selectedBlock?.dados_tentativa, null, 2)}
                </pre>
              </ScrollArea>
            </div>
          </div>

          {selectedBlock && (
            <ResolverBloqueioPanel
              key={selectedBlock.id}
              bloqueio={selectedBlock}
              onResolvido={() => onOpenChange(false)}
            />
          )}
        </div>

        <DialogFooter className="gap-3 sm:gap-0">
          <Button
            variant="ghost"
            className="rounded-xl font-bold border-line h-12 px-6"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
