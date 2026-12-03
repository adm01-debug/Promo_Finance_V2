import { ExtratoOFX } from '@/lib/ofx-parser';

/** O que o importador confirmou no banco (N-131). */
export interface ImportacaoPersistida {
  saved: number;
  duplicates: number;
}

export interface ImportarExtratoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Devolve o que foi gravado. Sem retorno (importador que não persiste) o
   * checkpoint de retomada não registra nada.
   */
  onImportSuccess: (extrato: ExtratoOFX) => void | Promise<ImportacaoPersistida | void>;
  contaBancariaId?: string;
}

export type Step = 'upload' | 'processing' | 'preview' | 'error' | 'open-finance-loading';
