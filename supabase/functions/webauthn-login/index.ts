// ============================================
// Edge Function: webauthn-login
// Entrar no sistema com uma passkey, sem senha. Pública: ainda não há sessão.
//   acao=opcoes    → gera o desafio (5 min, uso único), sem pedir e-mail
//   acao=verificar → consome o desafio, valida assinatura e contador e devolve
//                    um token de uso único que o app troca pela sessão
// A prova de identidade é a assinatura da passkey. Toda recusa devolve a mesma
// mensagem, para não revelar se a passkey ou a conta existem.
// ============================================
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
} from 'npm:@simplewebauthn/server@13.3.3';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { clientDeServico } from '../_shared/auth-guard.ts';
import { corsHeadersPara, origemCorsPermitida } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { excedeuRateLimitAuth } from '../_shared/rate-limit-auth.ts';
import { parseJsonBody, validatePayload } from '../_shared/validation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { RequestSchema } from './schema.ts';
import {
  consumirChallenge,
  guardarChallenge,
  limparChallengesVencidos,
} from '../_shared/webauthn-challenges.ts';
import {
  base64urlParaBytes,
  bytesParaBase64url,
  extrairChallengeDoClientData,
  resolverRp,
  validarContador,
} from '../_shared/webauthn-regras.ts';

interface PasskeyRow {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: string;
  counter: number | string;
}

function json(req: Request, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status: 200,
    headers: {
      ...corsHeadersPara(req),
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

/** O motivo vai só para o log. */
function recusar(req: Request, motivo: string): Response {
  console.warn('[webauthn-login] recusado:', motivo);
  return problem(req, 'UNPROCESSABLE', 'Não foi possível entrar com esta passkey.');
}

export const criarHandler =
  (obterClient: () => SupabaseClient) =>
  async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeadersPara(req) });
    }
    if (req.method !== 'POST') {
      return problem(req, 'METHOD_NOT_ALLOWED', 'Método não permitido. Use POST.');
    }

    const rp = resolverRp(req.headers.get('origin'), origemCorsPermitida);
    if (!rp) return problem(req, 'FORBIDDEN', 'Origem não autorizada para usar passkeys.');

    const admin = obterClient();
    const limitado = await excedeuRateLimitAuth(admin, req, corsHeadersPara(req), {
      endpoint: 'webauthn-login',
      limit: 20,
    });
    if (limitado) return limitado;

    const lido = await parseJsonBody(req, 'webauthn-login');
    if (!lido.success) return lido.response;
    const validacao = validatePayload(RequestSchema, lido.data, 'webauthn-login', req);
    if (!validacao.success) return validacao.response;
    const corpo = validacao.data;
    const agora = new Date();

    if (corpo.acao === 'opcoes') {
      await limparChallengesVencidos(admin, agora);
      const opcoes = await generateAuthenticationOptions({
        rpID: rp.rpID,
        timeout: 60_000,
        userVerification: 'required',
      });
      const guardado = await guardarChallenge(admin, {
        userId: null,
        challenge: opcoes.challenge,
        tipo: 'authentication',
        agora,
      });
      if (!guardado.ok) {
        console.error('[webauthn-login] falha ao guardar desafio:', guardado.erro);
        return problem(req, 'INTERNAL', 'Erro interno');
      }
      return json(req, { opcoes });
    }

    // acao === 'verificar'
    const resposta = corpo.resposta as unknown as AuthenticationResponseJSON;
    const challenge = extrairChallengeDoClientData(resposta.response.clientDataJSON);
    if (!challenge) return recusar(req, 'resposta_invalida');

    const consumo = await consumirChallenge(admin, {
      userId: null,
      challenge,
      tipo: 'authentication',
      agora,
    });
    if (!consumo.ok) {
      if (consumo.motivo === 'erro_banco') return problem(req, 'INTERNAL', 'Erro interno');
      return recusar(req, `desafio_${consumo.motivo}`);
    }

    const { data: linha, error: erroBusca } = await admin
      .from('user_passkeys')
      .select('id, user_id, credential_id, public_key, counter')
      .eq('credential_id', resposta.id)
      .maybeSingle();
    if (erroBusca) {
      console.error('[webauthn-login] falha ao buscar passkey:', erroBusca.message);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    if (!linha) return recusar(req, 'passkey_desconhecida');
    const passkey = linha as PasskeyRow;
    const contadorArmazenado = Number(passkey.counter);

    const donoInformado = resposta.response.userHandle;
    const dono = bytesParaBase64url(new TextEncoder().encode(passkey.user_id));
    if (donoInformado && donoInformado !== dono) return recusar(req, 'dono_divergente');

    let verificacao: Awaited<ReturnType<typeof verifyAuthenticationResponse>>;
    try {
      verificacao = await verifyAuthenticationResponse({
        response: resposta,
        expectedChallenge: challenge,
        expectedOrigin: rp.origin,
        expectedRPID: rp.rpID,
        requireUserVerification: true,
        credential: {
          id: passkey.credential_id,
          // deno-lint-ignore no-explicit-any
          publicKey: base64urlParaBytes(passkey.public_key) as any,
          counter: contadorArmazenado,
        },
      });
    } catch {
      return recusar(req, 'assinatura_invalida');
    }
    if (!verificacao.verified) return recusar(req, 'assinatura_invalida');

    const contador = validarContador(contadorArmazenado, verificacao.authenticationInfo.newCounter);
    if (!contador.ok) return recusar(req, contador.motivo);

    // Mesmas travas do login por senha: conta existente, confirmada, não
    // suspensa e não bloqueada por tentativas.
    const { data: conta, error: erroConta } = await admin.auth.admin.getUserById(passkey.user_id);
    const usuario = conta?.user;
    if (erroConta || !usuario?.email) return recusar(req, 'conta_indisponivel');
    if (!usuario.email_confirmed_at) return recusar(req, 'email_nao_confirmado');
    const suspensa = (usuario as { banned_until?: string }).banned_until;
    if (suspensa && new Date(suspensa).getTime() > agora.getTime()) {
      return recusar(req, 'conta_suspensa');
    }
    const { data: bloqueada, error: erroBloqueio } = await admin.rpc('is_user_locked', {
      _email: usuario.email,
    });
    if (erroBloqueio) {
      console.error('[webauthn-login] falha ao conferir bloqueio:', erroBloqueio.message);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    if (bloqueada === true) return recusar(req, 'conta_bloqueada');

    // Compare-and-set no contador lido: duas respostas concorrentes com o mesmo
    // contador não passam as duas.
    const { data: atualizada, error: erroUpdate } = await admin
      .from('user_passkeys')
      .update({
        counter: contador.novo,
        last_used_at: agora.toISOString(),
        backed_up: verificacao.authenticationInfo.credentialBackedUp,
      })
      .eq('id', passkey.id)
      .eq('counter', contadorArmazenado)
      .select('id');
    if (erroUpdate) {
      console.error('[webauthn-login] falha ao atualizar contador:', erroUpdate.message);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    if (!atualizada || atualizada.length === 0) return recusar(req, 'uso_concorrente');

    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: usuario.email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) {
      console.error('[webauthn-login] falha ao emitir a sessão:', link.error?.message);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    return json(req, { token_hash: tokenHash });
  };

export const handler = criarHandler(clientDeServico);

if (import.meta.main) {
  Deno.serve(withEdgeObservability('webauthn-login', handler));
}
