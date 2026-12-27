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
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

/**
 * Pergunta em qual empresa gravar. Com uma empresa só, responde sem perguntar; com mais de
 * uma, só a pessoa decide. Fechar sem escolher devolve nulo.
 */
export function usePerguntarEmpresa() {
  const { availableEmpresas } = useEmpresaScope();
  const [assunto, setAssunto] = useState<string | null>(null);
  const responder = useRef<((empresaId: string | null) => void) | null>(null);

  const perguntarEmpresa = useCallback(
    (sobre: string): Promise<string | null> => {
      if (availableEmpresas.length <= 1) {
        return Promise.resolve(availableEmpresas[0]?.empresa_id ?? null);
      }
      return new Promise((resolve) => {
        responder.current = resolve;
        setAssunto(sobre);
      });
    },
    [availableEmpresas]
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
          {availableEmpresas.map((v) => (
            <Button
              key={v.empresa_id}
              type="button"
              variant="outline"
              className="h-auto w-full justify-start gap-3 py-3 text-left"
              onClick={() => fechar(v.empresa_id)}
            >
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {v.empresa.nome_fantasia || v.empresa.razao_social || 'Empresa sem nome visível'}
                </span>
                <span className="block text-xs text-muted-foreground">{v.empresa.cnpj}</span>
              </span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );

  return { perguntarEmpresa, empresaDialog };
}
