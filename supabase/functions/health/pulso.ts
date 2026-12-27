import type { StatusServico } from './realtime-probe.ts';

export interface Rotina {
  nome: string;
  limite_minutos: number;
  pausada: boolean;
  ultima_boa: string | null;
  ultima_tentativa?: string | null;
}

export interface Pulso {
  banco: StatusServico;
  agora: string | null;
  rotinas: Rotina[];
  /** Alguma rotina passou do limite dela. Sem primeira ronda, ainda não há o que cobrar. */
  atrasada: boolean;
}

/**
 * Pergunta a hora ao banco com a chave ANÔNIMA. Não usa service_role: visitante anônimo não pode
 * acionar credencial que ignora RLS. `pulso()` devolve só horas.
 */
export async function lerPulso(
  url: string,
  anonKey: string,
  buscar: typeof fetch = fetch
): Promise<Pulso> {
  const sem = (banco: StatusServico): Pulso => ({
    banco,
    agora: null,
    rotinas: [],
    atrasada: false,
  });
  try {
    const res = await buscar(`${url}/rest/v1/rpc/pulso`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return sem(res.status >= 500 ? 'outage' : 'degraded');
    }
    const { agora, rotinas } = (await res.json()) as { agora: string; rotinas: Rotina[] };
    const passou = (r: Rotina) =>
      !r.pausada &&
      !!r.ultima_boa &&
      Date.parse(agora) - Date.parse(r.ultima_boa) > r.limite_minutos * 60_000;
    return { banco: 'operational', agora, rotinas, atrasada: rotinas.some(passou) };
  } catch {
    return sem('outage');
  }
}
