/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * A cobrança por WhatsApp abria `https://wa.me/?text=<mensagem>`: sem número,
 * o cobrador escolhia o destinatário na mão no WhatsApp pessoal dele. A
 * cobrança saía de um celular particular, sem registro no sistema, e um erro
 * de escolha mandava o débito de um cliente para outro. Apontando para o Zapp,
 * a cobrança sai do número da empresa, para o cliente certo, e fica registrada.
 *
 * O Zapp resolve o telefone para o contato e preenche a mensagem na rota
 * `?view=inbox&telefone=<numero>&texto=<mensagem>`
 * (Zapp_Web_V2, src/lib/deepLinkZapp.ts e src/components/system/EntradaDeepLinkZapp.tsx).
 */

import { env } from '@/config/env';

/**
 * Endereço do Zapp em produção. `zapp-web-v2.vercel.app` responde 503
 * `DEPLOYMENT_PAUSED`: o domínio vivo é `app.zappweb.app.br`, que serve o
 * receptor do deep link (`assets/Index-*.js`, com `get('telefone')`).
 * `VITE_ZAPP_URL` sobrepõe.
 */
const ZAPP_URL_PADRAO = 'https://app.zappweb.app.br';

/** Teto do texto na URL; o Zapp também corta em 2000. */
const TEXTO_MAX = 2000;

export const zappBaseUrl = (): string => (env.ZAPP_URL ?? ZAPP_URL_PADRAO).replace(/\/+$/, '');

/**
 * Chave de telefone que o Zapp usa (`55` + DDD + número, só dígitos), ou `null`
 * quando o cadastro não traz um telefone brasileiro completo.
 */
export const normalizarTelefoneZapp = (bruto: string | null | undefined): string | null => {
  const digitos = String(bruto ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const nacional =
    digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)
      ? digitos.slice(2)
      : digitos;
  if (nacional.length < 10 || nacional.length > 11) return null;
  return `55${nacional}`;
};

/**
 * URL que abre no Zapp a conversa do telefone, com a mensagem já no input.
 * `null` quando o telefone não serve — quem chama avisa em vez de abrir um
 * link que não leva a nada.
 */
export const buildZappConversaUrl = (
  telefone: string | null | undefined,
  opcoes: { texto?: string | null; ref?: string | null } = {}
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: 'inbox', telefone: numero, origem: 'finance' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  const texto = (opcoes.texto ?? '').trim();
  if (texto) params.set('texto', texto.slice(0, TEXTO_MAX));
  return `${zappBaseUrl()}/?${params.toString()}`;
};
