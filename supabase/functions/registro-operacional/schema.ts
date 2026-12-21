/** Contrato do corpo de `registro-operacional` (E-162: schema fora do index.ts). */
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

export const TIPOS = [
  'tributario.analise',
  'sped.gerado',
  'anomalia.revisada',
  'boleto.enviado',
  'elisao.tarefa',
] as const;

export const RequestSchema = z.object({
  action: z.enum(['registrar', 'consultar']).optional(),
  tipo: z.enum(TIPOS).optional(),
  empresaId: z.string().uuid(),
  titulo: z.string().min(1).max(300).optional(),
  resumo: z.string().max(4000).nullable().optional(),
  status: z.enum(['aberto', 'em_andamento', 'concluido', 'cancelado']).optional(),
  prioridade: z.enum(['baixa', 'media', 'alta', 'urgente']).optional(),
  origemTabela: z.string().max(80).nullable().optional(),
  origemId: z.string().uuid().nullable().optional(),
  valor: z.number().finite().nullable().optional(),
  dados: z.record(z.unknown()).optional(),
  responsavelId: z.string().uuid().nullable().optional(),
  // Mesma chave + mesmo fato = mesmo registro (reprocessar não duplica).
  chaveUnica: z.string().max(200).optional(),
  // Publica no barramento (default true). Alguns fatos são só registro local.
  publicar: z.boolean().optional(),
  registroId: z.string().uuid().optional(),
});

export type Corpo = z.infer<typeof RequestSchema>;
export type CorpoRegistro = Corpo & { tipo: NonNullable<Corpo['tipo']>; titulo: string };
