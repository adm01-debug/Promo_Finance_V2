// Aviso do sistema a um colaborador, no chat interno do Zapp. Nunca pelo WhatsApp (decisão do dono,
// 25/12/2026). Porta: `POST /functions/v1/aviso-sistema` do Zapp, assinada como os eventos da malha.
// O texto não leva valor, dado de pessoa nem erro do banco: o detalhe fica no painel do Finance.
import { cabecalhosAssinados } from './promo-tarefas/assinatura.ts';
import type { ResultadoRecado } from './zapp-notify.ts';

const PORTA = 'https://tnnnlkbymytvtqngbbqh.supabase.co/functions/v1/aviso-sistema';
const TIMEOUT_MS = 10_000;

export interface AvisoZapp {
  titulo: string;
  texto: string;
  /** Qual problema é. Com a data de hoje, vira a chave: a mesma chave não entrega duas vezes. */
  problema: string;
}

/** Sem o segredo ou sem o destino, o canal fica desligado, em vez de tentar e errar a cada hora. */
export async function avisarNoZapp(
  { titulo, texto, problema }: AvisoZapp,
  buscar: typeof fetch = fetch
): Promise<ResultadoRecado> {
  const segredo = Deno.env.get('ZAPP_AVISO_SEGREDO')?.trim();
  const email = Deno.env.get('ZAPP_AVISO_EMAIL')?.trim();
  if (!segredo || !email) return 'desligado';
  const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const corpo = JSON.stringify({
    titulo: titulo.replace(/\s+/g, ' ').trim().slice(0, 120),
    texto: texto.trim().slice(0, 700),
    chave_de_repeticao: `finance:${problema}:${dia}`,
    destinatario: { email },
  });
  try {
    const res = await buscar(PORTA, {
      method: 'POST',
      headers: { ...(await cabecalhosAssinados(segredo, corpo)), 'x-sistema': 'finance' },
      body: corpo,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    return res.ok ? 'enviado' : 'erro';
  } catch {
    // Aviso que falha não derruba a rotina que o disparou; quem chama registra e tenta de novo.
    return 'erro';
  }
}
