import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { invokeEdge, handleEdgeError } from '@/lib/edge-function-error';
import { mensagemReenfileirado } from '@/lib/asaas/webhooks';

interface RespostaReplay {
  replayed: number;
  results?: Array<{ id: string; ok: boolean; error?: string }>;
}

/**
 * Reenfileira eventos de `webhooks_log` que falharam, pela edge `webhook-replay`
 * (admin-only): ela chama `webhook_replay` (volta o evento a `pending`, zera o erro
 * e baixa a DLQ) e acorda o `webhook-retry-worker`, que reentrega ao `asaas-webhook`.
 *
 * `enqueue_webhook_retry` não entra aqui: é o agendador antigo de backoff
 * (3 tentativas fixas, 1/5/30 min), sem checagem de papel e só com EXECUTE para
 * `service_role`; o fluxo vigente de falha é `webhook_mark_failure`
 * (supabase/functions/_shared/webhook-idempotency.ts).
 */
export function useReenfileirarWebhooks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => invokeEdge<RespostaReplay>('webhook-replay', { ids }),
    onSuccess: (resposta, ids) => {
      queryClient.invalidateQueries({ queryKey: ['webhooks-log'] });
      const falhas = (resposta.results ?? []).filter((r) => !r.ok);
      if (falhas.length > 0) {
        toast.error(
          `${falhas.length} de ${ids.length} não foram reenfileirados: ${falhas[0].error ?? 'erro'}`
        );
        return;
      }
      toast.success(mensagemReenfileirado(resposta.replayed));
    },
    onError: (e) => handleEdgeError(e, 'Erro ao reenfileirar webhook'),
  });
}
