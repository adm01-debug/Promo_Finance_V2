// Recado a colaborador da Promo Brindes sai pelo Zapp Web V2, nunca pelo Bitrix24.
// Decisão do dono (14/12/2026): o Bitrix24 será descomissionado e a mensagem ao
// time passa a sair pela edge `zapp-notify` do Zapp.
//
// Este módulo não sabe nada de WhatsApp: entrega `{ to, text }` para a porta do
// Zapp, que resolve a instância e o token. O Finance não guarda token de
// instância nem fala com a Evolution.
//
// Sem `ZAPP_NOTIFY_URL`/`ZAPP_NOTIFY_SECRET`/`ZAPP_NOTIFY_TO` o recado fica
// desligado em vez de tentar: a `zapp-notify` recusa tudo com segredo vazio
// (fail-closed), então tentar daria erro certo em toda chamada.
export type ResultadoRecado = 'enviado' | 'desligado' | 'erro';

export interface RecadoZapp {
  texto: string;
  /** Telefone ou id de grupo (`...@g.us`). Sem ele, usa `ZAPP_NOTIFY_TO`. */
  destino?: string;
  fetchImpl?: typeof fetch;
}

const TIMEOUT_MS = 10_000;

export function destinoPadraoZapp(): string | undefined {
  const bruto = Deno.env.get('ZAPP_NOTIFY_TO')?.trim();
  return bruto ? bruto : undefined;
}

export async function enviarRecadoZapp({
  texto,
  destino,
  fetchImpl,
}: RecadoZapp): Promise<ResultadoRecado> {
  const url = Deno.env.get('ZAPP_NOTIFY_URL')?.trim();
  const segredo = Deno.env.get('ZAPP_NOTIFY_SECRET')?.trim();
  const para = (destino ?? destinoPadraoZapp())?.trim();

  if (!url || !segredo || !para || !texto.trim()) return 'desligado';

  try {
    const res = await (fetchImpl ?? fetch)(url.replace(/\/+$/, ''), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-zapp-notify-secret': segredo,
      },
      body: JSON.stringify({ to: para, text: texto }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      // O corpo do erro não interessa ao chamador, mas drena a conexão para o
      // runtime não segurar o socket aberto.
      await res.text().catch(() => '');
      return 'erro';
    }
    return 'enviado';
  } catch {
    // Recado que falha não pode derrubar a operação financeira que o disparou.
    return 'erro';
  }
}
