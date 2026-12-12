/**
 * Probe real do Supabase Realtime para a edge `health`.
 *
 * O health público devolvia `realtime: operational` sempre que o banco
 * respondia, sem abrir nenhuma conexão. Aqui o WebSocket é aberto de verdade
 * (com a apikey anônima, como o cliente do app faz) e o status vem do
 * handshake: abriu = operacional, recusou/fechou = fora.
 */

export type StatusServico = 'operational' | 'degraded' | 'outage' | 'unknown';

export type EventoHandshake = 'aberto' | 'erro' | 'fechado' | 'timeout' | 'sem_chave';

export function urlWebsocketRealtime(supabaseUrl: string, anonKey: string): string {
  const base = supabaseUrl.trim().replace(/\/+$/, '').replace(/^http/, 'ws');
  return `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(anonKey)}&vsn=1.0.0`;
}

export function statusDoHandshake(evento: EventoHandshake): StatusServico {
  switch (evento) {
    case 'aberto':
      return 'operational';
    case 'erro':
    case 'fechado':
      return 'outage';
    case 'timeout':
      // Não abriu nem recusou no prazo: lentidão de handshake, não queda.
      return 'degraded';
    default:
      return 'unknown';
  }
}

export async function pingRealtime(
  supabaseUrl: string | undefined,
  anonKey: string | undefined,
  timeoutMs = 3000
): Promise<StatusServico> {
  if (!supabaseUrl || !anonKey) return statusDoHandshake('sem_chave');

  let socket: WebSocket | undefined;
  return await new Promise<StatusServico>((resolve) => {
    let resolvido = false;
    const encerrar = (evento: EventoHandshake) => {
      if (resolvido) return;
      resolvido = true;
      clearTimeout(relogio);
      resolve(statusDoHandshake(evento));
      fechar();
    };
    const fechar = () => {
      try {
        socket?.close();
      } catch {
        // Já fechado pelo servidor.
      }
    };
    const relogio = setTimeout(() => encerrar('timeout'), Math.max(500, timeoutMs));

    try {
      socket = new WebSocket(urlWebsocketRealtime(supabaseUrl, anonKey));
    } catch {
      encerrar('erro');
      return;
    }
    socket.onopen = () => encerrar('aberto');
    socket.onerror = () => encerrar('erro');
    socket.onclose = () => encerrar('fechado');
  });
}
