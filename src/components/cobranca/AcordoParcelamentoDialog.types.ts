import { z } from 'zod';
import { formSchema } from './AcordoParcelamentoDialog.helpers';

export type FormValues = z.infer<typeof formSchema>;

import type { PropostaNegociacao } from './NegociacaoIA';

export interface AcordoParcelamentoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contasReceberId?: string[];
  valorTotal?: number;
  clienteNome?: string;
  empresaId: string;
  /** Proposta aceita na Negociação IA que originou este acordo. */
  propostaIA?: PropostaNegociacao | null;
}
