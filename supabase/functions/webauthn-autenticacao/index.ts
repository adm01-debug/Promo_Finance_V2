// ============================================
// Edge Function: webauthn-autenticacao
// Confirma, no servidor, a posse de uma passkey já cadastrada pelo usuário logado:
//   acao=opcoes    → gera o desafio (5 min, uso único) com as passkeys do usuário
//   acao=verificar → consome o desafio, valida a assinatura e o contador, e
//                    atualiza counter/last_used_at de user_passkeys
// O contador nunca regride: resposta com contador menor ou igual ao guardado
// (credencial clonada ou resposta reapresentada) é recusada.
// Esta função NÃO emite sessão de login: ela só prova a passkey.
// ============================================
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
} from 'npm:@simplewebauthn/server@13.3.3';
import { exigirUsuario, clientDeServico } from '../_shared/auth-guard.ts';
import { corsHeadersPara, origemCorsPermitida } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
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
  extrairChallengeDoClientData,
  resolverRp,
  validarContador,
} from '../_shared/webauthn-regras.ts';

interface PasskeyRow {
  id: string;
  credential_id: string;
  public_key: string;
  counter: number | string;
  transports: string[] | null;
}

function json(req: Request, corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
  });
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
  const { userId } = guard.dados;

  const rp = resolverRp(req.headers.get('origin'), origemCorsPermitida);
  if (!rp) return problem(req, 'FORBIDDEN', 'Origem não autorizada para usar passkeys.');

  const lido = await parseJsonBody(req, 'webauthn-autenticacao');
  if (!lido.success) return lido.response;
  const validacao = validatePayload(RequestSchema, lido.data, 'webauthn-autenticacao', req);
  if (!validacao.success) return validacao.response;
  const corpo = validacao.data;

  const admin = clientDeServico();
  const agora = new Date();

  if (corpo.acao === 'opcoes') {
    const { data, error } = await admin
      .from('user_passkeys')
      .select('credential_id, transports')
      .eq('user_id', userId);
    if (error) {
      console.error('[webauthn-autenticacao] falha ao listar passkeys:', error.message);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    const passkeys = (data ?? []) as { credential_id: string; transports: string[] | null }[];
    if (passkeys.length === 0) {
      return problem(req, 'NOT_FOUND', 'Nenhuma passkey cadastrada nesta conta.');
    }
    await limparChallengesVencidos(admin, agora);

    const opcoes = await generateAuthenticationOptions({
      rpID: rp.rpID,
      timeout: 60_000,
      userVerification: 'required',
      allowCredentials: passkeys.map((p) => ({
        id: p.credential_id,
        // deno-lint-ignore no-explicit-any
        transports: (p.transports ?? undefined) as any,
      })),
    });
    const guardado = await guardarChallenge(admin, {
      userId,
      challenge: opcoes.challenge,
      tipo: 'authentication',
      agora,
    });
    if (!guardado.ok) {
      console.error('[webauthn-autenticacao] falha ao guardar desafio:', guardado.erro);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    return json(req, { opcoes });
  }

  // acao === 'verificar'
  const resposta = corpo.resposta as unknown as AuthenticationResponseJSON;
  const challenge = extrairChallengeDoClientData(resposta.response.clientDataJSON);
  if (!challenge) return problem(req, 'UNPROCESSABLE', 'Resposta da passkey inválida.');

  const consumo = await consumirChallenge(admin, {
    userId,
    challenge,
    tipo: 'authentication',
    agora,
  });
  if (!consumo.ok) {
    if (consumo.motivo === 'erro_banco') return problem(req, 'INTERNAL', 'Erro interno');
    return problem(
      req,
      'UNPROCESSABLE',
      'Desafio inválido ou expirado. Tente novamente.',
      undefined,
      { motivo: consumo.motivo }
    );
  }

  const { data: linha, error: erroBusca } = await admin
    .from('user_passkeys')
    .select('id, credential_id, public_key, counter, transports')
    .eq('user_id', userId)
    .eq('credential_id', resposta.id)
    .maybeSingle();
  if (erroBusca) {
    console.error('[webauthn-autenticacao] falha ao buscar passkey:', erroBusca.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  if (!linha) return problem(req, 'NOT_FOUND', 'Passkey não pertence a esta conta.');
  const passkey = linha as PasskeyRow;
  const contadorArmazenado = Number(passkey.counter);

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
        // deno-lint-ignore no-explicit-any
        transports: (passkey.transports ?? undefined) as any,
      },
    });
  } catch (e) {
    console.warn(
      '[webauthn-autenticacao] assinatura recusada:',
      e instanceof Error ? e.message : String(e)
    );
    return problem(req, 'UNPROCESSABLE', 'Não foi possível validar a passkey.');
  }
  if (!verificacao.verified) {
    return problem(req, 'UNPROCESSABLE', 'Não foi possível validar a passkey.');
  }

  const contador = validarContador(contadorArmazenado, verificacao.authenticationInfo.newCounter);
  if (!contador.ok) {
    console.warn('[webauthn-autenticacao] contador recusado:', contador.motivo, passkey.id);
    return problem(
      req,
      'UNPROCESSABLE',
      'Passkey recusada: contador inconsistente (possível credencial clonada).'
    );
  }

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
    .eq('user_id', userId)
    .eq('counter', contadorArmazenado)
    .select('id, last_used_at');
  if (erroUpdate) {
    console.error('[webauthn-autenticacao] falha ao atualizar contador:', erroUpdate.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  if (!atualizada || atualizada.length === 0) {
    return problem(
      req,
      'CONFLICT',
      'Passkey usada em outra requisição ao mesmo tempo. Tente de novo.'
    );
  }
  return json(req, { verificado: true, passkey_id: passkey.id, ultimo_uso: agora.toISOString() });
};

if (import.meta.main) {
  Deno.serve(withEdgeObservability('webauthn-autenticacao', handler));
}
