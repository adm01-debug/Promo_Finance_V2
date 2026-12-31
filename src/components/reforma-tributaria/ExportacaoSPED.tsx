// COMPONENTE: EXPORTAÇÃO SPED/EFD
// Geração de arquivos oficiais

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { FileText, Download, CheckCircle2, FileSpreadsheet, Settings } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import {
  gerarEFD_Contribuicoes,
  downloadArquivoSPED,
  validarArquivoSPED,
} from '@/lib/sped-generator';
import { useAllEmpresas } from '@/hooks/useEmpresas';
import { useOperacoesTributaveis } from '@/hooks/useOperacoesTributaveis';
import { useCreditosTributarios } from '@/hooks/useCreditosTributarios';
import { useApuracoesTributarias } from '@/hooks/useApuracoesTributarias';
import { clickable } from '@/lib/clickable';

type TipoArquivo = 'efd-ibs-cbs' | 'efd-contribuicoes' | 'dctf' | 'per-dcomp';

interface TipoArquivoOpcao {
  id: TipoArquivo;
  nome: string;
  descricao: string;
  disponivel: boolean;
  /** Tela que já resolve o assunto quando não há arquivo a gerar. */
  caminho?: string;
}

const TIPOS_ARQUIVO: TipoArquivoOpcao[] = [
  {
    id: 'efd-ibs-cbs' as TipoArquivo,
    nome: 'EFD-IBS/CBS',
    descricao:
      'Leiaute não publicado pela RFB. A apuração assistida (art. 46; Decreto 12.955/2026; Res. CGIBS 6/2026) substitui a EFD até 2027.',
    disponivel: false,
  },
  {
    id: 'efd-contribuicoes' as TipoArquivo,
    nome: 'EFD-Contribuições',
    descricao: 'PIS/COFINS (tributos residuais)',
    disponivel: true,
  },
  {
    id: 'dctf' as TipoArquivo,
    nome: 'DCTF',
    descricao: 'Declaração de Débitos e Créditos',
    disponivel: false,
  },
  {
    id: 'per-dcomp' as TipoArquivo,
    nome: 'PER/DCOMP',
    descricao: 'Pedido de Restituição/Compensação',
    disponivel: false,
    // O pedido em si já é cadastrado, transmitido e cancelado em Reforma
    // Tributária › PER/DCOMP. O que não existe é o arquivo para importar no
    // PER/DCOMP da RFB — por isso o card leva à tela em vez de ficar "Em breve".
    caminho: '/tributario/per-dcomp',
  },
];

interface Props {
  empresaId?: string;
}

export function ExportacaoSPED({ empresaId: initialEmpresaId }: Props) {
  const [empresaId, setEmpresaId] = useState<string>(initialEmpresaId || '');
  const navigate = useNavigate();
  const [competencia, setCompetencia] = useState(format(new Date(), 'yyyy-MM'));
  const [tipoArquivo, setTipoArquivo] = useState<TipoArquivo>('efd-contribuicoes');
  const [gerando, setGerando] = useState(false);
  const [progresso, setProgresso] = useState(0);

  const { data: empresas = [] } = useAllEmpresas();
  const { operacoes = [] } = useOperacoesTributaveis(empresaId || undefined);
  const { creditos = [] } = useCreditosTributarios(empresaId || undefined);
  const { apuracoes = [] } = useApuracoesTributarias(empresaId || undefined);

  const empresaSelecionada = empresas.find((e) => e.id === empresaId);
  const apuracaoCompetencia = apuracoes.find((a) => a.competencia === competencia);

  const handleGerarArquivo = async () => {
    if (!empresaSelecionada) {
      toast.error('Selecione uma empresa');
      return;
    }

    if (!empresaSelecionada.cnpj) {
      toast.error('Empresa selecionada não possui CNPJ cadastrado');
      return;
    }

    if (!empresaSelecionada.estado) {
      toast.error('Empresa selecionada não possui UF cadastrada', {
        description:
          'A UF é obrigatória no registro 0000 do SPED. Cadastre o estado da empresa antes de gerar o arquivo.',
      });
      return;
    }

    setGerando(true);
    setProgresso(10);

    try {
      setProgresso(30);

      const dadosEmpresa = {
        cnpj: empresaSelecionada.cnpj,
        razaoSocial: empresaSelecionada.razao_social,
        inscricaoEstadual: empresaSelecionada.inscricao_estadual || undefined,
        uf: empresaSelecionada.estado,
      };

      // Filtrar operações da competência
      const operacoesCompetencia = operacoes.filter((op) => {
        const dataOp = op.data_operacao.substring(0, 7);
        return dataOp === competencia;
      });

      // Filtrar créditos da competência
      const creditosCompetencia = creditos.filter((c) => c.competencia_origem === competencia);

      setProgresso(60);

      const conteudo = gerarEFD_Contribuicoes(
        dadosEmpresa,
        competencia,
        operacoesCompetencia.map((op) => ({
          ...op,
          cbs_aliquota: op.cbs_aliquota || 0,
          cbs_valor: op.cbs_valor || 0,
          ibs_aliquota: op.ibs_aliquota || 0,
          ibs_valor: op.ibs_valor || 0,
          is_aliquota: op.is_aliquota || 0,
          is_valor: op.is_valor || 0,
        })),
        creditosCompetencia.map((c) => ({
          ...c,
          aliquota: c.aliquota || 0,
        }))
      );

      const nomeArquivo = `EFD_CONTRIBUICOES_${empresaSelecionada.cnpj.replace(/\D/g, '')}_${competencia.replace('-', '')}.txt`;

      setProgresso(90);

      // Validar arquivo
      const validacao = validarArquivoSPED(conteudo);

      if (!validacao.valido) {
        toast.warning('Arquivo gerado com avisos', {
          description: validacao.erros.join('; '),
        });
      }

      // Download
      downloadArquivoSPED(conteudo, nomeArquivo);
      setProgresso(100);

      toast.info('Arquivo SPED incompleto gerado para conferência', {
        description: `${nomeArquivo} — não transmita como EFD oficial`,
      });
      // O gerador de EFD-Contribuições ainda emite só os blocos de abertura e
      // fechamento (sem C170/M200): avisar evita o arquivo ser transmitido ao
      // Fisco como se estivesse completo.
      toast.warning('EFD-Contribuições sem lançamentos', {
        description:
          'O arquivo contém apenas a estrutura dos blocos (0000/0001/0990…9999). Os lançamentos (C170/M200) não são gerados — não transmita como EFD oficial.',
      });
    } catch (error: unknown) {
      toast.error('Erro ao gerar arquivo');
      logger.error('Erro ao gerar SPED:', error);
    } finally {
      setGerando(false);
      setProgresso(0);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Exportação SPED/EFD
          </CardTitle>
          <CardDescription>
            Gere arquivos no formato oficial para transmissão ao Fisco
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Empresa</Label>
              <Select value={empresaId} onValueChange={setEmpresaId}>
                <SelectTrigger aria-label="Empresa">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Competência</Label>
              <Input
                aria-label="Competência"
                type="month"
                value={competencia}
                onChange={(e) => setCompetencia(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo de Arquivo</Label>
              <Select value={tipoArquivo} onValueChange={(v) => setTipoArquivo(v as TipoArquivo)}>
                <SelectTrigger aria-label="Tipo de Arquivo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_ARQUIVO.filter((t) => t.disponivel).map((tipo) => (
                    <SelectItem key={tipo.id} value={tipo.id}>
                      {tipo.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {empresaId && (
            <Alert>
              <FileText className="h-4 w-4" />
              <AlertTitle>Dados disponíveis para exportação</AlertTitle>
              <AlertDescription>
                <div className="grid grid-cols-3 gap-4 mt-2">
                  <div>
                    <span className="text-muted-foreground">Operações:</span>
                    <span className="ml-2 font-medium">
                      {operacoes.filter((o) => o.data_operacao.startsWith(competencia)).length}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Créditos:</span>
                    <span className="ml-2 font-medium">
                      {creditos.filter((c) => c.competencia_origem === competencia).length}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Apuração:</span>
                    <span className="ml-2 font-medium">
                      {apuracaoCompetencia ? 'Disponível' : 'Não encontrada'}
                    </span>
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {gerando && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Gerando arquivo...</span>
                <span>{progresso}%</span>
              </div>
              <Progress value={progresso} />
            </div>
          )}

          <Button onClick={handleGerarArquivo} disabled={!empresaId || gerando} className="w-full">
            <Download className="h-4 w-4 mr-2" />
            Gerar e Baixar Arquivo SPED
          </Button>
        </CardContent>
      </Card>

      {/* Tipos de arquivo disponíveis */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {TIPOS_ARQUIVO.map((tipo) => (
          <Card
            key={tipo.id}
            className={`cursor-pointer transition-all ${
              tipoArquivo === tipo.id ? 'ring-2 ring-primary' : ''
            } ${!tipo.disponivel && !tipo.caminho ? 'opacity-50' : ''}`}
            {...clickable(
              tipo.disponivel
                ? () => setTipoArquivo(tipo.id)
                : tipo.caminho
                  ? () => navigate(tipo.caminho!)
                  : undefined
            )}
          >
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{tipo.nome}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{tipo.descricao}</p>
                </div>
                {tipo.disponivel ? (
                  <CheckCircle2 className="h-5 w-5 text-success" />
                ) : tipo.caminho ? (
                  <Badge variant="outline">Abrir tela</Badge>
                ) : (
                  <Badge variant="secondary">Em breve</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Informações adicionais */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Informações do Layout
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium">EFD-IBS/CBS</h4>
              <p className="text-sm text-muted-foreground mt-2">
                Leiaute oficial não publicado pela RFB. A apuração assistida (art. 46; Decreto
                12.955/2026; Res. CGIBS 6/2026) substitui a EFD até 2027.
              </p>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium">EFD-Contribuições</h4>
              <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                <li>• Layout versão 006</li>
                <li>• PIS/COFINS residual (até 2033)</li>
                <li>• Regime não-cumulativo</li>
                <li>• Bloco A: Serviços</li>
                <li>• Bloco M: Apuração</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default ExportacaoSPED;
