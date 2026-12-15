import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CATEGORIAS, CATEGORIA_LABEL, RISCOS, RISCO_LABEL } from './catalogo-schema';
import type { FiltrosCatalogo } from './catalogo-filtros';

interface CatalogoFiltrosProps {
  filtros: FiltrosCatalogo;
  onChange: (filtros: FiltrosCatalogo) => void;
}

export function CatalogoFiltros({ filtros, onChange }: CatalogoFiltrosProps) {
  const set = (k: keyof FiltrosCatalogo) => (v: string) => onChange({ ...filtros, [k]: v });
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          aria-label="Buscar estratégia"
          className="pl-9"
          placeholder="Buscar por código, nome ou base legal"
          value={filtros.busca}
          onChange={(e) => set('busca')(e.target.value)}
        />
      </div>
      <Select value={filtros.categoria} onValueChange={set('categoria')}>
        <SelectTrigger aria-label="Filtrar por categoria">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas as categorias</SelectItem>
          {CATEGORIAS.map((c) => (
            <SelectItem key={c} value={c}>
              {CATEGORIA_LABEL[c]}
            </SelectItem>
          ))}
          <SelectItem value="sem">Sem categoria</SelectItem>
        </SelectContent>
      </Select>
      <Select value={filtros.risco} onValueChange={set('risco')}>
        <SelectTrigger aria-label="Filtrar por risco">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos os riscos</SelectItem>
          {RISCOS.map((r) => (
            <SelectItem key={r} value={r}>
              Risco {RISCO_LABEL[r]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={filtros.status} onValueChange={set('status')}>
        <SelectTrigger aria-label="Filtrar por status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Ativas e inativas</SelectItem>
          <SelectItem value="ativas">Somente ativas</SelectItem>
          <SelectItem value="inativas">Somente inativas</SelectItem>
        </SelectContent>
      </Select>
      <Select value={filtros.cobertura} onValueChange={set('cobertura')}>
        <SelectTrigger aria-label="Filtrar por cobertura do motor">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Motor e análise manual</SelectItem>
          <SelectItem value="motor">Avaliadas pelo motor</SelectItem>
          <SelectItem value="manual">Exigem análise manual</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
