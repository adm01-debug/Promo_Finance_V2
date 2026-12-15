import type { ReactNode } from 'react';

import { ErrorState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

/** O mínimo de um resultado do TanStack Query que o boundary lê
 *  (isError ausente = deduzido de `error`, para hooks que só expõem `error`). */
export interface QueryLike {
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  refetch?: () => unknown;
}

interface QueryBoundaryProps {
  /** Uma ou mais consultas que alimentam o bloco. */
  queries: QueryLike | QueryLike[];
  children: ReactNode;
  /** O que mostrar enquanto carrega (padrão: 3 linhas de skeleton). */
  loadingFallback?: ReactNode;
  /** Os filhos já têm loading próprio: só o erro troca o conteúdo. */
  renderWhileLoading?: boolean;
  errorTitle?: string;
  className?: string;
}

function mensagem(error: unknown): string | undefined {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const m = (error as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return undefined;
}

interface QueryErrorStateProps {
  queries: QueryLike | QueryLike[];
  title?: string;
  className?: string;
}

const falhou = (q: QueryLike) => q.isError ?? Boolean(q.error);

/**
 * E-118 - estado de erro das consultas (ou null se nenhuma falhou). Para telas
 * que já tratam o carregamento por conta própria: `if (erro) return <QueryErrorState/>`.
 * "Tentar novamente" refaz só as consultas que falharam.
 */
export function QueryErrorState({
  queries,
  title = 'Não foi possível carregar os dados',
  className,
}: QueryErrorStateProps) {
  const comErro = (Array.isArray(queries) ? queries : [queries]).filter(falhou);
  if (comErro.length === 0) return null;
  const detalhe = mensagem(comErro[0].error);
  const aviso = 'Os valores não foram exibidos para não parecerem zerados.';
  return (
    <ErrorState
      title={title}
      description={detalhe ? `${detalhe}. ${aviso}` : aviso}
      onRetry={() => comErro.forEach((q) => void q.refetch?.())}
      className={className}
    />
  );
}

/**
 * E-118 - erro de consulta nunca vira "lista vazia". Erro tem prioridade sobre
 * carregamento (ErrorState com "Tentar novamente"); carregando mostra skeleton;
 * senão renderiza os filhos.
 */
export function QueryBoundary({
  queries,
  children,
  loadingFallback,
  renderWhileLoading = false,
  errorTitle,
  className,
}: QueryBoundaryProps) {
  const lista = Array.isArray(queries) ? queries : [queries];

  if (lista.some(falhou)) {
    return <QueryErrorState queries={lista} title={errorTitle} className={className} />;
  }

  if (!renderWhileLoading && lista.some((q) => q.isLoading)) {
    return (
      <>
        {loadingFallback ?? (
          <div className={className} aria-busy="true" aria-live="polite">
            <Skeleton className="h-10 w-full mb-2" />
            <Skeleton className="h-10 w-full mb-2" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
      </>
    );
  }

  return <>{children}</>;
}
