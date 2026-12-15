// ============================================
// Edge Function: mfa-sessoes
// Registra em mfa_sessions a verificação TOTP (Supabase Auth MFA) que o usuário
// acabou de concluir. O servidor não confia no cliente: exige que o JWT esteja em
// aal2 com um TOTP recente na claim `amr`, e que o fator informado seja um fator
// verificado do próprio usuário. O registro é idempotente (mesmo verified_at).
// ============================================
import { exigirUsuario, clientDeServico } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { parseJsonBody, validatePayload } from '../_shared/validation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { RequestSchema } from './schema.ts';
import {
  avaliarVerificacaoMfa,
  expiracaoSessaoMfa,
  extrairIp,
  lerClaimsMfa,
  normalizarUserAgent,
} from '../_shared/webauthn-regras.ts';

/** Payload do JWT — só é lido depois de `exigirUsuario` validar o token no Auth. */
function payloadDoJwt(token: string): Record<string, unknown> | null {
  try {
    const parte = token.split('.')[1];
    if (!parte) return null;
    const texto = atob(parte.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeadersPara(req) });
  }
  if (req.method !== 'POST') {
    return problem(req, 'METHOD_NOT_ALLOWED', 'Método não permitido. Use POST.');
  }

  const guard = await exigirUsuario(req);
  if (!guard.ok) return guard.resposta;
  const { userId, token } = guard.dados;

  const lido = await parseJsonBody(req, 'mfa-sessoes');
  if (!lido.success) return lido.response;
  const validacao = validatePayload(RequestSchema, lido.data, 'mfa-sessoes', req);
  if (!validacao.success) return validacao.response;
  const { factor_id: factorId } = validacao.data;

  const agora = new Date();
  const avaliacao = avaliarVerificacaoMfa(lerClaimsMfa(payloadDoJwt(token)), agora);
  if (!avaliacao.ok) {
    return problem(
      req,
      'FORBIDDEN',
      avaliacao.motivo === 'sem_aal2'
        ? 'A sessão não está verificada com segundo fator (aal2).'
        : 'A verificação do segundo fator não é recente o bastante para ser registrada.',
      undefined,
      { motivo: avaliacao.motivo }
    );
  }

  const admin = clientDeServico();

  const { data: fatores, error: erroFatores } = await admin.auth.admin.mfa.listFactors({ userId });
  if (erroFatores) {
    console.error('[mfa-sessoes] falha ao listar fatores:', erroFatores.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  const fatorValido = (fatores?.factors ?? []).some(
    (f) => f.id === factorId && f.status === 'verified'
  );
  if (!fatorValido) {
    return problem(req, 'FORBIDDEN', 'Fator de autenticação não verificado para este usuário.');
  }

  const verificadoEm = avaliacao.verificadoEm.toISOString();
  const { data: existente, error: erroBusca } = await admin
    .from('mfa_sessions')
    .select('id, factor_id, verified_at, expires_at')
    .eq('user_id', userId)
    .eq('factor_id', factorId)
    .eq('verified_at', verificadoEm)
    .maybeSingle();
  if (erroBusca) {
    console.error('[mfa-sessoes] falha ao buscar sessão:', erroBusca.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  if (existente) {
    return new Response(JSON.stringify({ sessao: existente, ja_registrada: true }), {
      status: 200,
      headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
    });
  }

  const { data: criada, error: erroInsert } = await admin
    .from('mfa_sessions')
    .insert({
      user_id: userId,
      factor_id: factorId,
      verified: true,
      verified_at: verificadoEm,
      expires_at: expiracaoSessaoMfa(avaliacao.verificadoEm).toISOString(),
      ip_address: extrairIp(
        req.headers.get('x-forwarded-for') ?? req.headers.get('cf-connecting-ip')
      ),
      user_agent: normalizarUserAgent(req.headers.get('user-agent')),
    })
    .select('id, factor_id, verified_at, expires_at')
    .single();
  if (erroInsert) {
    console.error('[mfa-sessoes] falha ao registrar sessão:', erroInsert.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  return new Response(JSON.stringify({ sessao: criada, ja_registrada: false }), {
    status: 201,
    headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
  });
};

if (import.meta.main) {
  Deno.serve(withEdgeObservability('mfa-sessoes', handler));
}
