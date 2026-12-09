/**
 * Estado dos eventos de `webhooks_log` (CHECK `chk_webhooks_log_status`) para a
 * tela de webhooks do Asaas e a regra de quando "reenfileirar" faz sentido.
 */

export type StatusWebhook = 'pending' | 'processing' | 'success' | 'failed' | 'retrying' | 'dead';

export interface InfoStatusWebhook {
  rotulo: string;
  variante: 'default' | 'destructive' | 'secondary' | 'outline';
}

const INFO: Record<StatusWebhook, InfoStatusWebhook> = {
  success: { rotulo: 'Processado', variante: 'default' },
  pending: { rotulo: 'Pendente', variante: 'secondary' },
  processing: { rotulo: 'Processando', variante: 'secondary' },
  retrying: { rotulo: 'Tentando de novo', variante: 'outline' },
  failed: { rotulo: 'Falhou', variante: 'destructive' },
  dead: { rotulo: 'Desistiu', variante: 'destructive' },
};

export function infoStatusWebhook(status: string | null | undefined): InfoStatusWebhook {
  return (
    INFO[(status ?? '') as StatusWebhook] ?? {
      rotulo: status || 'Desconhecido',
      variante: 'outline',
    }
  );
}

/** Mesmos status que a edge `webhook-replay` aceita reenfileirar (failed/dead/retrying). */
const REENFILEIRAVEIS: ReadonlySet<string> = new Set(['failed', 'dead', 'retrying']);

export function webhookReenfileiravel(status: string | null | undefined): boolean {
  return REENFILEIRAVEIS.has(status ?? '');
}

/** "1 evento reenfileirado" / "2 eventos reenfileirados". */
export function mensagemReenfileirado(qtd: number): string {
  return qtd === 1 ? '1 evento reenfileirado' : `${qtd} eventos reenfileirados`;
}
