import { z } from '../_shared/zod.ts';

/**
 * E-167: corpos SCIM 2.0 (RFC 7643/7644) aceitos pelo `scim-server`.
 *
 * Os IdPs (Entra ID, Okta, Google) mandam muitos atributos que o servidor
 * ignora — por isso `.passthrough()` e campos opcionais/nulos. O schema trava
 * o TIPO do que o handler usa (`userName.trim()`, `emails[].value`,
 * `members[].value`, `Operations[].op`): antes, um `userName` numérico ou
 * `Operations` que não fosse lista estourava em 500 em vez de 400 SCIM.
 * `active` aceita string porque o Entra ID envia `"False"` em PATCH.
 */
const Texto = z.string().nullish();

const EmailSchema = z
  .object({ value: Texto, primary: z.union([z.boolean(), z.string()]).nullish(), type: Texto })
  .passthrough();

export const UserSchema = z
  .object({
    schemas: z.array(z.string()).optional(),
    userName: Texto,
    externalId: Texto,
    displayName: Texto,
    active: z.union([z.boolean(), z.string()]).nullish(),
    emails: z.array(EmailSchema).nullish(),
    name: z
      .object({ formatted: Texto, givenName: Texto, familyName: Texto })
      .passthrough()
      .nullish(),
    'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User': z
      .object({ department: Texto })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export const PatchOpSchema = z
  .object({
    schemas: z.array(z.string()).optional(),
    Operations: z
      .array(
        z
          .object({ op: z.string().min(1), path: z.string().nullish(), value: z.unknown() })
          .passthrough()
      )
      .nonempty(),
  })
  .passthrough();

const MemberSchema = z.object({ value: Texto, display: Texto }).passthrough();

export const GroupSchema = z
  .object({
    schemas: z.array(z.string()).optional(),
    displayName: Texto,
    externalId: Texto,
    members: z.array(MemberSchema).nullish(),
  })
  .passthrough();

/** Schema do corpo por recurso + método; `null` quando o método não tem corpo. */
export function schemaDoCorpo(recurso: string | undefined, metodo: string): z.ZodTypeAny | null {
  if (metodo === 'PATCH') return recurso === 'Users' || recurso === 'Groups' ? PatchOpSchema : null;
  if (metodo !== 'POST' && metodo !== 'PUT') return null;
  if (recurso === 'Users') return UserSchema;
  if (recurso === 'Groups') return GroupSchema;
  return null;
}

/** Contrato principal para o registry (E-163): criação de usuário. */
export const RequestSchema = UserSchema;
