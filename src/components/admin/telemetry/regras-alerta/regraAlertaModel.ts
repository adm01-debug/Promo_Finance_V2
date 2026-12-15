import { z } from 'zod';
import type { Json, Tables, TablesInsert } from '@/integrations/supabase/types';

export type RegraAlerta = Tables<'alert_configurations'>;
export type RegraAlertaPayload = Omit<
  TablesInsert<'alert_configurations'>,
  'id' | 'empresa_id' | 'created_at' | 'updated_at' | 'created_by' | 'config'
>;

/** Valores do enum public.alert_type (conferidos em pg_enum). */
export const TIPOS_ALERTA = [
  'DRIVER_BLOCKED',
  'ROUTE_DEVIATION',
  'DRIVER_STOPPED',
  'LATE_DELIVERY',
  'APPROVAL_REQUIRED',
  'ORDER_CANCELLED',
] as const;

export const ROTULO_TIPO: Record<(typeof TIPOS_ALERTA)[number], string> = {
  DRIVER_BLOCKED: 'Motorista bloqueado',
  ROUTE_DEVIATION: 'Desvio de rota',
  DRIVER_STOPPED: 'Motorista parado',
  LATE_DELIVERY: 'Entrega atrasada',
  APPROVAL_REQUIRED: 'Aprovação necessária',
  ORDER_CANCELLED: 'Pedido cancelado',
};

/** `channel` é texto livre no banco; estes são os canais que a tabela modela com `notify_*`. */
export const CANAIS = ['whatsapp', 'email', 'slack', 'sms', 'bitrix24', 'n8n'] as const;

export const ROTULO_CANAL: Record<(typeof CANAIS)[number], string> = {
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  slack: 'Slack',
  sms: 'SMS',
  bitrix24: 'Bitrix24',
  n8n: 'Webhook N8N',
};

/** Estado do formulário: listas e JSON ficam como texto até a validação. */
export interface RegraAlertaForm {
  name: string;
  alert_type: (typeof TIPOS_ALERTA)[number];
  channel: (typeof CANAIS)[number];
  is_enabled: boolean;
  min_interval_seconds: string;
  message_template: string;
  recipients: string;
  notify_whatsapp: boolean;
  whatsapp_numbers: string;
  notify_email: boolean;
  email_addresses: string;
  notify_slack: boolean;
  slack_channels: string;
  notify_sms: boolean;
  sms_numbers: string;
  notify_bitrix24_task: boolean;
  bitrix24_user_ids: string;
  notify_n8n_webhook: boolean;
  n8n_webhook_url: string;
  conditions: string;
}

export const FORM_VAZIO: RegraAlertaForm = {
  name: '',
  alert_type: 'LATE_DELIVERY',
  channel: 'email',
  is_enabled: true,
  min_interval_seconds: '300',
  message_template: '',
  recipients: '',
  notify_whatsapp: false,
  whatsapp_numbers: '',
  notify_email: false,
  email_addresses: '',
  notify_slack: false,
  slack_channels: '',
  notify_sms: false,
  sms_numbers: '',
  notify_bitrix24_task: false,
  bitrix24_user_ids: '',
  notify_n8n_webhook: false,
  n8n_webhook_url: '',
  conditions: '',
};

const juntar = (v: string[] | number[] | null): string => (v ?? []).join('\n');

export function formDaRegra(r: RegraAlerta): RegraAlertaForm {
  const tipo = TIPOS_ALERTA.find((t) => t === r.alert_type) ?? FORM_VAZIO.alert_type;
  const canal = CANAIS.find((c) => c === r.channel) ?? FORM_VAZIO.channel;
  return {
    name: r.name ?? '',
    alert_type: tipo,
    channel: canal,
    is_enabled: r.is_enabled ?? true,
    min_interval_seconds: String(r.min_interval_seconds ?? 300),
    message_template: r.message_template ?? '',
    recipients: juntar(r.recipients),
    notify_whatsapp: r.notify_whatsapp ?? false,
    whatsapp_numbers: juntar(r.whatsapp_numbers),
    notify_email: r.notify_email ?? false,
    email_addresses: juntar(r.email_addresses),
    notify_slack: r.notify_slack ?? false,
    slack_channels: juntar(r.slack_channels),
    notify_sms: r.notify_sms ?? false,
    sms_numbers: juntar(r.sms_numbers),
    notify_bitrix24_task: r.notify_bitrix24_task ?? false,
    bitrix24_user_ids: juntar(r.bitrix24_user_ids),
    notify_n8n_webhook: r.notify_n8n_webhook ?? false,
    n8n_webhook_url: r.n8n_webhook_url ?? '',
    conditions: r.conditions == null ? '' : JSON.stringify(r.conditions, null, 2),
  };
}

/** Itens separados por linha, vírgula ou ponto e vírgula, sem vazios nem repetidos. */
export function listaDeTexto(texto: string): string[] {
  return [
    ...new Set(
      texto
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  ];
}

const telefone = z.string().regex(/^\+?\d{10,15}$/, 'Use só dígitos com DDD (ex.: +5511999998888)');
const email = z.string().email('E-mail inválido');

const esquema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da regra').max(120, 'Máximo de 120 caracteres'),
  alert_type: z.enum(TIPOS_ALERTA),
  channel: z.enum(CANAIS),
  min_interval_seconds: z
    .number({ error: 'Informe um número' })
    .int('Use um número inteiro')
    .min(0, 'Não pode ser negativo')
    .max(604800, 'Máximo de 7 dias (604800 s)'),
  message_template: z.string().max(2000, 'Máximo de 2000 caracteres'),
  recipients: z.array(z.string().max(200)),
  whatsapp_numbers: z.array(telefone),
  email_addresses: z.array(email),
  slack_channels: z.array(z.string().max(80)),
  sms_numbers: z.array(telefone),
  bitrix24_user_ids: z.array(z.number().int().positive('ID do Bitrix24 inválido')),
  n8n_webhook_url: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https:\/\/\S+$/.test(v), 'Use uma URL https://'),
});

export type ErrosRegra = Partial<Record<keyof RegraAlertaForm, string>>;

export type ResultadoValidacao =
  { ok: true; payload: RegraAlertaPayload } | { ok: false; erros: ErrosRegra };

const OBRIGATORIO_COM_FLAG: ReadonlyArray<
  [flag: keyof RegraAlertaForm, campo: keyof RegraAlertaForm, msg: string]
> = [
  ['notify_whatsapp', 'whatsapp_numbers', 'Informe ao menos um número de WhatsApp'],
  ['notify_email', 'email_addresses', 'Informe ao menos um e-mail'],
  ['notify_slack', 'slack_channels', 'Informe ao menos um canal do Slack'],
  ['notify_sms', 'sms_numbers', 'Informe ao menos um número de SMS'],
  ['notify_bitrix24_task', 'bitrix24_user_ids', 'Informe ao menos um usuário do Bitrix24'],
  ['notify_n8n_webhook', 'n8n_webhook_url', 'Informe a URL do webhook'],
];

function lerCondicoes(texto: string): { valor: Json | null; erro?: string } {
  if (!texto.trim()) return { valor: null };
  try {
    const v: unknown = JSON.parse(texto);
    if (v === null || typeof v !== 'object' || Array.isArray(v)) {
      return { valor: null, erro: 'Use um objeto JSON, ex.: {"atraso_minutos": 30}' };
    }
    return { valor: v as Json };
  } catch {
    return { valor: null, erro: 'JSON inválido' };
  }
}

const vazioParaNulo = <T>(lista: T[]): T[] | null => (lista.length > 0 ? lista : null);
const soDigitos = (n: string) => n.replace(/[\s().-]/g, '');

export function validarRegra(f: RegraAlertaForm): ResultadoValidacao {
  const r = esquema.safeParse({
    name: f.name,
    alert_type: f.alert_type,
    channel: f.channel,
    min_interval_seconds:
      f.min_interval_seconds.trim() === '' ? Number.NaN : Number(f.min_interval_seconds),
    message_template: f.message_template,
    recipients: listaDeTexto(f.recipients),
    whatsapp_numbers: listaDeTexto(f.whatsapp_numbers).map(soDigitos),
    email_addresses: listaDeTexto(f.email_addresses),
    slack_channels: listaDeTexto(f.slack_channels),
    sms_numbers: listaDeTexto(f.sms_numbers).map(soDigitos),
    bitrix24_user_ids: listaDeTexto(f.bitrix24_user_ids).map(Number),
    n8n_webhook_url: f.n8n_webhook_url,
  });
  const erros: ErrosRegra = {};
  if (!r.success) {
    for (const i of r.error.issues) {
      const campo = i.path[0] as keyof RegraAlertaForm;
      if (campo && !erros[campo]) erros[campo] = i.message;
    }
  }
  for (const [flag, campo, msg] of OBRIGATORIO_COM_FLAG) {
    if (f[flag] === true && String(f[campo]).trim() === '' && !erros[campo]) erros[campo] = msg;
  }
  const cond = lerCondicoes(f.conditions);
  if (cond.erro) erros.conditions = cond.erro;
  if (!r.success || Object.keys(erros).length > 0) return { ok: false, erros };

  const d = r.data;
  return {
    ok: true,
    payload: {
      name: d.name,
      alert_type: d.alert_type,
      channel: d.channel,
      is_enabled: f.is_enabled,
      min_interval_seconds: d.min_interval_seconds,
      message_template: d.message_template.trim() || null,
      recipients: d.recipients,
      notify_whatsapp: f.notify_whatsapp,
      whatsapp_numbers: vazioParaNulo(d.whatsapp_numbers),
      notify_email: f.notify_email,
      email_addresses: vazioParaNulo(d.email_addresses),
      notify_slack: f.notify_slack,
      slack_channels: vazioParaNulo(d.slack_channels),
      notify_sms: f.notify_sms,
      sms_numbers: vazioParaNulo(d.sms_numbers),
      notify_bitrix24_task: f.notify_bitrix24_task,
      bitrix24_user_ids: vazioParaNulo(d.bitrix24_user_ids),
      notify_n8n_webhook: f.notify_n8n_webhook,
      n8n_webhook_url: d.n8n_webhook_url.trim() || null,
      conditions: cond.valor,
    },
  };
}
