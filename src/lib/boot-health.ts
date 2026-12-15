import { logger } from '@/lib/logger';

export interface SaudeBackend {
  ok: boolean;
  status?: number;
  error?: string;
}

/**
 * E-071 — só 401/403/404 indicam URL/chave do Supabase erradas (configuração).
 * 5xx/429 são transitórios e falha de rede é offline/PWA: o app segue aberto.
 */
const STATUS_ERRO_CONFIG = new Set([401, 403, 404]);

export function isErroConfigBackend(saude: SaudeBackend): boolean {
  return !saude.ok && typeof saude.status === 'number' && STATUS_ERRO_CONFIG.has(saude.status);
}

/**
 * Roda o health-check em paralelo ao primeiro render (não atrasa o FCP) e só
 * chama `aoErroConfig` quando a falha é de configuração. Nunca lança.
 */
export async function checarBackendNoBoot(
  verificar: () => Promise<SaudeBackend>,
  aoErroConfig: (status: number) => void
): Promise<void> {
  try {
    const saude = await verificar();
    if (saude.ok) return;
    logger.warn('[boot] Supabase health-check falhou', saude);
    if (isErroConfigBackend(saude)) aoErroConfig(saude.status as number);
  } catch (err) {
    logger.warn('[boot] Supabase health-check lançou', err);
  }
}

export function htmlErroConfigBackend(status: number): string {
  return `
    <div style="max-width:640px;margin:80px auto;padding:24px;font-family:system-ui,sans-serif;color:var(--t0,#0f172a)">
      <h1 style="font-size:20px;margin:0 0 12px">Erro de configuração do backend</h1>
      <p style="margin:0 0 8px">Não foi possível conectar ao Supabase (status <b>${Number(status)}</b>).</p>
      <p style="margin:0 0 8px">Verifique <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no ambiente de build.</p>
      <p style="margin:16px 0 0;color:var(--t2,#64748b);font-size:13px">Se você é usuário final, contate o administrador.</p>
    </div>`;
}
