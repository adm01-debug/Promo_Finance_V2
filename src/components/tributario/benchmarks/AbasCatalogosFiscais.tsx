import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type AbaCatalogos = 'coerencia' | 'benchmarks' | 'beneficios' | 'aliquotas';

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
        <TabsTrigger value="beneficios">Benefícios fiscais</TabsTrigger>
        <TabsTrigger value="aliquotas">Alíquotas de referência</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
