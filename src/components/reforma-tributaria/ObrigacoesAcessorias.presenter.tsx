// Cards e badges do calendário de obrigações acessórias.

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, CheckCircle2, Clock, FileText, XCircle } from 'lucide-react';
import type { ItemCalendario } from '@/lib/tributario/obrigacoes';
import { esferaDoOrgao } from './ObrigacoesAcessorias.esfera';

export interface ResumoObrigacoes {
  total: number;
  pendentes: number;
  emAndamento: number;
  atrasadas: number;
  transmitidas: number;
  percentualConcluido: number;
}

export function ObrigacoesStatusCards({ resumo }: { resumo: ResumoObrigacoes }) {
  return (
    <div className="grid gap-4 md:grid-cols-5">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Total</CardTitle>
          <FileText className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{resumo.total}</div>
          <Progress value={resumo.percentualConcluido} className="mt-2" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Pendentes</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{resumo.pendentes}</div>
          <p className="text-xs text-muted-foreground">Aguardando envio</p>
        </CardContent>
      </Card>

      <Card className="border-warning/20 bg-warning/5">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Urgentes</CardTitle>
          <AlertTriangle className="h-4 w-4 text-warning" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-warning">{resumo.emAndamento}</div>
          <p className="text-xs text-muted-foreground">Vencem em até 7 dias</p>
        </CardContent>
      </Card>

      <Card className="border-destructive/20 bg-destructive/5">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Atrasadas</CardTitle>
          <XCircle className="h-4 w-4 text-destructive" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-destructive">{resumo.atrasadas}</div>
          <p className="text-xs text-muted-foreground">Requer ação imediata</p>
        </CardContent>
      </Card>

      <Card className="border-success/20 bg-success/5">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Transmitidas</CardTitle>
          <CheckCircle2 className="h-4 w-4 text-success" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-success">{resumo.transmitidas}</div>
          <p className="text-xs text-muted-foreground">
            {resumo.percentualConcluido.toFixed(0)}% concluído
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function StatusObrigacaoBadge({ item }: { item: ItemCalendario }) {
  switch (item.situacao) {
    case 'entregue':
      return (
        <Badge className="bg-success">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Transmitida
        </Badge>
      );
    case 'vencida':
      return (
        <Badge variant="destructive">
          <XCircle className="h-3 w-3 mr-1" />
          Atrasada
        </Badge>
      );
    case 'vence_hoje':
      return (
        <Badge className="bg-warning text-warning-foreground">
          <Clock className="h-3 w-3 mr-1" />
          Vence hoje
        </Badge>
      );
    case 'proxima':
      return (
        <Badge className="bg-warning text-warning-foreground">
          <Clock className="h-3 w-3 mr-1" />
          {item.diasRestantes}d restantes
        </Badge>
      );
    default:
      return (
        <Badge variant="outline">
          <Clock className="h-3 w-3 mr-1" />
          Pendente
        </Badge>
      );
  }
}

export function EsferaBadge({ orgao }: { orgao: string }) {
  return (
    <Badge className={esferaDoOrgao(orgao) === 'estadual' ? 'bg-success' : 'bg-primary'}>
      {orgao}
    </Badge>
  );
}
