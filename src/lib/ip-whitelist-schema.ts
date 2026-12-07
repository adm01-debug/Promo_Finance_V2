import { z } from 'zod';

/**
 * Cadastro de `public.ip_whitelist`.
 * - `ip_address` é `inet NOT NULL`: aceita IPv4/IPv6 puro. Máscara (`/24`) é
 *   recusada aqui porque `is_ip_whitelisted` compara `ip_address = _ip` e um
 *   inet com máscara nunca seria igual ao IP consultado; faixa vai em `cidr_range`.
 * - `cidr_range` é `text NULL`, convertido com `::inet` na função: valida
 *   CIDR v4 (/0-32) ou v6 (/0-128). `/0` é recusado (liberaria a internet toda).
 * - `description` é `text NOT NULL`.
 */
const ipv4 = z.ipv4();
const ipv6 = z.ipv6();
const cidrv4 = z.cidrv4();
const cidrv6 = z.cidrv6();

const ehIp = (valor: string) => ipv4.safeParse(valor).success || ipv6.safeParse(valor).success;
const ehCidr = (valor: string) =>
  cidrv4.safeParse(valor).success || cidrv6.safeParse(valor).success;

const ipSchema = z.string().trim().refine(ehIp, { error: 'IP inválido (use IPv4 ou IPv6)' });

const cidrSchema = z
  .string()
  .trim()
  .refine((valor) => valor === '' || ehCidr(valor), {
    error: 'CIDR inválido (ex.: 203.0.113.0/24)',
  })
  .refine((valor) => !valor.endsWith('/0'), { error: 'CIDR /0 liberaria todos os IPs' })
  .transform((valor) => (valor === '' ? null : valor));

export const ipWhitelistFormSchema = z.object({
  ip_address: ipSchema,
  cidr_range: cidrSchema,
  description: z
    .string()
    .trim()
    .min(1, 'Informe uma descrição')
    .max(200, 'Descrição muito longa (máx. 200)'),
});

export type IpWhitelistFormInput = z.input<typeof ipWhitelistFormSchema>;
export type IpWhitelistFormData = z.output<typeof ipWhitelistFormSchema>;
