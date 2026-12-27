import { z } from '../_shared/zod.ts';

const UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

const ufSchema = z.enum(UFS);

const boolish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  recurso: z.enum(['uf', 'cnae', 'ncm']),
  uf: ufSchema.optional(),
  uf_destino: ufSchema.optional(),
  codigo: z.string().trim().min(1).max(20).optional(),
  categoria: z.string().trim().min(1).max(60).optional(),
  municipio: z.coerce.number().int().positive().optional(),
  monofasico: boolish.optional(),
  st: boolish.optional(),
  limite: z.coerce.number().int().min(1).max(200).optional().default(25),
});
