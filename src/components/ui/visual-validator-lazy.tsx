// E-068: o ux-validator importa html2canvas estaticamente. PageHeader (dezenas
// de páginas) e o cabeçalho do dashboard o puxavam para o grafo estático; aqui
// ele vira chunk sob demanda e só é buscado em DEV, onde o próprio
// VisualValidator já se limita a renderizar (ux-validator.tsx: `if (!isDev)`).
import { lazy, Suspense } from 'react';

const VisualValidator = lazy(() =>
  import('@/components/ui/ux-validator').then((m) => ({ default: m.VisualValidator }))
);

export function LazyVisualValidator() {
  if (!import.meta.env.DEV) return null;
  return (
    <Suspense fallback={null}>
      <VisualValidator />
    </Suspense>
  );
}
