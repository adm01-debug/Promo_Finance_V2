import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type AbaCatalogos = 'coerencia' | 'benchmarks';

interface Props {
  aba: AbaCatalogos;
  onChange: (aba: AbaCatalogos) => void;
}

/** Seletor de abas da página Catálogos Fiscais (o conteúdo é renderizado pela página). */
export function AbasCatalogosFiscais({ aba, onChange }: Props) {
  return (
    <Tabs value={aba} onValueChange={(v) => onChange(v as AbaCatalogos)}>
      <TabsList>
        <TabsTrigger value="coerencia">Coerência</TabsTrigger>
        <TabsTrigger value="benchmarks">Benchmarks setoriais</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
