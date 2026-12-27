import { CategorizarDespesaSchema } from '../_shared/validation.ts';

/**
 * Contrato da função (E-162). E-157: lista vazia é falha de schema (422 com
 * `fields`), não checagem manual depois do parse.
 */
export const RequestSchema = CategorizarDespesaSchema.extend({
  despesas: CategorizarDespesaSchema.shape.despesas.min(1, 'Nenhuma despesa fornecida'),
});
