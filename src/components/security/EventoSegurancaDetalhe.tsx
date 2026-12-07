import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventoSeguranca } from '@/hooks/useEventosSeguranca';
import { formatDateTime } from '@/lib/formatters';
import { maskIp } from '@/lib/ip-mask';

interface Props {
  evento: EventoSeguranca | null;
  mascararIp: boolean;
  onClose: () => void;
}

function formatarValor(valor: unknown): string {
  if (valor === null || valor === undefined) return '—';
  if (typeof valor === 'string') return valor;
  return JSON.stringify(valor, null, 2);
}

function entradasMetadata(metadata: unknown): Array<[string, unknown]> | null {
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    const entradas = Object.entries(metadata as Record<string, unknown>);
    return entradas.length > 0 ? entradas : null;
  }
  return null;
}

export function EventoSegurancaDetalhe({ evento, mascararIp, onClose }: Props) {
  const entradas = evento ? entradasMetadata(evento.metadata) : null;
  const metadataVazio =
    !evento ||
    evento.metadata === null ||
    evento.metadata === undefined ||
    (typeof evento.metadata === 'object' &&
      !Array.isArray(evento.metadata) &&
      Object.keys(evento.metadata as object).length === 0);

  const campos: Array<[string, string]> = evento
    ? [
        ['Tipo', evento.event_type],
        ['Severidade', evento.severity ?? '—'],
        ['Data/hora', formatDateTime(evento.created_at)],
        ['E-mail', evento.user_email ?? '—'],
        ['ID do usuário', evento.user_id ?? '—'],
        ['IP', maskIp(evento.ip_address, mascararIp)],
        ['User-Agent', evento.user_agent ?? '—'],
      ]
    : [];

  return (
    <Dialog open={evento !== null} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Evento de segurança</DialogTitle>
          <DialogDescription>Registro somente leitura.</DialogDescription>
        </DialogHeader>
        {evento && (
          <div className="space-y-4">
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              {campos.map(([rotulo, valor]) => (
                <div key={rotulo} className="contents">
                  <dt className="text-muted-foreground">{rotulo}</dt>
                  <dd className="break-all">{valor}</dd>
                </div>
              ))}
            </dl>
            <section className="space-y-2">
              <h3 className="text-sm font-medium">Metadata</h3>
              {metadataVazio && (
                <p className="text-sm text-muted-foreground">Sem metadata neste evento.</p>
              )}
              {entradas && (
                <dl className="space-y-2 rounded-md border p-3 text-sm">
                  {entradas.map(([chave, valor]) => (
                    <div key={chave}>
                      <dt className="font-mono text-xs text-muted-foreground">{chave}</dt>
                      <dd>
                        <pre className="whitespace-pre-wrap break-all font-mono text-xs">
                          {formatarValor(valor)}
                        </pre>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {!metadataVazio && !entradas && (
                <pre className="whitespace-pre-wrap break-all rounded-md border p-3 font-mono text-xs">
                  {formatarValor(evento.metadata)}
                </pre>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
