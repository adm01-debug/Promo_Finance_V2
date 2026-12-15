import { useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMFA } from '@/hooks/useMFA';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

/**
 * Desafio TOTP exigido quando a sess?o est? em `aal1` mas o usu?rio tem fator
 * verificado (`aal2` pendente). Sem esta tela o back-end que exige `aal2`
 * tranca o admin para fora e, com a flag desligada, o MFA n?o protege nada.
 */
export function MfaChallenge() {
  const { verifyCode } = useMFA();
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (codigo.length !== 6) {
      setErro('Digite o c?digo de 6 d?gitos.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await verifyCode(codigo);
      // O onAuthStateChange do useNivelGarantia rel? o aal e libera o gate.
    } catch (err) {
      logger.error('[MfaChallenge] falha ao verificar c?digo', err);
      setErro('C?digo inv?lido ou expirado. Tente novamente.');
      setCodigo('');
    } finally {
      setEnviando(false);
    }
  };

  const sair = async () => {
    await supabase.auth.signOut();
    window.location.assign('/auth');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Verifica??o em duas etapas</CardTitle>
          <CardDescription>
            Sua conta exige um c?digo do aplicativo autenticador para continuar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={confirmar} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="mfa-codigo">C?digo de 6 d?gitos</Label>
              <Input
                id="mfa-codigo"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                // eslint-disable-next-line jsx-a11y/no-autofocus -- tela de passo único: o código MFA é a única ação possível
                autoFocus
              />
            </div>
            {erro && (
              <p role="alert" className="text-sm text-destructive">
                {erro}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar c?digo'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={sair}
              disabled={enviando}
            >
              Sair e usar outra conta
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
