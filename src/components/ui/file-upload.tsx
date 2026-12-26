import { useState, useRef, useCallback, useEffect, DragEvent, ChangeEvent } from 'react';
import {
  Upload,
  X,
  File,
  FileText,
  Image,
  Archive,
  AlertCircle,
  CheckCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/lib/file';
import { validarMagicBytes } from '@/lib/magic-bytes';
import { Button } from '@/components/ui/button';
import { clickable } from '@/lib/clickable';

interface FileUploadProps {
  value?: File[];
  onChange?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSize?: number;
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  showPreview?: boolean;
  onUpload?: (files: File[]) => Promise<void>;
}

interface FileWithProgress {
  file: File;
  id: string;
  progress: number;
  status: 'pending' | 'uploading' | 'success' | 'error';
  error?: string;
}

function getFileIcon(type: string) {
  if (type.startsWith('image/')) return <Image className="w-8 h-8" />;
  if (type.startsWith('application/pdf')) return <FileText className="w-8 h-8" />;
  if (type.includes('zip') || type.includes('archive')) return <Archive className="w-8 h-8" />;
  return <File className="w-8 h-8" />;
}

export function FileUpload({
  value = [],
  onChange,
  accept,
  multiple = false,
  maxSize = 10 * 1024 * 1024,
  maxFiles = 10,
  disabled = false,
  className,
  placeholder = 'Arraste arquivos aqui ou clique para selecionar',
  showPreview = true,
  onUpload,
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<FileWithProgress[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  /**
   * Intervalos de progresso em voo. Sair da tela no meio de um upload deixava
   * o `setInterval` chamando `setFiles` para sempre — em teste isso estoura
   * depois do teardown do jsdom ("window is not defined"); em produção é
   * re-render a cada 100ms pelo resto da vida da página.
   */
  const intervalosProgresso = useRef(new Set<ReturnType<typeof setInterval>>());
  useEffect(
    () => () => {
      intervalosProgresso.current.forEach(clearInterval);
      intervalosProgresso.current.clear();
    },
    []
  );

  const generateId = () => Math.random().toString(36).substring(2, 9);

  const validateFile = useCallback(
    (file: File): string | null => {
      if (maxSize && file.size > maxSize)
        return `${file.name} excede o tamanho máximo de ${formatFileSize(maxSize)}`;
      if (accept) {
        const acceptedTypes = accept.split(',').map((t) => t.trim());
        const isAccepted = acceptedTypes.some((type) => {
          if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type.toLowerCase());
          if (type.endsWith('/*')) return file.type.startsWith(type.replace('/*', '/'));
          return file.type === type;
        });
        if (!isAccepted) return `${file.name} não é um tipo de arquivo aceito`;
      }
      return null;
    },
    [maxSize, accept]
  );

  const handleFiles = useCallback(
    async (newFiles: FileList | File[]) => {
      const fileArray = Array.from(newFiles);
      const validationErrors: string[] = [];
      const validFiles: FileWithProgress[] = [];
      const currentCount = files.length + value.length;
      if (currentCount + fileArray.length > maxFiles) {
        validationErrors.push(`Máximo de ${maxFiles} arquivos permitido`);
        return;
      }

      for (const file of fileArray) {
        // Tamanho/extensão primeiro (síncrono), assinatura real depois —
        // um binário renomeado com extensão válida é barrado nos magic bytes.
        const error = validateFile(file) ?? (await validarMagicBytes(file, accept?.split(',')));
        if (error) validationErrors.push(error);
        else validFiles.push({ file, id: generateId(), progress: 0, status: 'pending' });
      }
      setErrors(validationErrors);
      if (validFiles.length === 0) return;

      const newFilesState = multiple ? [...files, ...validFiles] : validFiles;
      setFiles(newFilesState);
      onChange?.(newFilesState.map((f) => f.file));

      if (onUpload) {
        for (const fileInfo of validFiles) {
          // `progressInterval` fora do try: o `finally` tem que alcançá-lo.
          // Antes o clearInterval ficava só no caminho de sucesso e um upload
          // que falhasse deixava o intervalo rodando para sempre.
          let progressInterval: ReturnType<typeof setInterval> | undefined;
          try {
            setFiles((prev) =>
              prev.map((f) =>
                f.id === fileInfo.id ? { ...f, status: 'uploading', progress: 0 } : f
              )
            );
            progressInterval = setInterval(() => {
              setFiles((prev) =>
                prev.map((f) =>
                  f.id === fileInfo.id && f.progress < 90 ? { ...f, progress: f.progress + 10 } : f
                )
              );
            }, 100);
            intervalosProgresso.current.add(progressInterval);
            await onUpload([fileInfo.file]);
            setFiles((prev) =>
              prev.map((f) =>
                f.id === fileInfo.id ? { ...f, status: 'success', progress: 100 } : f
              )
            );
          } catch {
            setFiles((prev) =>
              prev.map((f) =>
                f.id === fileInfo.id ? { ...f, status: 'error', error: 'Falha no upload' } : f
              )
            );
          } finally {
            if (progressInterval !== undefined) {
              clearInterval(progressInterval);
              intervalosProgresso.current.delete(progressInterval);
            }
          }
        }
      }
    },
    [files, value, multiple, maxFiles, onChange, onUpload, validateFile, accept]
  );

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!disabled && e.dataTransfer?.files) handleFiles(e.dataTransfer.files);
  };
  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files);
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeFile = (id: string) => {
    const newFiles = files.filter((f) => f.id !== id);
    setFiles(newFiles);
    onChange?.(newFiles.map((f) => f.file));
  };
  const clearAll = () => {
    setFiles([]);
    setErrors([]);
    onChange?.([]);
  };

  return (
    <div className={cn('space-y-4', className)}>
      <div
        {...clickable(disabled ? undefined : () => inputRef.current?.click())}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cn(
          'relative border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-muted-foreground',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
          disabled={disabled}
          // Fora da ordem do Tab e da árvore de acessibilidade: a área role=button
          // acima já é o controle (o .click() programático continua funcionando).
          hidden
        />
        <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-sm text-muted-foreground mb-2">{placeholder}</p>
        <p className="text-xs text-muted-foreground">
          {accept && `Formatos: ${accept}`}
          {maxSize && ` • Máx: ${formatFileSize(maxSize)}`}
          {multiple && maxFiles && ` • Até ${maxFiles} arquivos`}
        </p>
      </div>

      {errors.length > 0 && (
        <div className="space-y-2">
          {errors.map((error, index) => (
            <div key={index} className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          ))}
        </div>
      )}

      {showPreview && files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">
              {files.length} arquivo{files.length > 1 ? 's' : ''}
            </span>
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Limpar todos
            </Button>
          </div>
          <div className="space-y-2">
            {files.map((fileInfo) => (
              <div
                key={fileInfo.id}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-lg border',
                  fileInfo.status === 'error'
                    ? 'border-destructive/30 bg-destructive/5'
                    : 'border-border bg-muted/50'
                )}
              >
                <div className="text-muted-foreground">{getFileIcon(fileInfo.file.type)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {fileInfo.file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(fileInfo.file.size)}
                    {fileInfo.error && (
                      <span className="text-destructive ml-2">{fileInfo.error}</span>
                    )}
                  </p>
                  {fileInfo.status === 'uploading' && (
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${fileInfo.progress}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="flex-shrink-0">
                  {fileInfo.status === 'uploading' && (
                    <Loader2 className="w-5 h-5 text-primary animate-spin" />
                  )}
                  {fileInfo.status === 'success' && (
                    <CheckCircle className="w-5 h-5 text-success" />
                  )}
                  {fileInfo.status === 'error' && (
                    <AlertCircle className="w-5 h-5 text-destructive" />
                  )}
                  {fileInfo.status === 'pending' && (
                    <button
                      aria-label="Remover arquivo"
                      onClick={() => removeFile(fileInfo.id)}
                      className="p-1 text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Simple file input
interface SimpleFileInputProps {
  value?: File | null;
  onChange?: (file: File | null) => void;
  accept?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

export function SimpleFileInput({
  value,
  onChange,
  accept,
  disabled,
  className,
  placeholder = 'Selecionar arquivo',
}: SimpleFileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.files?.[0] || null)}
        className="sr-only"
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      >
        <Upload className="w-4 h-4 mr-2" />
        {placeholder}
      </Button>
      {value && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="truncate max-w-[200px]">{value.name}</span>
          <button
            aria-label="Remover arquivo"
            type="button"
            onClick={() => {
              onChange?.(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default FileUpload;
