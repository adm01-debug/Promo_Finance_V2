import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { TablePagination } from '@/components/ui/table-pagination';
import { TableShimmerSkeleton } from '@/components/ui/loading-skeleton';
import { cn } from '@/lib/utils';

interface StandardTableCardProps {
  children: ReactNode;
  isLoading?: boolean;
  /**
   * Página anterior exibida enquanto a nova carrega (`isPlaceholderData`,
   * E-044): mostra o aviso "Atualizando…" em vez de dados velhos silenciosos.
   */
  isUpdating?: boolean;
  pagination?: {
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
  className?: string;
  pageSize?: number;
}

export function StandardTableCard({
  children,
  isLoading = false,
  isUpdating = false,
  pagination,
  className,
  pageSize = 10,
}: StandardTableCardProps) {
  return (
    <Card
      className={cn(
        'premium-card border-none bg-background/20 backdrop-blur-3xl overflow-hidden ring-1 ring-white/10',
        className
      )}
    >
      {isLoading ? (
        <TableShimmerSkeleton rows={pageSize} columns={8} showCheckbox showAvatar />
      ) : (
        <>
          {isUpdating && (
            <div
              role="status"
              aria-live="polite"
              className="px-6 py-2 text-xs text-muted-foreground border-b border-white/5"
            >
              Atualizando…
            </div>
          )}
          <div
            className={cn('overflow-x-auto', isUpdating && 'opacity-60 transition-opacity')}
            aria-busy={isUpdating || undefined}
          >
            {children}
          </div>
          {pagination && (
            <div className="p-6 border-t border-white/5 bg-black/20">
              <TablePagination
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                pageSize={pagination.pageSize}
                totalItems={pagination.totalItems}
                onPageChange={pagination.onPageChange}
                onPageSizeChange={pagination.onPageSizeChange}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
