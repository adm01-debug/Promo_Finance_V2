// ============================================
// Edge Function: enviar-convite-organizacao
// Envia por e-mail (Resend) o link de aceite de um convite de organização.
//
// Regras de segurança:
//  - Exige JWT válido (validação em código, verify_jwt = false por padrão).
//  - Só permite envio se o solicitante for RESPONSAVEL ou ADMIN ativo da org.
//  - O token do convite nunca é lido do corpo da requisição: é carregado
//    do banco a partir do convite_id, evitando enumeração/forjamento.
// ============================================
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from '../_shared/zod.ts';
import { getAppBaseUrl } from '../_shared/app-url.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';

// Timeout do envio: mesmo fornecedor (Resend) e mesma ordem de grandeza do
// `TIMEOUT_CANAL_MS` de monitor-health; evita um lote inteiro travar num envio.
const RESEND_TIMEOUT_MS = 10000;
const log = createLogger('enviar-convite-organizacao');

const BodySchema = z.object({
  convite_id: z.string().uuid(),
  origin: z.string().url().max(300).optional(),
});

const PAPEL_LABEL: Record<string, string> = {
  ADMIN: 'Administrador',
  MEMBRO: 'Membro',
  LEITOR: 'Leitor',
  RESPONSAVEL: 'Responsável',
};

function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = corsHeaders
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

Deno.serve(
  withEdgeObservability('enviar-convite-organizacao', async (req) => {
    const _t0 = Date.now();
    try {
      const cors = corsHeadersPara(req);
      if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
      const res = (body: unknown, status = 200) => json(body, status, cors);

      try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader?.startsWith('Bearer ')) {
          return res({ error: 'Não autenticado.' }, 401);
        }

        const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
        const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
        const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

        const userClient = createClient(SUPABASE_URL, ANON, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: userData, error: userError } = await userClient.auth.getUser();
        if (userError || !userData?.user) {
          return res({ error: 'Sessão inválida.' }, 401);
        }
        const solicitanteId = userData.user.id;

        const parsed = BodySchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
          return problem(req, 'VALIDATION_ERROR', 'Dados inválidos.', parsed.error);
        }
        const { convite_id, origin } = parsed.data;

        const admin = createClient(SUPABASE_URL, SERVICE);

        const { data: convite, error: conviteError } = await admin
          .from('convites')
          .select(
            'id, organizacao_id, email_convidado, papel_proposto, token, expira_em, utilizado_em'
          )
          .eq('id', convite_id)
          .maybeSingle();

        if (conviteError) return res({ error: 'Falha ao carregar convite.' }, 500);
        if (!convite) return res({ error: 'Convite não encontrado.' }, 404);
        if (convite.utilizado_em) return res({ error: 'Convite já aceito.' }, 409);
        if (new Date(convite.expira_em).getTime() <= Date.now()) {
          return res({ error: 'Convite expirado.' }, 409);
        }

        // Autorização: gestor ativo da organização do convite.
        const { data: vinculo } = await admin
          .from('organizacao_membros')
          .select('papel_na_org, ativo')
          .eq('organizacao_id', convite.organizacao_id)
          .eq('usuario_id', solicitanteId)
          .maybeSingle();

        const { data: org } = await admin
          .from('organizacoes')
          .select('nome, responsavel_id')
          .eq('id', convite.organizacao_id)
          .maybeSingle();

        const ehResponsavel = org?.responsavel_id === solicitanteId;
        const ehGestor =
          ehResponsavel ||
          (vinculo?.ativo === true &&
            ['RESPONSAVEL', 'ADMIN'].includes(String(vinculo.papel_na_org)));

        if (!ehGestor) {
          return res({ error: 'Sem permissão para enviar este convite.' }, 403);
        }

        const resendKey = Deno.env.get('RESEND_API_KEY');
        // `origin` do cliente só vale se for https no mesmo host do app —
        // um gestor não pode apontar o botão 'Aceitar convite' do e-mail
        // para um domínio externo ou esquema em claro (http/ftp/ws/file)
        // carregando o token real do convite. O retorno usa u.origin
        // normalizado, nunca a string crua (path/query do chamador fora).
        const baseUrl = (() => {
          const appUrl = (() => {
            try {
              return new URL(getAppBaseUrl());
            } catch {
              return null;
            }
          })();
          if (!appUrl) return null;
          // A base configurada no servidor também precisa ser https (ou
          // localhost em dev) — um APP_*_URL em http mandaria o token do
          // convite por link em claro no e-mail.
          if (appUrl.protocol !== 'https:' && appUrl.hostname !== 'localhost') return null;
          try {
            if (origin) {
              const u = new URL(origin);
              const esquemaOk = u.protocol === 'https:' || u.hostname === 'localhost';
              if (esquemaOk && u.host === appUrl.host) return u.origin;
            }
          } catch {
            // origem inválida — ignora e usa a base do app
          }
          return appUrl.origin;
        })();
        if (!baseUrl) {
          // APP_BASE_URL/APP_PUBLIC_URL/PUBLIC_APP_URL vazio ou inválido
          // produziria um link relativo morto no e-mail — falha ruidosa.
          console.error('[enviar-convite-organizacao] base URL do app não configurada');
          return res({ error: 'URL pública do app não configurada no servidor.' }, 500);
        }
        const link = `${baseUrl.replace(/\/+$/, '')}/convite/${convite.token}`;

        if (!resendKey) {
          // Modo simulado: não falha o fluxo de criação do convite.
          return res({ enviado: false, motivo: 'email_nao_configurado', link });
        }

        const nomeOrg = escapeHtml(org?.nome ?? 'Organização');
        const papel = PAPEL_LABEL[String(convite.papel_proposto)] ?? String(convite.papel_proposto);
        const expiraEm = new Date(convite.expira_em).toLocaleDateString('pt-BR');

        const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#111">
        <h2 style="margin-bottom:8px">Convite para ${nomeOrg}</h2>
        <p>Você foi convidado(a) para participar da organização <strong>${nomeOrg}</strong> como <strong>${escapeHtml(papel)}</strong>.</p>
        <p style="margin:24px 0">
          <a href="${escapeHtml(link)}" style="background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Aceitar convite</a>
        </p>
        <p style="font-size:13px;color:#555">Este convite expira em ${expiraEm}. Se você não reconhece este convite, ignore este e-mail.</p>
      </div>`;

        const { response: resp, text: respText } = await fetchComTimeout(
          'https://api.resend.com/emails',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: Deno.env.get('RESEND_FROM') ?? 'Convites <onboarding@resend.dev>',
              to: [convite.email_convidado],
              subject: `Convite para ${org?.nome ?? 'organização'}`,
              html,
            }),
          },
          RESEND_TIMEOUT_MS
        );

        if (!resp.ok) {
          const detalhe = await resp.text();
          log.error('resend_error', { context: { args: [resp.status, detalhe.slice(0, 300)] } });
          return res({ enviado: false, motivo: 'falha_provedor_email', link }, 502);
        }

        return res({ enviado: true, link });
      } catch (e) {
        log.error('enviar-convite-organizacao_error', {
          error_message: mensagemErro(e instanceof Error ? e.message : e),
        });
        return res({ error: 'Erro interno ao enviar convite.' }, 500);
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
