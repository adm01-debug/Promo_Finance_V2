/**
 * Links para o Hello V3, a central de chamadas do ecossistema.
 *
 * A cobrança tinha WhatsApp, e-mail e SMS, mas para LIGAR o cobrador copiava o
 * telefone do cliente e discava do próprio celular: a ligação saía de um
 * aparelho particular, sem gravação, sem fila e sem nada registrado no título.
 * Apontando para o Hello, a chamada sai pela central da empresa, com gravação e
 * histórico — e o título fica como referência da ligação.
 *
 * Rota do Hello: `/calls?tel=<numero>&origem=finance&ref=<id>&nome=<nome>`
 * (Hello_V3, src/hooks/useDeepLinkTelefone.ts). O Hello preenche o softphone e
 * espera o clique em Ligar — nunca disca sozinho.
 */

import { env } from '@/config/env';
import { normalizarTelefoneZapp } from '@/lib/zappWeb';

/**
 * Endereço do Hello em produção (`https://hello-v3.vercel.app` responde 200).
 * `VITE_HELLO_URL` sobrepõe (homologação ou domínio próprio).
 */
const HELLO_URL_PADRAO = 'https://hello-v3.vercel.app';

export const helloBaseUrl = (): string => (env.HELLO_URL ?? HELLO_URL_PADRAO).replace(/\/+$/, '');

/**
 * URL que abre no Hello a central com o telefone preenchido, ou `null` quando o
 * cadastro não traz um telefone brasileiro completo — quem chama avisa em vez
 * de abrir um link que não leva a nada.
 *
 * A chave do telefone é a mesma do Zapp (`55` + DDD + número, só dígitos), por
 * isso reaproveita `normalizarTelefoneZapp` em vez de duplicar a regra.
 *
 * `ref` identifica o título de origem no Finance e `nome` rotula o contato no
 * softphone.
 */
export const buildHelloChamadaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; nome?: string | null } = {}
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ tel: numero, origem: 'finance' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  if (opcoes.nome) params.set('nome', opcoes.nome);
  return `${helloBaseUrl()}/calls?${params.toString()}`;
};
