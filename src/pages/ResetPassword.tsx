import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/navigation/BackButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { KeyRound, Loader2, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { REGRAS_SENHA, erroSenhaForte } from '@/lib/senha-regras';
import { consultarStatusTokenReset, consumirTokenReset } from '@/lib/seguranca/tokens-conta-api';
import {
  avaliarStatusLinkReset,
  bloqueiaRedefinicao,
  classificarErroLink,
  mensagemLinkReset,
  type StatusLinkReset,
} from '@/lib/seguranca/tokens-conta';

/**
 * Método de autenticação (claim `amr`) que prova posse do link de
 * `resetPasswordForEmail`. Com PKCE o supabase-js não emite PASSWORD_RECOVERY
 * na troca do code (só SIGNED_IN), então a sessão de recuperação é reconhecida
 * pelo `amr`. Só `recovery` serve: `magiclink`/`otp` ficam de fora porque o
 * login SSO (sso-callback) abre a sessão por magic link, e aceitá-los deixaria
 * quem entrou pelo IdP gravar uma senha local sem informar a atual.
 */
const METODOS_RECUPERACAO = new Set(['recovery']);
const JANELA_RECUPERACAO_S = 60 * 60;

/** Lê `error_description` (ou `error`) do query string ou do hash do link. */
function erroDoLink(): string | null {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  for (const p of [query, hash]) {
    const descricao = p.get('error_description') ?? p.get('error');
    if (descricao) return descricao;
  }
  return null;
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [isValidSession, setIsValidSession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [linkError] = useState<string | null>(erroDoLink);
  // Situação do link segundo a auditoria; só restringe (expirado/usado), nunca libera.
  const [statusAuditoria, setStatusAuditoria] = useState<StatusLinkReset>('sem_registro');
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let ativo = true;
    if (linkError) {
      setCheckingSession(false);
      return;
    }

    // Link de recuperação (fluxo implícito / verifyOtp): evento explícito.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && ativo) {
        setIsValidSession(true);
        setCheckingSession(false);
      }
    });

    // getSession espera a troca do code (PKCE) terminar; só aceita a sessão se
    // ela veio do link de e-mail há pouco — não basta estar logado.
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        let recuperacao = false;
        let inicioRecuperacao: Date | null = null;
        if (session) {
          const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          const agora = Math.floor(Date.now() / 1000);
          const validos = (data?.currentAuthenticationMethods ?? []).filter(
            (m) => METODOS_RECUPERACAO.has(m.method) && agora - m.timestamp <= JANELA_RECUPERACAO_S
          );
          recuperacao = validos.length > 0;
          if (recuperacao) {
            inicioRecuperacao = new Date(Math.max(...validos.map((m) => m.timestamp)) * 1000);
          }
        }
        if (recuperacao) {
          const status = avaliarStatusLinkReset(
            await consultarStatusTokenReset(),
            inicioRecuperacao
          );
          if (ativo) setStatusAuditoria(status);
        }
        if (ativo && recuperacao) setIsValidSession(true);
      } catch (err) {
        logger.warn('[ResetPassword] falha ao verificar a sessão de recuperação', err);
      } finally {
        if (ativo) setCheckingSession(false);
      }
    })();

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, [linkError]);

  // Desmontou antes dos 3 s (navegou para outra rota): não dispara o signOut.
  useEffect(
    () => () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    },
    []
  );

  const validate = (): boolean => {
    const newErrors: { password?: string; confirm?: string } = {};

    if (!password) {
      newErrors.password = 'Nova senha é obrigatória';
    } else {
      const erro = erroSenhaForte(password);
      if (erro) newErrors.password = erro;
    }

    if (!confirmPassword) {
      newErrors.confirm = 'Confirmação de senha é obrigatória';
    } else if (password !== confirmPassword) {
      newErrors.confirm = 'As senhas não coincidem';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        logger.error('Erro ao redefinir senha:', error);
        if (error.code === 'same_password') {
          toast.error('A nova senha não pode ser igual à senha anterior');
        } else {
          toast.error('Erro ao redefinir senha. Tente novamente.');
        }
        return;
      }

      // Uso único na trilha de auditoria; falha aqui não desfaz a troca de senha.
      await consumirTokenReset();

      setIsSuccess(true);
      toast.success('Senha redefinida com sucesso!');

      // Sign out and redirect to login after 3 seconds
      redirectTimer.current = setTimeout(async () => {
        await supabase.auth.signOut();
        navigate('/auth', { replace: true });
      }, 3000);
    } catch (error) {
      logger.error('Erro inesperado ao redefinir senha:', error);
      toast.error('Erro inesperado. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isValidSession || bloqueiaRedefinicao(statusAuditoria)) {
    const mensagem = mensagemLinkReset(
      isValidSession ? statusAuditoria : classificarErroLink(linkError)
    );
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
        <Card className="w-full max-w-md border-2 border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="pt-6 text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <KeyRound className="h-8 w-8 text-destructive" />
            </div>
            <h3 className="text-xl font-semibold">{mensagem.titulo}</h3>
            <p className="text-muted-foreground text-sm">{mensagem.texto}</p>
            {linkError && (
              <p className="text-sm text-destructive" data-testid="reset-link-error">
                {linkError}
              </p>
            )}
            <BackButton
              placement="page"
              showLabel
              fallbackPath="/auth"
              label="Voltar ao Login"
              className="w-full"
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center space-y-6"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
            className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center"
          >
            <CheckCircle2 className="h-8 w-8 text-primary" />
          </motion.div>
          <h3 className="text-xl font-semibold">Senha Redefinida!</h3>
          <p className="text-muted-foreground text-sm">
            Sua senha foi alterada com sucesso. Você será redirecionado para o login...
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Card className="border-2 border-border/50 bg-card/80 backdrop-blur-xl">
          <CardHeader className="text-center pb-2">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="mx-auto mb-4 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center"
            >
              <ShieldCheck className="h-6 w-6 text-primary" />
            </motion.div>
            <CardTitle>Redefinir Senha</CardTitle>
            <CardDescription>Digite sua nova senha abaixo</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nova Senha</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    className="pr-10"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-sm text-destructive"
                  >
                    {errors.password}
                  </motion.p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirmar Nova Senha</Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrors((prev) => ({ ...prev, confirm: undefined }));
                    }}
                    className="pr-10"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirm && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-sm text-destructive"
                  >
                    {errors.confirm}
                  </motion.p>
                )}
              </div>

              <div className="text-xs text-muted-foreground space-y-1">
                <p>A senha deve conter:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {REGRAS_SENHA.map((regra) => (
                    <li key={regra.id} className={regra.ok(password) ? 'text-success' : ''}>
                      {regra.rotulo}
                    </li>
                  ))}
                </ul>
              </div>

              <Button type="submit" className="w-full gap-2" disabled={isLoading} size="lg">
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                Redefinir Senha
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
