/** Contrato do corpo de `webauthn-registro` (E-162: schema fora do index.ts). */
import { z } from '../_shared/zod.ts';

const RespostaRegistroSchema = z.object({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal('public-key'),
  authenticatorAttachment: z.string().max(40).nullish(),
  clientExtensionResults: z.record(z.unknown()),
  response: z
    .object({
      clientDataJSON: z.string().min(1).max(8192),
      attestationObject: z.string().min(1).max(65536),
      transports: z.array(z.string().max(30)).max(10).optional(),
    })
    .passthrough(),
});

export const RequestSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('opcoes') }),
  z.object({
    acao: z.literal('verificar'),
    nome: z.string().max(200).optional(),
    resposta: RespostaRegistroSchema,
  }),
]);
