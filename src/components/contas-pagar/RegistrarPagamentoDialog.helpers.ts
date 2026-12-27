import { z } from 'zod';
import { DollarSign, Wallet } from 'lucide-react';

export const pagamentoSchema = z.object({
  valor_pago: z.number().positive('Valor deve ser maior que zero'),
  data_pagamento: z.string().min(1, 'Data é obrigatória'),
  conta_bancaria_id: z.string().optional(),
  observacoes: z.string().max(500, 'Observações muito longas').optional(),
});

export const tiposPagamento = [
  { value: 'total', label: 'Pagamento Total', icon: DollarSign },
  { value: 'parcial', label: 'Pagamento Parcial', icon: Wallet },
];

/** Alçada de aprovação não lida (carregando ou erro): bloqueia e explica. */
export const MSG_ALCADA_NAO_LIDA =
  'Não foi possível verificar a alçada de aprovação. Aguarde ou recarregue a página e tente de novo.';

/** Valor acima da faixa configurada e sem aprovação vigente. */
export const MSG_REQUER_APROVACAO = 'Este pagamento requer aprovação antes de ser efetuado.';
/** Bloqueio ligado e conta sem fornecedor cadastrado. */
export const MSG_EXIGE_CADASTRO =
  'Este pagamento só sai para fornecedor cadastrado: escolha quem recebe ou peça o cadastro no Singu.';
export const MSG_FALTA_COMPROVANTE =
  'Pagamento manual só fecha com comprovante: anexe o PDF ou a imagem do comprovante.';
