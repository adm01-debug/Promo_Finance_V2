import { ReactNode } from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';
import { useUserEmpresas, useTemVinculoAtivo } from '@/hooks/useUserEmpresas';
import { EmpresaSelectionGate } from './EmpresaSelectionGate';
import { EmpresaScopeProvider } from '@/contexts/EmpresaScopeContext';
import { Button } from '@/components/ui/button';

interface EmpresaGuardProps {
  children: ReactNode;
}

/**
 * EmpresaGuard — refatorado para arquitetura multi-empresa consolidada.
 *
 * Não bloqueia mais quando há N vínculos. O acesso só é interrompido
 * quando o usuário NÃO tem nenhum vínculo ativo (caso em que mostramos
 * a tela de "sem vínculos" via EmpresaSelectionGate).
 *
 * Toda escolha de escopo (consolidado vs focado, multi-select de CNPJs)
 * passa a ser feita pelo `EmpresaScopeProvider` injetado aqui, com
 * persistência própria em localStorage e retrocompatibilidade da chave
 * legada `pf:current-empresa-id`.
 */
export function EmpresaGuard({ children }: EmpresaGuardProps) {
  const { data: vinculos = [], isLoading, isError, refetch } = useUserEmpresas();

  // Lista chegou vazia porque a policy de `empresas` esconde a empresa do
  // vínculo (RLS por papel): o vínculo existe, só a empresa não vem no join.
  // "Sem vínculo" precisa comparar com a tabela de vínculos, não com a lista
  // enriquecida, senão o usuário ativo vê a tela de "nenhuma empresa vinculada".
  const { data: temVinculoAtivo = false } = useTemVinculoAtivo();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Carregando empresas…</p>
        </div>
      </div>
    );
  }

  // Falha ao buscar (rede/API) não é a mesma coisa que "sem vínculos" -
  // mostrar a tela de seleção aqui faria o usuário achar que não tem
  // empresa nenhuma, quando o problema é só a requisição ter falhado.
  // Só bloqueia sem vínculos em cache: um refetch que falha (ex.: ao
  // reconectar) mantém os dados anteriores e não pode derrubar a página
  // aberta nem descartar formulário em andamento.
  if (isError && vinculos.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-center max-w-sm">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar suas empresas. Verifique sua conexão.
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  // 0 vínculos → bloquear (única razão válida)
  if (vinculos.length === 0 && !temVinculoAtivo) {
    return (
      <EmpresaSelectionGate
        onSelected={() => {
          /* re-render automático via query */
        }}
      />
    );
  }

  // 1+ vínculos → segue para o app, com escopo gerenciado pelo provider
  return <EmpresaScopeProvider>{children}</EmpresaScopeProvider>;
}
