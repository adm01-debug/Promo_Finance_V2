/**
 * Link do Zapp Web V2 — o canal de mensagem do ecossistema.
 *
 * A cobrança por WhatsApp abria `https://wa.me/<numero>?text=<mensagem>`, que
 * entrega a mensagem pelo WhatsApp pessoal de quem clicou: sem registro no
 * sistema, sem número da empresa e sem garantia de destinatário. O Zapp é o
 * sistema de atendimento da Promo Brindes e recebe o destino no próprio link:
 *
 *   <ZAPP_URL>/?view=inbox&telefone=<55+DDD+numero>&texto=<urlencoded>&origem=finance&ref=<id>
 *
 * Contrato idêntico ao de `src/lib/zappWeb.ts` (front) e implementado no
 * Zapp_Web_V2 (`EntradaDeepLinkZapp`): o Zapp resolve o telefone para o contato,
 * abre a conversa certa e deixa o texto pronto para revisão e envio.
 */

/**
 * Endereço do Zapp em produção. `zapp-web-v2.vercel.app` responde 503
 * `DEPLOYMENT_PAUSED`: o domínio vivo é `app.zappweb.app.br`. `ZAPP_URL`
 * sobrepõe.
 */
const ZAPP_URL_PADRAO = 'https://app.zappweb.app.br';

/** Teto do texto na URL; o Zapp também corta em 2000. */
const TEXTO_MAX = 2000;

export function zappBaseUrl(): string {
  const configurada = Deno.env.get('ZAPP_URL');
  const base = configurada && configurada.trim() !== '' ? configurada.trim() : ZAPP_URL_PADRAO;
  return base.replace(/\/+$/, '');
}

/**
 * Chave de telefone que o Zapp usa (`55` + DDD + número, só dígitos), ou `null`
 * quando o cadastro não traz um telefone brasileiro completo.
 *
 * Antes, número de 10 dígitos (fixo com DDD) virava `559` + DDD + número —
 * prefixo inventado que não existe em nenhum país e mandava o link para um
 * número que não é o do cliente.
 */
export function normalizarTelefoneZapp(bruto: string | null | undefined): string | null {
  const digitos = String(bruto ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const nacional =
    digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)
      ? digitos.slice(2)
      : digitos;
  if (nacional.length < 10 || nacional.length > 11) return null;
  return `55${nacional}`;
}

/**
 * URL que abre no Zapp a conversa do telefone, com a mensagem já no input.
 * `null` quando o telefone não serve — quem chama avisa em vez de devolver um
 * link que não leva a nada.
 */
export function buildZappConversaUrl(
  telefone: string | null | undefined,
  opcoes: { texto?: string | null; ref?: string | null } = {}
): string | null {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: 'inbox', telefone: numero, origem: 'finance' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  const texto = (opcoes.texto ?? '').trim();
  if (texto) params.set('texto', texto.slice(0, TEXTO_MAX));
  return `${zappBaseUrl()}/?${params.toString()}`;
}
