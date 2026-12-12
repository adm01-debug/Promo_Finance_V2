import { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { parseExtratoBancario, ResultadoImportacao } from '@/lib/ofx-parser';
import { ExtratoPreviewStep } from './ExtratoPreviewStep';
import { toast } from 'sonner';
import { validarMagicBytes } from '@/lib/magic-bytes';
import type { ImportarExtratoDialogProps, Step } from './ImportarExtratoDialog.types';
import { ImportarExtratoDialogArquivoLocal } from './ImportarExtratoDialogArquivoLocal';
import { format } from 'date-fns';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useUnsavedChangesGuard } from '@/components/navigation/unsaved-guard-context';
import {
  clearImportCheckpoint,
  createImportCheckpoint,
  peekImportCheckpoint,
  quickHash,
} from '@/lib/import-checkpoint';
import { toISOLocal } from '@/lib/formatters';
import type { TransacaoOFX } from '@/lib/ofx-parser';
import { getCurrentEmpresaId } from '@/hooks/useUserEmpresas';

/**
 * Identidade estável da transação para o checkpoint (N-131): o id do
 * parser muda a cada leitura; data + valor + descrição é o mesmo critério
 * do hash de deduplicação do extrato no banco.
 */
const refTransacao = (t: TransacaoOFX) =>
  `${t.numeroReferencia ?? ''}|${toISOLocal(t.data)}|${t.valor}|${t.descricao.slice(0, 30)}`;

export function ImportarExtratoDialog({
  open,
  onOpenChange,
  onImportSuccess,
  contaBancariaId,
}: ImportarExtratoDialogProps) {
  const [step, setStep] = useState<Step>('upload');
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [selectedTransacoes, setSelectedTransacoes] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState('arquivo');
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  // Checkpoint do arquivo e envio anterior detectado (N-131).
  const [checkpointKey, setCheckpointKey] = useState<string | null>(null);
  const [retomada, setRetomada] = useState<{ ja: number; updatedAt: number } | null>(null);
  // Último arquivo lido: "Tentar novamente" reprocessa sem pedir de novo (N-134).
  const lastFileRef = useRef<File | null>(null);
  // Layout de colunas da conta, carregado junto com o arquivo (item 47).
  const [mapeamentoExtrato, setMapeamentoExtrato] = useState<Record<string, string>>({});

  // Transações já lidas e selecionadas: Voltar, link e fechar a aba pedem
  // confirmação (N-124).
  useUnsavedChangesGuard(open && step === 'preview');

  // Grava o layout em `contas_bancarias.configuracoes_conciliacao.mapeamento_extrato`.
  // É de lá que o parser lê o mapeamento no próximo extrato da mesma conta.
  const salvarMapeamento = async (mapa: Record<string, string>) => {
    if (!contaBancariaId) return;
    const limpo = Object.fromEntries(
      Object.entries(mapa).filter(([, v]) => typeof v === 'string' && v.trim() !== '')
    );
    const { data: atual, error: erroLeitura } = await supabase
      .from('contas_bancarias')
      .select('configuracoes_conciliacao')
      .eq('id', contaBancariaId)
      .maybeSingle();
    if (erroLeitura) {
      toast.error('Não foi possível ler a configuração da conta', {
        description: erroLeitura.message,
      });
      return;
    }
    // Preserva o resto da configuração de conciliação (tolerâncias, alertas):
    // sobrescrever o objeto inteiro apagaria o que a tela de configuração salvou.
    const configAtual = (atual?.configuracoes_conciliacao ?? {}) as Record<string, unknown>;
    const { error } = await supabase
      .from('contas_bancarias')
      .update({
        configuracoes_conciliacao: {
          ...configAtual,
          mapeamento_extrato: limpo,
        } as unknown as import('@/integrations/supabase/types').Json,
      })
      .eq('id', contaBancariaId);
    if (error) {
      toast.error('Erro ao salvar o layout', { description: error.message });
      return;
    }
    setMapeamentoExtrato(limpo);
    toast.success('Layout salvo: o próximo extrato desta conta já usa essas colunas');
  };

  const resetState = () => {
    setStep('upload');
    setProgress(0);
    setResultado(null);
    setSelectedTransacoes(new Set());
    setMapeamentoExtrato({});
    setCheckpointKey(null);
    setRetomada(null);
    lastFileRef.current = null;
  };
  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };
  // Overlay, Escape ou X no preview: confirma antes de descartar a seleção (N-129).
  const handleOpenChange = (aberto: boolean) => {
    if (aberto) return;
    if (step === 'preview') {
      setConfirmarDescarte(true);
      return;
    }
    handleClose();
  };

  /** Marca as transações já enviadas deste arquivo e as tira da seleção. */
  const aplicarCheckpoint = async (file: File, transacoes: TransacaoOFX[]) => {
    // Sem conta não há onde o extrato ser gravado: nada a retomar.
    if (!contaBancariaId) {
      setCheckpointKey(null);
      setRetomada(null);
      setSelectedTransacoes(new Set(transacoes.map((t) => t.id)));
      return;
    }
    const head = await file
      .slice(0, 64 * 1024)
      .text()
      .catch(() => '');
    const empresa = getCurrentEmpresaId() ?? 'sem-empresa';
    const key = `${empresa}:${contaBancariaId}:${file.name}:${file.size}:${quickHash(head)}`;
    setCheckpointKey(key);
    const prev = peekImportCheckpoint(key);
    const enviadas = new Set(prev?.refs ?? []);
    const ja = transacoes.filter((t) => enviadas.has(refTransacao(t)));
    setRetomada(prev && ja.length > 0 ? { ja: ja.length, updatedAt: prev.updatedAt } : null);
    setSelectedTransacoes(
      new Set(transacoes.filter((t) => !enviadas.has(refTransacao(t))).map((t) => t.id))
    );
  };

  const handleOpenFinanceConnect = async () => {
    // Este caminho (Conciliação -> Importar Extrato -> Open Finance) fingia uma
    // conexão de 3s e inventava três transações ('SYNC: RECEBIMENTO PIX CLIENTE
    // A', 'SYNC: PAGAMENTO FORNECEDOR B', 'SYNC: TARIFA BANCARIA') mais um saldo
    // final de R$ 15.420,50, já pré-selecionadas, anunciando "Transações
    // sincronizadas com sucesso". Confirmar levava tudo isso para
    // transacoes_bancarias via handleImportSuccess — extrato fabricado dentro da
    // conciliação, pela tela, sem nem chamar a edge function (achado do Devin na
    // PR #425). Não há provedor de Open Finance homologado: o botão fica
    // desabilitado e isto aqui é a defesa de quem chamar de outro jeito.
    toast.error('Open Finance não homologado', {
      description:
        'Nenhuma instituição está conectada de verdade. Importe o extrato pelo arquivo OFX, OFC ou CSV do banco.',
    });
  };

  const processFile = useCallback(
    async (file: File) => {
      lastFileRef.current = file;
      setStep('processing');
      setProgress(0);
      try {
        const erroConteudo = await validarMagicBytes(file, [
          '.ofx',
          '.ofc',
          '.csv',
          '.txt',
          '.xlsx',
          '.xls',
        ]);
        if (erroConteudo) throw new Error(erroConteudo);
        const ext = file.name.toLowerCase().split('.').pop();
        if (ext === 'xlsx' || ext === 'xls') {
          const buffer = await file.arrayBuffer();
          const { parseExcel } = await import('@/lib/ofx-parser');
          const result = await parseExcel(buffer, file.name);
          setProgress(100);
          setResultado(result);
          if (result.sucesso && result.extrato) {
            await aplicarCheckpoint(file, result.extrato.transacoes);
            setStep('preview');
          } else {
            setStep('error');
          }
          return;
        }
        const progressInterval = setInterval(() => {
          setProgress((prev) => Math.min(prev + 15, 70));
        }, 100);
        const content = await file.text();
        clearInterval(progressInterval);
        setProgress(80);

        let mapeamento: Record<string, string> | undefined = undefined;
        if (contaBancariaId) {
          const { data: conta, error: erroConta } = await supabase
            .from('contas_bancarias')
            .select('configuracoes_conciliacao')
            .eq('id', contaBancariaId)
            .maybeSingle();
          if (erroConta) throw erroConta;
          const cfg = conta?.configuracoes_conciliacao as {
            mapeamento_extrato?: Record<string, string>;
          } | null;
          if (cfg?.mapeamento_extrato) {
            mapeamento = cfg.mapeamento_extrato;
            setMapeamentoExtrato(cfg.mapeamento_extrato);
          }
        }

        const result = parseExtratoBancario(content, file.name, mapeamento);
        setProgress(100);
        await new Promise((resolve) => setTimeout(resolve, 300));
        setResultado(result);
        if (result.sucesso && result.extrato) {
          await aplicarCheckpoint(file, result.extrato.transacoes);
          setStep('preview');
        } else {
          setStep('error');
        }
      } catch (error: unknown) {
        setResultado({
          sucesso: false,
          erro: `Erro ao ler arquivo: ${error instanceof Error ? error.message : 'Erro desconhecido'}`,
          avisos: [],
        });
        setStep('error');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- aplicarCheckpoint só lê contaBancariaId
    [contaBancariaId]
  );

  const handleFileSelect = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      processFile(files[0]);
    },
    [processFile]
  );

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const toggleTransacao = (id: string) => {
    setSelectedTransacoes((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const toggleAll = () => {
    if (!resultado?.extrato) return;
    setSelectedTransacoes((prev) =>
      prev.size === resultado.extrato!.transacoes.length
        ? new Set()
        : new Set(resultado.extrato!.transacoes.map((t) => t.id))
    );
  };

  const handleConfirmImport = () => {
    if (!resultado?.extrato) return;
    const enviadas = resultado.extrato.transacoes.filter((t) => selectedTransacoes.has(t.id));
    const key = checkpointKey;
    const total = resultado.extrato.transacoes.length;
    // O checkpoint só registra o que o importador confirmou no banco: a
    // gravação é tudo-ou-nada, então gravadas + duplicadas cobrindo o lote
    // significa que todas estão lá. Falha, lote sem conta ou importador que
    // não persiste devolvem menos (ou nada) e o arquivo segue inteiro.
    Promise.resolve(
      onImportSuccess({
        ...resultado.extrato,
        transacoes: enviadas,
      })
    )
      .then((persistido) => {
        if (!key || !persistido || persistido.saved === 0) return;
        if (persistido.saved + persistido.duplicates < enviadas.length) return;
        const checkpoint = createImportCheckpoint(key, total);
        enviadas.forEach((t) => checkpoint.confirm(refTransacao(t)));
      })
      .catch(() => {
        /* importador já avisou a falha; nada entra no checkpoint */
      });
    handleClose();
  };

  /** Reprocessa o último arquivo sem voltar ao upload (N-134). */
  const tentarNovamente = () => {
    if (lastFileRef.current) void processFile(lastFileRef.current);
    else resetState();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          'transition-all duration-300',
          step === 'preview' ? 'sm:max-w-3xl' : 'sm:max-w-md'
        )}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Importar Extrato Bancário
          </DialogTitle>
          <DialogDescription>
            {step === 'upload' && 'Faça upload do arquivo OFX, OFC ou CSV do seu banco'}
            {step === 'processing' && 'Processando arquivo...'}
            {step === 'preview' && 'Revise as transações antes de importar'}
            {step === 'error' && 'Ocorreu um erro ao processar o arquivo'}
          </DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {step === 'upload' && (
            <ImportarExtratoDialogArquivoLocal
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              dragActive={dragActive}
              handleDrag={handleDrag}
              handleDrop={handleDrop}
              handleFileSelect={handleFileSelect}
              handleOpenFinanceConnect={handleOpenFinanceConnect}
            />
          )}

          {(step === 'processing' || step === 'open-finance-loading') && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="py-8"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                </div>
                <div className="text-center">
                  <p className="font-medium">
                    {step === 'processing' ? 'Processando extrato...' : 'Conectando ao banco...'}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">{progress}% concluído</p>
                </div>
                <Progress value={progress} className="h-2 w-full max-w-xs" />
                <p className="text-xs text-muted-foreground text-center">
                  {step === 'processing'
                    ? 'Analisando transações e validando formato...'
                    : 'Autenticando via Open Finance seguro...'}
                </p>
              </div>
            </motion.div>
          )}

          {step === 'preview' && resultado?.extrato && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {retomada && (
                <div
                  className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs space-y-2"
                  role="status"
                >
                  <p className="font-medium text-warning">Importação anterior detectada</p>
                  <p className="text-muted-foreground">
                    {retomada.ja} transação(ões) deste arquivo já foram enviadas em{' '}
                    {format(new Date(retomada.updatedAt), "dd/MM/yyyy 'às' HH:mm")} e ficaram
                    desmarcadas para não duplicar.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => {
                      if (checkpointKey) clearImportCheckpoint(checkpointKey);
                      setRetomada(null);
                      setSelectedTransacoes(
                        new Set(resultado.extrato?.transacoes.map((t) => t.id) ?? [])
                      );
                    }}
                  >
                    Começar do zero (descartar checkpoint)
                  </Button>
                </div>
              )}
              <ExtratoPreviewStep
                extrato={resultado.extrato}
                avisos={resultado.avisos}
                selectedTransacoes={selectedTransacoes}
                onToggleTransacao={toggleTransacao}
                onToggleAll={toggleAll}
                mapeamentoInicial={mapeamentoExtrato}
                onSalvarMapeamento={contaBancariaId ? salvarMapeamento : undefined}
              />
            </motion.div>
          )}

          {step === 'error' && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="py-8"
            >
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
                  <AlertCircle className="h-8 w-8 text-destructive" />
                </div>
                <div>
                  <p className="font-medium text-destructive">Erro ao processar arquivo</p>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                    {resultado?.erro || 'Erro desconhecido'}
                  </p>
                </div>
                {resultado?.avisos && resultado.avisos.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {resultado.avisos.map((aviso, i) => (
                      <p key={i}>• {aviso}</p>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 mt-2">
                  <Button variant="outline" onClick={resetState}>
                    Começar do zero
                  </Button>
                  <Button onClick={tentarNovamente}>Tentar novamente</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {step === 'preview' && (
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleClose}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmImport}
              disabled={selectedTransacoes.size === 0}
              className="gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              Importar {selectedTransacoes.size} transações
            </Button>
          </DialogFooter>
        )}

        <ConfirmDialog
          open={confirmarDescarte}
          onOpenChange={setConfirmarDescarte}
          variant="warning"
          title="Descartar a importação em andamento?"
          description={`${selectedTransacoes.size} transação(ões) selecionada(s) do arquivo ${resultado?.extrato?.nomeArquivo ?? ''} serão descartadas. Para importar depois será preciso enviar o arquivo de novo.`}
          confirmText="Descartar"
          cancelText="Continuar importação"
          onConfirm={() => {
            setConfirmarDescarte(false);
            handleClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
