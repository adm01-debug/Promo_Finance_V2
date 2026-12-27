import { Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCnpjaLookup, type CnpjaLookupResult } from '@/hooks/useCnpjaLookup';

interface BotaoBuscarCnpjProps {
  /** Documento digitado no formulário (com ou sem máscara). */
  cnpj: string;
  onResultado: (resultado: CnpjaLookupResult) => void;
  /** Ignora o cache e consulta o provedor de novo (reconsulta manual). */
  forcarReconsulta?: boolean;
  className?: string;
}

/**
 * Botão de consulta de CNPJ usado nos cadastros (cliente, fornecedor, onboarding).
 * Desabilitado enquanto o documento não tem 14 caracteres; o hook já avisa erro e rate limit.
 */
export function BotaoBuscarCnpj({
  cnpj,
  onResultado,
  forcarReconsulta = false,
  className,
}: BotaoBuscarCnpjProps) {
  const lookup = useCnpjaLookup();
  const documento = (cnpj || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const habilitado = documento.length === 14;

  const consultar = async () => {
    const resultado = await lookup
      .mutateAsync({ cnpj: documento, force: forcarReconsulta })
      .catch(() => null);
    if (resultado) onResultado(resultado);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={!habilitado || lookup.isPending}
      title={
        habilitado
          ? 'Busca os dados cadastrais na base da Receita Federal'
          : 'Informe o CNPJ completo (14 caracteres) para buscar'
      }
      onClick={consultar}
    >
      {lookup.isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Search className="h-4 w-4" />
      )}
      <span className="ml-2">{lookup.isPending ? 'Consultando…' : 'Buscar CNPJ'}</span>
    </Button>
  );
}
