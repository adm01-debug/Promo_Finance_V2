/**
 * Passo de upload do BaixaAutomaticaDialog: dropzone de arquivo de retorno
 * (OFX/CSV) e painel de progresso da análise. Extraído do dialog para
 * manter o componente principal sob controle de tamanho.
 */
import { motion } from 'framer-motion';
import { Upload, Loader2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { clickable } from '@/lib/clickable';

interface BaixaAutomaticaDialogUploadProps {
  dragActive: boolean;
  onDrag: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFile: (file: File) => void;
}

export function BaixaAutomaticaDialogUpload({
  dragActive,
  onDrag,
  onDrop,
  onFile,
}: BaixaAutomaticaDialogUploadProps) {
  return (
    <motion.div
      key="upload"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="py-4"
    >
      <div
        className={cn(
          'border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer',
          dragActive
            ? 'border-primary bg-primary/5 scale-[1.02]'
            : 'border-line-2 hover:border-primary/50 hover:bg-card/5'
        )}
        onDragEnter={onDrag}
        onDragLeave={onDrag}
        onDragOver={onDrag}
        onDrop={onDrop}
        {...clickable(() => document.getElementById('retorno-upload')?.click())}
      >
        <input
          id="retorno-upload"
          type="file"
          accept=".ofx,.csv"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
        <div
          className={cn(
            'h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4 bg-primary/10 text-primary'
          )}
        >
          <Upload className="h-8 w-8" />
        </div>
        <p className="font-bold">Arraste o arquivo de retorno aqui</p>
        <p className="text-xs text-muted-foreground mt-1">Suporta OFX (padrão bancário) e CSV</p>
      </div>
    </motion.div>
  );
}

interface BaixaAutomaticaDialogProcessingProps {
  progress: number;
}

export function BaixaAutomaticaDialogProcessing({
  progress,
}: BaixaAutomaticaDialogProcessingProps) {
  return (
    <motion.div key="processing" className="py-12 flex flex-col items-center gap-6">
      <Loader2 className="h-12 w-12 text-primary animate-spin" />
      <div className="text-center">
        <p className="font-bold">Analisando Arquivo...</p>
        <p className="text-xs text-muted-foreground mt-1">Cruzando dados com títulos em aberto</p>
      </div>
      <Progress value={progress} className="h-1.5 w-full max-w-[200px]" />
    </motion.div>
  );
}
