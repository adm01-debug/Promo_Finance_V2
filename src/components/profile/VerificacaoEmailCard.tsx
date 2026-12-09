import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CheckCircle2, Clock, Loader2, MailCheck, MailWarning, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { concluirVerificacaoEmail, emitirVerificacaoEmail } from '@/lib/seguranca/tokens-conta-api';
import {
  podeReenviarVerificacao,
  situacaoVerificacaoEmail,
  type SituacaoVerificacaoEmail,
  type VerificacaoEmail,
} from '@/lib/seguranca/tokens-conta';

const ROTULO: Record<SituacaoVerificacaoEmail, string> = {
  verificado: 'E-mail verificado',
  pendente: 'Verificação pendente',
  expirado: 'Verificação expirada',
  nao_solicitado: 'E-mail não verificado',
};

const fmt = (iso: string | null) =>
  iso ? format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : '—';

/** Meu Perfil: situação da verificação do e-mail, reenvio e histórico de solicitações. */
export function VerificacaoEmailCard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const email = user?.email ?? '';
  const confirmadoEm = user?.email_confirmed_at ?? null;
  const [agora, setAgora] = useState(() => new Date());
  const conclusaoTentada = useRef(false);

  const chave = ['verificacoes-email', userId] as const;

  const { data: historico = [], isLoading } = useQuery({
    queryKey: chave,
    enabled: !!userId,
    queryFn: async (): Promise<VerificacaoEmail[]> => {
      const { data, error } = await supabase
        .from('email_verifications')
        .select('email, verified_at, expires_at, created_at')
        .eq('user_id', userId as string)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  const concluir = useMutation({
    mutationFn: concluirVerificacaoEmail,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chave }),
    onError: (erro: unknown) =>
      logger.warn('[VerificacaoEmailCard] conclusão não registrada', erro),
  });

  // E-mail confirmado no Auth: registra o fato (verified_at) uma vez por abertura.
  useEffect(() => {
    if (!confirmadoEm || isLoading || conclusaoTentada.current) return;
    const jaRegistrado = historico.some(
      (v) => v.verified_at && v.email.toLowerCase() === email.toLowerCase()
    );
    conclusaoTentada.current = true;
    if (!jaRegistrado) concluir.mutate();
  }, [confirmadoEm, isLoading, historico, email, concluir]);

  const reenviar = useMutation({
    mutationFn: async () => {
      await emitirVerificacaoEmail();
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Enviamos um novo link de verificação para o seu e-mail.');
      setAgora(new Date());
      queryClient.invalidateQueries({ queryKey: chave });
    },
    onError: (erro: unknown) => {
      const msg = erro instanceof Error ? erro.message : '';
      if (msg.includes('aguarde_reenvio')) {
        toast.error('Aguarde um minuto para pedir um novo link.');
      } else {
        logger.warn('[VerificacaoEmailCard] reenvio falhou', erro);
        toast.error('Não foi possível reenviar a verificação. Tente novamente.');
      }
    },
  });

  const jaConfirmei = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.refreshSession();
      if (error) throw error;
      return concluirVerificacaoEmail();
    },
    onSuccess: (confirmou) => {
      if (confirmou) toast.success('E-mail verificado!');
      else toast.info('Ainda não identificamos a confirmação. Abra o link recebido por e-mail.');
      queryClient.invalidateQueries({ queryKey: chave });
    },
    onError: (erro: unknown) => {
      logger.warn('[VerificacaoEmailCard] validação falhou', erro);
      toast.error('Não foi possível validar agora. Tente novamente.');
    },
  });

  const situacao = situacaoVerificacaoEmail(confirmadoEm, historico, email, agora);
  const ultimaEmissao = historico[0]?.created_at ?? null;
  const reenvio = podeReenviarVerificacao(ultimaEmissao, agora);
  const verificado = situacao === 'verificado';

  // Contagem regressiva do intervalo de reenvio.
  useEffect(() => {
    if (reenvio.pode) return;
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, [reenvio.pode]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {verificado ? (
            <MailCheck className="h-5 w-5 text-primary" />
          ) : (
            <MailWarning className="h-5 w-5 text-primary" />
          )}
          Verificação de E-mail
        </CardTitle>
        <CardDescription>
          Confirme que o e-mail da conta é seu para receber avisos e recuperar o acesso.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={verificado ? 'default' : 'outline'} className="gap-1">
            {verificado ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            {ROTULO[situacao]}
          </Badge>
          <span className="text-sm text-muted-foreground">{email}</span>
          {verificado && confirmadoEm && (
            <span className="text-xs text-muted-foreground">em {fmt(confirmadoEm)}</span>
          )}
        </div>

        {!verificado && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="gap-2"
              disabled={reenviar.isPending || !reenvio.pode}
              onClick={() => {
                setAgora(new Date());
                reenviar.mutate();
              }}
            >
              {reenviar.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {reenvio.pode ? 'Reenviar verificação' : `Reenviar em ${reenvio.aguardarSegundos}s`}
            </Button>
            <Button
              variant="ghost"
              disabled={jaConfirmei.isPending}
              onClick={() => jaConfirmei.mutate()}
            >
              {jaConfirmei.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Já confirmei
            </Button>
          </div>
        )}

        {historico.length > 0 && (
          <div className="space-y-1">
            <p className="text-sm font-medium">Solicitações recentes</p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {historico.slice(0, 5).map((v) => (
                <li key={`${v.email}-${v.created_at}`}>
                  {fmt(v.created_at)} · {v.email} ·{' '}
                  {v.verified_at
                    ? `verificado em ${fmt(v.verified_at)}`
                    : `expira em ${fmt(v.expires_at)}`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
