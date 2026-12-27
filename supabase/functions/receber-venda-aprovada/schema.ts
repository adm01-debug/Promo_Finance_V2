/**
 * E-162: contrato do evento `pedido.criado` (Champions -> Finance), ADR-0005.
 *
 * O schema vive em `_shared/venda/schemas.ts`, compartilhado com as regras
 * puras; este arquivo é o ponto de entrada por função usado pelo registry
 * (E-163).
 */
export { VendaAprovadaSchema as RequestSchema } from '../_shared/venda/schemas.ts';
export { VendaAprovadaV2Schema as RequestSchemaV2 } from '../_shared/venda/schemas.ts';
