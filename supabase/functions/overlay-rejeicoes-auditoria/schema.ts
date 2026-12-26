import { z } from '../_shared/zod.ts';

const RejeicaoSchema = z.object({
  catalogo: z.enum([
    'icms',
    'iss',
    'ncm',
    'monofasico',
    'mva_st',
    'interestaduais',
    'faixas_simples',
  ]),
  identificador: z.string().min(1).max(120),
  descricao: z.string().max(300).nullable().optional(),
  campo: z.string().min(1).max(80),
  motivo: z.string().min(1).max(80),
  valorRecebido: z.string().max(300).nullable().optional(),
  severidade: z.enum(['critico', 'atencao']).default('critico'),
});

/** Contrato da função (E-162). */
export const RequestSchema = z.discriminatedUnion('acao', [
  z.object({
    acao: z.literal('registrar'),
    // A tabela exige empresa_id (NOT NULL) e a RLS isola por empresa.
    empresaId: z.string().uuid(),
    referencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    rejeicoes: z.array(RejeicaoSchema).max(1000),
  }),
  z.object({
    acao: z.literal('resolver'),
    id: z.string().uuid(),
    resolvido: z.boolean(),
    observacao: z.string().max(500).nullable().optional(),
  }),
]);
