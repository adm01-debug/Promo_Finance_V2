/**
 * E-162: contrato do webhook do WhatsApp (v1; v2 exige `messageId`).
 *
 * O schema continua em `_shared/validation.ts` porque a matriz de contrato
 * (`_shared/contract_matrix_test.ts`) e o fuzz (`fuzz_test.ts`) já o
 * percorrem de lá; este arquivo é o ponto de entrada por função usado pelo
 * registry (E-163).
 */
export {
  WhatsappWebhookSchema as RequestSchema,
  WhatsappWebhookV2Schema as RequestSchemaV2,
} from '../_shared/validation.ts';
