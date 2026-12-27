/**
 * Schemas Zod da análise de crédito da 1ª venda (Champions -> Finance -> Champions).
 * Separados de `_shared/validation.ts` para não tocar o arquivo compartilhado;
 * as funções continuam validando com `validatePayload` de lá.
 */
import { z } from '../zod.ts';
import { DEPRECACAO_V1_CALLBACKS, defineContract } from '../versioned-contract.ts';

const uuid = z.string().uuid();
const modoFiscal = z.enum(['remessa_e_venda_apos_entrega', 'venda_na_saida']);

const CreditoClienteSchema = z
  .object({
    id: z.string().optional().nullable(),
    nome: z.string().max(200).optional().nullable(),
    empresa: z.string().max(200).optional().nullable(),
    email: z.string().max(200).optional().nullable(),
    telefone: z.string().max(40).optional().nullable(),
    cnpj: z.string().max(20).optional().nullable(),
  })
  .passthrough();

export const CreditoSolicitacaoSchema = z
  .object({
    event: z.literal('credito.solicitado'),
    correlation_key: z.string().min(1).max(128),
    payload: z
      .object({
        pedido_id: z.string().min(1).max(64),
        pedido_numero: z.string().max(64).optional().nullable(),
        valor_total: z.union([z.number(), z.string()]).optional().nullable(),
        cliente: CreditoClienteSchema,
        vendedor_email: z.string().max(200).optional().nullable(),
        origem: z.string().max(40).optional().nullable(),
        solicitado_em: z.string().optional().nullable(),
        // Ausente = o Finance trata como cliente novo e cobra o sinal.
        cliente_novo: z.boolean().optional().nullable(),
        // O que o vendedor sugeriu; quem define é o Financeiro.
        modo_fiscal_sugerido: modoFiscal.optional().nullable(),
        margem: z
          .object({
            multiplo_custo: z.number().nonnegative().max(99999).optional().nullable(),
            abaixo_de_2x: z.boolean(),
          })
          .optional()
          .nullable(),
        aprovacao_comercial: z
          .object({
            motivo: z.string().min(1).max(2000),
            aprovado_por: z.string().max(200).optional().nullable(),
            aprovado_em: z.string().max(40).optional().nullable(),
          })
          .optional()
          .nullable(),
      })
      .passthrough(),
  })
  .strict();

/** v2: `valor_total` só em número — texto não numérico virava pedido sem valor. */
export const CreditoSolicitacaoV2Schema = CreditoSolicitacaoSchema.extend({
  payload: CreditoSolicitacaoSchema.shape.payload.extend({
    valor_total: z.number().optional().nullable(),
  }),
}).strict();

/** Mesma conversão que a função fazia na v1: texto não numérico vira `null`. */
export function upgradeSolicitacaoV1(s: z.infer<typeof CreditoSolicitacaoSchema>): unknown {
  const { valor_total: valor } = s.payload;
  if (typeof valor !== 'string') return s;
  const numero = Number(valor);
  return {
    ...s,
    payload: { ...s.payload, valor_total: Number.isFinite(numero) ? numero : null },
  };
}

export const contratoSolicitacao = defineContract({
  functionName: 'credito-solicitacao',
  versions: { v1: CreditoSolicitacaoSchema, v2: CreditoSolicitacaoV2Schema },
  current: 'v2',
  upgrade: { v1: upgradeSolicitacaoV1 },
  deprecatedSince: { v1: DEPRECACAO_V1_CALLBACKS },
});

export const CreditoAnaliseSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('listar'),
      status: z.enum(['pendente', 'em_analise', 'aprovado', 'reprovado', 'todos']).optional(),
      limite: z.number().int().min(1).max(200).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('decidir'),
      analise_id: uuid,
      decisao: z.enum(['aprovado', 'reprovado']),
      limite_aprovado: z.number().nonnegative().optional().nullable(),
      parcelas_max: z.number().int().positive().max(60).optional().nullable(),
      parecer: z.string().max(2000).optional().nullable(),
      // Obrigatórios conforme a decisão: ver `pendenciaDaDecisao`.
      sinal_percentual: z.number().positive().max(100).multipleOf(0.01).optional().nullable(),
      modo_fiscal: modoFiscal.optional().nullable(),
      modo_fiscal_alinhado: z.boolean().optional(),
      motivo_recusa: z.enum(['credito', 'margem', 'outro']).optional().nullable(),
      // Só quando o pedido vem sem vendedor: ver `conflitoComVendedor`.
      declaro_nao_ser_vendedor: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('alterar_modo_fiscal'),
      analise_id: uuid,
      modo_fiscal: modoFiscal,
      motivo: z.string().trim().min(1).max(2000),
      declaro_nao_ser_vendedor: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('atualizar_dados'),
      analise_id: uuid,
      cnpj: z.string().max(20).optional().nullable(),
      escavador: z.string().max(4000).optional().nullable(),
      consulta_financeira: z.string().max(4000).optional().nullable(),
      // Ação explícita do analista: o vínculo com o cadastro não pode ser
      // inferido (o mesmo vínculo pode ter vindo do e-mail e recebido o CNPJ
      // depois), então quem decide soltar é ele.
      desvincular_cliente: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('reenviar_callback'),
      analise_id: uuid,
    })
    .strict(),
]);
