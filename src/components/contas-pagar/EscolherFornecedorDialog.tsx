import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBuscaFornecedor, useUsarFornecedorDoSingu } from '@/hooks/useFornecedorDaConta';
import { buildSinguNovoFornecedorUrl, normalizarDocumento } from '@/lib/singuWeb';
import { toast } from '@/hooks/use-toast';

export interface FornecedorEscolhido {
  id: string;
  nome: string;
}

interface EscolherFornecedorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresaId: string | null | undefined;
  nomeSugerido?: string | null;
  documentoSugerido?: string | null;
  onEscolher: (fornecedor: FornecedorEscolhido) => void;
}

interface OpcaoProps {
  nome: string;
  detalhe: string;
  disabled: boolean;
  onClick: () => void;
}

function Opcao({ nome, detalhe, disabled, onClick }: OpcaoProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className="h-auto w-full justify-start gap-3 py-2 text-left"
    >
      <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0">
        <span className="block truncate font-medium">{nome}</span>
        <span className="block truncate text-xs text-muted-foreground">{detalhe}</span>
      </span>
    </Button>
  );
}

/**
 * Escolhe quem recebe a conta. O cadastro é do Singu: aqui só se escolhe; quem não existe
 * é pedido lá.
 */
export function EscolherFornecedorDialog({
  open,
  onOpenChange,
  empresaId,
  nomeSugerido,
  documentoSugerido,
  onEscolher,
}: EscolherFornecedorDialogProps) {
  const [termo, setTermo] = useState('');
  useEffect(() => {
    if (open) setTermo(nomeSugerido ?? '');
  }, [open, nomeSugerido]);

  const busca = useBuscaFornecedor(open ? empresaId : null, termo);
  const usarDoSingu = useUsarFornecedorDoSingu();
  const locais = busca.data?.locais ?? [];
  const jaUsados = new Set(locais.map((f) => normalizarDocumento(f.cnpj)).filter(Boolean));
  const doSingu = (busca.data?.singu.itens ?? []).filter(
    (f) => !jaUsados.has(normalizarDocumento(f.documento))
  );
  const procurou = termo.trim().length >= 2;

  const escolher = (f: FornecedorEscolhido) => {
    onEscolher(f);
    onOpenChange(false);
  };

  const escolherDoSingu = (singuEmpresaId: string, nome: string) => {
    if (!empresaId) return;
    usarDoSingu.mutate(
      { empresaId, singuEmpresaId },
      {
        onSuccess: (id) => escolher({ id, nome }),
        onError: (error: Error) =>
          toast({
            title: 'Não foi possível usar este fornecedor',
            description: error.message,
            variant: 'destructive',
          }),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Escolher fornecedor</DialogTitle>
          <DialogDescription>
            O cadastro de fornecedor é do Singu. Procure pelo nome ou CNPJ.
          </DialogDescription>
        </DialogHeader>

        <Input
          autoFocus
          aria-label="Nome ou CNPJ do fornecedor"
          placeholder="Nome ou CNPJ"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />

        {!empresaId && (
          <p className="text-sm text-muted-foreground">Escolha antes a empresa que paga.</p>
        )}

        <div className="max-h-72 space-y-1 overflow-y-auto" aria-live="polite">
          {busca.isFetching && (
            <p className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Procurando…
            </p>
          )}
          {busca.isError && (
            <div className="flex items-center justify-between gap-2 p-2 text-sm text-destructive">
              Não foi possível procurar agora.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void busca.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          )}
          {locais.map((f) => (
            <Opcao
              key={f.id}
              nome={f.razao_social}
              detalhe={[f.cnpj, 'já usado no Finance'].filter(Boolean).join(' · ')}
              disabled={usarDoSingu.isPending}
              onClick={() => escolher({ id: f.id, nome: f.razao_social })}
            />
          ))}
          {doSingu.map((f) => (
            <Opcao
              key={f.singu_empresa_id}
              nome={f.nome}
              detalhe={[f.documento, f.cidade, f.estado, 'Singu'].filter(Boolean).join(' · ')}
              disabled={usarDoSingu.isPending}
              onClick={() => escolherDoSingu(f.singu_empresa_id, f.nome)}
            />
          ))}
          {busca.data && !busca.isFetching && locais.length + doSingu.length === 0 && (
            <p className="p-2 text-sm text-muted-foreground">Nenhum fornecedor com esse nome.</p>
          )}
          {busca.data && !busca.data.singu.recebido && (
            <p className="p-2 text-xs text-muted-foreground">
              A lista de fornecedores do Singu ainda não chegou ao Finance: por enquanto aparecem só
              os que já foram usados aqui.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm">
          <span className="text-muted-foreground">
            {procurou ? 'Não encontrou?' : 'Fornecedor novo?'}
          </span>
          <Button type="button" variant="outline" size="sm" asChild>
            <a
              href={buildSinguNovoFornecedorUrl({ nome: termo, documento: documentoSugerido })}
              target="_blank"
              rel="noopener noreferrer"
              className="gap-2"
            >
              Pedir cadastro no Singu <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
