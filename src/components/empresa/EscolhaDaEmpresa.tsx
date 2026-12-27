import { Building2 } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';

/** Mostra a empresa da tela e deixa trocar. Com uma empresa só, não aparece. */
export function EscolhaDaEmpresa() {
  const { empresa, opcoes, temEscolha, escolher } = useEmpresaEmUso();
  if (!temEscolha) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
      <Building2 className="h-4 w-4 text-primary" />
      <span className="text-sm font-medium">Empresa</span>
      <Select value={empresa?.id ?? ''} onValueChange={escolher}>
        <SelectTrigger aria-label="Empresa desta tela" className="w-full sm:w-80">
          <SelectValue placeholder="Escolha a empresa" />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {empresa && <span className="text-xs text-muted-foreground">{empresa.cnpj}</span>}
    </div>
  );
}

/** Linha dentro do diálogo que gera dinheiro: por qual empresa sai. */
export function EmpresaDaOperacao({ empresaId }: { empresaId: string | undefined }) {
  const { opcoes, temEscolha } = useEmpresaEmUso();
  const empresa = opcoes.find((o) => o.id === empresaId);
  if (!temEscolha || !empresa) return null;
  return (
    <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <Building2 className="h-4 w-4 shrink-0 text-primary" />
      <span>
        Empresa: <strong>{empresa.nome}</strong> · {empresa.cnpj}
      </span>
    </p>
  );
}
