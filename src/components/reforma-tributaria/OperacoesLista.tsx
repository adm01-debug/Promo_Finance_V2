// COMPONENTE: LISTA DE OPERAÇÕES TRIBUTÁVEIS
// Visualização de operações com CBS/IBS/IS

import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FileText, Search, Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useOperacoesTributaveis, type OperacaoTributavel } from '@/hooks/useOperacoesTributaveis';
import { formatCurrency } from '@/lib/formatters';
import { exportToCSV, type ExportColumn } from '@/lib/export-utils';
import { toast } from 'sonner';

const COLUNAS_EXPORT: ExportColumn<OperacaoTributavel>[] = [
  { key: 'tipo_operacao', header: 'Tipo' },
  { key: 'documento_numero', header: 'Documento' },
  { key: 'nome_contraparte', header: 'Contraparte' },
  {
    key: 'data_operacao',
    header: 'Data',
    formatter: (valor) => (valor ? format(parseISO(String(valor)), 'dd/MM/yyyy') : '-'),
  },
  {
    key: 'valor_operacao',
    header: 'Valor',
    formatter: (valor) => formatCurrency(Number(valor) || 0),
  },
  {
    key: 'cbs_valor',
    header: 'CBS',
    formatter: (valor) => formatCurrency(Number(valor) || 0),
  },
  {
    key: 'ibs_valor',
    header: 'IBS',
    formatter: (valor) => formatCurrency(Number(valor) || 0),
  },
  { key: 'status', header: 'Status' },
];

interface OperacoesListaProps {
  empresaId?: string;
}

export function OperacoesLista({ empresaId: empresaIdProp }: OperacoesListaProps = {}) {
  // A empresa do relatorio/painel manda; sem filtro, mantem a primeira da lista.
  // Filtro em "Todas": vale a empresa que a pessoa está usando, nunca a primeira da lista.
  const { empresa: empresaEmUso } = useEmpresaEmUso();
  const empresaId = empresaIdProp || empresaEmUso?.id;
  const { operacoes } = useOperacoesTributaveis(empresaId);
  const [busca, setBusca] = useState('');

  const operacoesFiltradas =
    operacoes?.filter(
      (op) =>
        op.nome_contraparte?.toLowerCase().includes(busca.toLowerCase()) ||
        op.documento_numero?.includes(busca)
    ) || [];

  const handleExportar = () => {
    if (operacoesFiltradas.length === 0) {
      toast.error('Nenhuma operação para exportar.');
      return;
    }
    void exportToCSV(
      operacoesFiltradas,
      COLUNAS_EXPORT,
      `operacoes-tributaveis-${empresaId ?? 'todas'}`
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Operações Tributáveis</CardTitle>
            <CardDescription>Vendas, compras e serviços com cálculo CBS/IBS</CardDescription>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                className="pl-8 w-[200px]"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <Button
              aria-label="Exportar operações"
              variant="outline"
              size="icon"
              onClick={handleExportar}
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {operacoesFiltradas.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead>Contraparte</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">CBS</TableHead>
                <TableHead className="text-right">IBS</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {operacoesFiltradas.slice(0, 50).map((op) => (
                <TableRow key={op.id}>
                  <TableCell>
                    <Badge variant={op.tipo_operacao.includes('venda') ? 'default' : 'secondary'}>
                      {op.tipo_operacao}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{op.documento_numero || '-'}</TableCell>
                  <TableCell>{op.nome_contraparte || '-'}</TableCell>
                  <TableCell>{format(parseISO(op.data_operacao), 'dd/MM/yy')}</TableCell>
                  <TableCell className="text-right">{formatCurrency(op.valor_operacao)}</TableCell>
                  <TableCell className="text-right text-primary">
                    {formatCurrency(op.cbs_valor)}
                  </TableCell>
                  <TableCell className="text-right text-success">
                    {formatCurrency(op.ibs_valor)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={op.status === 'processado' ? 'outline' : 'destructive'}>
                      {op.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nenhuma operação registrada</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default OperacoesLista;
