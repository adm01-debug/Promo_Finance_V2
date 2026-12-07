import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ROTULO_CANAL, ROTULO_TIPO, type RegraAlerta } from './regraAlertaModel';

const CANAIS_NOTIFY: ReadonlyArray<[keyof RegraAlerta, string]> = [
  ['notify_whatsapp', 'WhatsApp'],
  ['notify_email', 'E-mail'],
  ['notify_slack', 'Slack'],
  ['notify_sms', 'SMS'],
  ['notify_bitrix24_task', 'Bitrix24'],
  ['notify_n8n_webhook', 'N8N'],
];

function rotuloTipo(tipo: string): string {
  return (ROTULO_TIPO as Record<string, string>)[tipo] ?? tipo;
}

function rotuloCanal(canal: string): string {
  return (ROTULO_CANAL as Record<string, string>)[canal] ?? canal;
}

interface Props {
  regras: RegraAlerta[];
  podeEscrever: boolean;
  podeExcluir: boolean;
  alternando: string | null;
  onAlternar: (regra: RegraAlerta, ativa: boolean) => void;
  onEditar: (regra: RegraAlerta) => void;
  onExcluir: (regra: RegraAlerta) => void;
}

export function RegrasAlertaLista({
  regras,
  podeEscrever,
  podeExcluir,
  alternando,
  onAlternar,
  onEditar,
  onExcluir,
}: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Regra</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Canal</TableHead>
          <TableHead>Envia por</TableHead>
          <TableHead className="text-right">Intervalo</TableHead>
          <TableHead>Ativa</TableHead>
          {(podeEscrever || podeExcluir) && <TableHead className="text-right">Ações</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {regras.map((r) => {
          const nome = r.name?.trim() || rotuloTipo(r.alert_type);
          return (
            <TableRow key={r.id}>
              <TableCell className="font-medium">{nome}</TableCell>
              <TableCell>{rotuloTipo(r.alert_type)}</TableCell>
              <TableCell>{rotuloCanal(r.channel)}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {CANAIS_NOTIFY.filter(([campo]) => r[campo] === true).map(([campo, rotulo]) => (
                    <Badge key={campo} variant="secondary">
                      {rotulo}
                    </Badge>
                  ))}
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.min_interval_seconds ?? 0} s
              </TableCell>
              <TableCell>
                <Switch
                  checked={r.is_enabled ?? false}
                  disabled={!podeEscrever || alternando === r.id}
                  onCheckedChange={(v) => onAlternar(r, v)}
                  aria-label={`${r.is_enabled ? 'Desativar' : 'Ativar'} regra ${nome}`}
                />
              </TableCell>
              {(podeEscrever || podeExcluir) && (
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {podeEscrever && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditar(r)}
                        aria-label={`Editar regra ${nome}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {podeExcluir && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onExcluir(r)}
                        aria-label={`Excluir regra ${nome}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
