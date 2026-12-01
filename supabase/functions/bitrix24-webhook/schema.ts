/**
 * E-162: contrato do webhook do Bitrix24 (v1; v2 exige `event_id`).
 *
 * O schema continua em `_shared/validation.ts` porque a matriz de contrato
 * (`_shared/contract_matrix_test.ts`) e o fuzz (`fuzz_test.ts`) já o
 * percorrem de lá; este arquivo é o ponto de entrada por função usado pelo
 * registry (E-163).
 */
export {
  Bitrix24WebhookSchema as RequestSchema,
  Bitrix24WebhookV2Schema as RequestSchemaV2,
} from '../_shared/validation.ts';
