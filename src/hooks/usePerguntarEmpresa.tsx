import { useCallback, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';

/**
 * Pergunta em qual empresa ativa gravar. Com uma empresa só, responde sem perguntar; com mais de
 * uma, só a pessoa decide. Fechar sem escolher devolve nulo.
 */
export function usePerguntarEmpresa() {
  const { opcoes } = useEmpresaEmUso();
  const [assunto, setAssunto] = useState<string | null>(null);
  const responder = useRef<((empresaId: string | null) => void) | null>(null);

  const perguntarEmpresa = useCallback(
    (sobre: string): Promise<string | null> => {
      if (opcoes.length <= 1) {
        return Promise.resolve(opcoes[0]?.id ?? null);
      }
      return new Promise((resolve) => {
        responder.current = resolve;
        setAssunto(sobre);
      });
    },
    [opcoes]
  );

  const fechar = (empresaId: string | null) => {
    setAssunto(null);
    responder.current?.(empresaId);
    responder.current = null;
  };

  const empresaDialog = (
    <Dialog open={assunto !== null} onOpenChange={(aberto) => !aberto && fechar(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Em qual empresa?</DialogTitle>
          <DialogDescription>{assunto}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {opcoes.map((v) => (
            <Button
              key={v.id}
              type="button"
              variant="outline"
              className="h-auto w-full justify-start gap-3 py-3 text-left"
              onClick={() => fechar(v.id)}
            >
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{v.nome}</span>
                <span className="block text-xs text-muted-foreground">{v.cnpj}</span>
              </span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );

  return { perguntarEmpresa, empresaDialog };
}
