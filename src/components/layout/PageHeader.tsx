import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReactNode } from 'react';
import { EmpresaScopeBar } from '@/components/empresa/EmpresaScopeBar';
import { LazyVisualValidator } from '@/components/ui/visual-validator-lazy';
import { BackButton } from '@/components/navigation/BackButton';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: LucideIcon;
  gradientFrom?: string;
  gradientVia?: string;
  gradientTo?: string;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
  showEmpresaSwitcher?: boolean;
  showUxValidator?: boolean;
  /**
   * Voltar no canto superior esquerdo do título. Só para telas fora do
   * MainLayout: dentro do shell o Voltar já está nos breadcrumbs e no
   * MobileHeader, e ligar aqui duplicaria o botão.
   */
  showBack?: boolean;
}

export const PageHeader = ({
  title,
  subtitle,
  badge,
  icon: Icon,
  gradientFrom = 'from-primary',
  gradientVia = 'via-blue-500',
  gradientTo = 'to-purple-600',
  children,
  actions,
  className,
  showEmpresaSwitcher = false,
  showUxValidator = false,
  showBack = false,
}: PageHeaderProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className={cn(
        'flex flex-col lg:flex-row lg:flex-wrap lg:items-end justify-between gap-8 pt-4 mb-8',
        className
      )}
    >
      <div className="min-w-0 lg:min-w-64 lg:flex-1 space-y-4">
        {badge && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-caption animate-fade-in">
            <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            {badge}
          </div>
        )}
        <div className="flex items-center gap-3">
          {showBack && <BackButton placement="page" />}
          {Icon && (
            <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 text-primary shrink-0">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <h1 className="text-display">
            {title.split(' ').map((word, i, arr) =>
              i === arr.length - 1 ? (
                <span
                  key={i}
                  className={cn(
                    'text-transparent bg-clip-text bg-gradient-to-r',
                    gradientFrom,
                    gradientVia,
                    gradientTo
                  )}
                >
                  {' '}
                  {word}
                </span>
              ) : (
                <span key={i}>
                  {i > 0 && ' '}
                  {word}
                </span>
              )
            )}
          </h1>
        </div>
        {subtitle && (
          <p className="text-xl text-muted-foreground/80 max-w-2xl leading-relaxed font-medium italic">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-center gap-3 min-w-0 max-w-full bg-background/40 p-2 rounded-2xl md:rounded-[2rem] border border-line-2 backdrop-blur-2xl shadow-2xl ring-1 ring-line-2">
        {showEmpresaSwitcher && (
          <div className="hidden lg:flex items-center gap-3 pr-3 border-r border-line-2">
            <EmpresaScopeBar />
          </div>
        )}
        {showUxValidator && <LazyVisualValidator />}
        {children}
        {actions && <div className="flex flex-wrap items-center gap-3 min-w-0">{actions}</div>}
      </div>
    </motion.div>
  );
};

export const PageBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div className="absolute top-[-5%] right-[-10%] w-[60%] h-[60%] rounded-full bg-primary/5 blur-[120px] animate-pulse" />
    <div
      className="absolute bottom-[10%] left-[-5%] w-[45%] h-[45%] rounded-full bg-blue-600/5 blur-[100px] animate-pulse"
      style={{ animationDelay: '3s' }}
    />
    <div
      className="absolute middle-0 left-[20%] w-[40%] h-[40%] rounded-full bg-emerald-500/5 blur-[130px] animate-pulse"
      style={{ animationDelay: '1s' }}
    />
  </div>
);
