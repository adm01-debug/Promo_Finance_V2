/** Contrato do corpo de `webauthn-autenticacao` (E-162: schema fora do index.ts). */
import { z } from '../_shared/zod.ts';

const RespostaAutenticacaoSchema = z.object({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal('public-key'),
  authenticatorAttachment: z.string().max(40).nullish(),
  clientExtensionResults: z.record(z.unknown()),
  response: z
    .object({
      clientDataJSON: z.string().min(1).max(8192),
      authenticatorData: z.string().min(1).max(8192),
      signature: z.string().min(1).max(8192),
      userHandle: z.string().max(1024).nullish(),
    })
    .passthrough(),
});

export const RequestSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('opcoes') }),
  z.object({ acao: z.literal('verificar'), resposta: RespostaAutenticacaoSchema }),
]);
