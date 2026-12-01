/**
 * E-162: contrato do webhook do Bling v3 (v1; v2 exige `eventId`).
 *
 * O schema continua em `_shared/validation.ts` porque a matriz de contrato
 * (`_shared/contract_matrix_test.ts`) e o fuzz (`fuzz_test.ts`) já o
 * percorrem de lá; este arquivo é o ponto de entrada por função usado pelo
 * registry (E-163).
 */
export {
  BlingWebhookSchema as RequestSchema,
  BlingWebhookV2Schema as RequestSchemaV2,
} from '../_shared/validation.ts';
