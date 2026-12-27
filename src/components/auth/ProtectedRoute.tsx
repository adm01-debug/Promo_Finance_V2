import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { papelEfetivo, isRotaEscopoGlobal } from '@/lib/papel-efetivo';
import { Loader2, ShieldAlert, Mail } from 'lucide-react';
import { BackButton } from '@/components/navigation/BackButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmpresaGuard } from './EmpresaGuard';
import { MfaChallenge } from './MfaChallenge';
import { useNivelGarantia } from '@/hooks/useNivelGarantia';
import { EMAIL_SUPORTE } from '@/lib/suporte';

type AppRole = 'admin' | 'financeiro' | 'operacional' | 'visualizador';

const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  financeiro: 'Financeiro',
  operacional: 'Operacional',
  visualizador: 'Visualizador',
};

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles?: AppRole[];
}

export function ProtectedRoute({ children, requiredRoles }: ProtectedRouteProps) {
  const location = useLocation();
  const { user, role, roleAtual, currentEmpresaId, isRoleLoading } = useAuth();
  // E-032: telas de escopo global (gestão de usuários e /admin/*) avaliam o
  // papel global; as demais, só o vínculo da empresa ativa (sem herdar o papel
  // de outra empresa). O cartão de acesso negado mostra o papel avaliado.
  const effectiveRole = isRotaEscopoGlobal(location.pathname)
    ? role
    : papelEfetivo(role, roleAtual, currentEmpresaId ?? null);
  const {
    desafioPendente,
    carregando: aalCarregando,
    falhou: aalFalhou,
    recarregar: recarregarAal,
  } = useNivelGarantia();

  // Espera o papel chegar junto com a sessão. Antes só `isLoading` era
  // checado, e ele virava false assim que o usuário existia: a rota negava o
  // acesso e o cartão "Acesso restrito" piscava antes do papel carregar.
  if (isRoleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    // Preserva o destino (lido e revalidado por redirectPosLogin() em
    // Auth.hooks.ts) para voltar pra lá depois do login, em vez de sempre
    // cair no Dashboard.
    const destino = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/auth?redirect=${destino}`} replace />;
  }

  // Sessao em aal1 com fator verificado: falta o segundo fator nesta sessao.
  if (aalCarregando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (aalFalhou) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full" role="alert">
          <CardHeader className="text-center">
            <CardTitle>Não foi possível confirmar seu acesso</CardTitle>
            <CardDescription>
              A verificação em duas etapas não respondeu. Confira a conexão e tente novamente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => recarregarAal()}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (desafioPendente) {
    return <MfaChallenge />;
  }

  if (
    requiredRoles &&
    requiredRoles.length > 0 &&
    !(effectiveRole && requiredRoles.includes(effectiveRole))
  ) {
    const requiredLabels = requiredRoles.map((r) => ROLE_LABELS[r]);
    const currentLabel = effectiveRole ? ROLE_LABELS[effectiveRole] : 'Não definido';
    const adminMailto = `mailto:${EMAIL_SUPORTE}?subject=${encodeURIComponent(
      'Solicitação de acesso — perfil ' + requiredLabels.join(' ou ')
    )}&body=${encodeURIComponent(
      `Olá,\n\nGostaria de solicitar acesso ao módulo restrito (perfil necessário: ${requiredLabels.join(
        ' ou '
      )}).\n\nMeu perfil atual é: ${currentLabel}.\nE-mail: ${user.email ?? ''}\n\nObrigado.`
    )}`;

    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-lg w-full border-destructive/30">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <ShieldAlert className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle className="text-2xl">Acesso restrito</CardTitle>
            <CardDescription>
              Esta área é exclusiva para usuários com perfil{' '}
              {requiredLabels.map((label, i) => (
                <span key={label}>
                  <Badge variant="outline" className="mx-1 border-primary/40 text-primary">
                    {label}
                  </Badge>
                  {i < requiredLabels.length - 1 && 'ou '}
                </span>
              ))}
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border/50 bg-muted/30 p-4 text-sm">
              <p className="text-muted-foreground">
                Seu perfil atual é{' '}
                <Badge variant="secondary" className="mx-0.5">
                  {currentLabel}
                </Badge>
                , que não possui permissão para acessar este módulo.
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-medium">Como solicitar acesso:</p>
              <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Entre em contato com o administrador da sua empresa.</li>
                <li>
                  Informe que precisa do perfil <strong>{requiredLabels.join(' ou ')}</strong> para
                  acessar esta funcionalidade.
                </li>
                <li>Após a aprovação, faça logout e login novamente para aplicar as mudanças.</li>
              </ol>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <BackButton placement="page" showLabel className="flex-1" />
              <Button asChild className="flex-1">
                <a href={adminMailto}>
                  <Mail className="mr-2 h-4 w-4" />
                  Solicitar acesso
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // O papel já autoriza a rota. EmpresaGuard depois do card: com zero vínculo
  // ou RLS escondendo `empresas`, ele mostrava "escolha a empresa" no lugar
  // do "Acesso restrito" e escondia do profissional que o problema é o perfil.
  if (!requiredRoles || requiredRoles.length === 0) {
    return <EmpresaGuard>{children}</EmpresaGuard>;
  }

  return children;
}
