import { Loader2, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useMfaSessoes } from '@/hooks/useMfaSessoes';
import { useIpMaskPreference } from '@/hooks/useIpMaskPreference';
import { maskIp } from '@/lib/ip-mask';
import { formatDateTime } from '@/lib/formatters';
import {
  type SessaoMfa,
  classificarSessoesMfa,
  resumirDispositivo,
  tempoRestanteMfa,
} from '@/lib/passkeys/regras';

interface MfaSessoesPanelProps {
  /** Fatores do usuário (useMFA) para mostrar o nome em vez do id. */
  fatores?: { id: string; friendly_name?: string }[];
}

/** Verificações em dois fatores registradas para a conta (`mfa_sessions`). */
export function MfaSessoesPanel({ fatores = [] }: MfaSessoesPanelProps) {
  const { data, isLoading, isError, refetch } = useMfaSessoes();
  const { enabled: mascararIp } = useIpMaskPreference();
  const agora = new Date();
  const { ativas, anteriores } = classificarSessoesMfa(data ?? [], agora);

  const nomeDoFator = (factorId: string) =>
    fatores.find((f) => f.id === factorId)?.friendly_name || 'Aplicativo autenticador';

  const linha = (sessao: SessaoMfa, ativa: boolean) => (
    <div
      key={sessao.id}
      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border/50"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {nomeDoFator(sessao.factor_id)} · {resumirDispositivo(sessao.user_agent)}
        </p>
        <p className="text-xs text-muted-foreground">
          Verificada em {formatDateTime(sessao.verified_at)}
          {sessao.ip_address ? ` · IP ${maskIp(sessao.ip_address, mascararIp)}` : ''}
        </p>
      </div>
      {ativa ? (
        <Badge variant="default" className="shrink-0">
          Ativa · expira em {tempoRestanteMfa(sessao.expires_at, agora)}
        </Badge>
      ) : (
        <Badge variant="secondary" className="shrink-0">
          Expirada
        </Badge>
      )}
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">Verificações em dois fatores</CardTitle>
            <CardDescription>
              Cada código do autenticador confirmado fica registrado, com o aparelho usado e o prazo
              de validade.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <Alert variant="error">
            <AlertDescription className="flex items-center justify-between gap-2">
              Não foi possível carregar as verificações.
              <Button size="sm" variant="outline" onClick={() => void refetch()}>
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        ) : ativas.length === 0 && anteriores.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma verificação registrada ainda. Ela aparece aqui depois do próximo login com
            código do autenticador.
          </p>
        ) : (
          <>
            {ativas.map((s) => linha(s, true))}
            {anteriores.length > 0 && (
              <p className="text-xs font-medium text-muted-foreground pt-2">Anteriores</p>
            )}
            {anteriores.map((s) => linha(s, false))}
          </>
        )}
      </CardContent>
    </Card>
  );
}
