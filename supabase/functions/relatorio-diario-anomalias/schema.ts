import { z } from '../_shared/zod.ts';

// SEG-25: `destinatarios` saiu do contrato. O corpo vinha de qualquer portador
// do JWT anon (publico no bundle) e substituia os destinatarios do Resend, o que
// permitia mandar o relatorio — com dados financeiros de todos os tenants — para
// um e-mail escolhido pelo chamador. O relatorio vai sempre para os admins.
export const RequestSchema = z
  .object({
    horas: z.number().positive().max(720).optional(),
  })
  .partial();
