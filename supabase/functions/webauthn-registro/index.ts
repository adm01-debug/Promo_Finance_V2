// ============================================
// Edge Function: webauthn-registro
// Cadastro de passkeys (WebAuthn) do usuário logado, em duas etapas:
//   acao=opcoes    → gera o desafio, grava em webauthn_challenges (5 min, uso único)
//   acao=verificar → consome o desafio, valida a atestação e grava em user_passkeys
// A validação criptográfica é do @simplewebauthn/server; as regras de desafio,
// limite e nome ficam em _shared/webauthn-regras.ts (puras e testadas).
// ============================================
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  type RegistrationResponseJSON,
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
  bytesParaBase64url,
  extrairChallengeDoClientData,
  limiteDePasskeysAtingido,
  normalizarNomePasskey,
  resolverRp,
} from '../_shared/webauthn-regras.ts';

const RP_NAME = 'Promo Finance';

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
  const { userId, email } = guard.dados;

  const rp = resolverRp(req.headers.get('origin'), origemCorsPermitida);
  if (!rp) return problem(req, 'FORBIDDEN', 'Origem não autorizada para cadastrar passkeys.');

  const lido = await parseJsonBody(req, 'webauthn-registro');
  if (!lido.success) return lido.response;
  const validacao = validatePayload(RequestSchema, lido.data, 'webauthn-registro', req);
  if (!validacao.success) return validacao.response;
  const corpo = validacao.data;

  const admin = clientDeServico();
  const agora = new Date();

  const { data: existentes, error: erroLista } = await admin
    .from('user_passkeys')
    .select('credential_id, transports')
    .eq('user_id', userId);
  if (erroLista) {
    console.error('[webauthn-registro] falha ao listar passkeys:', erroLista.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  const passkeys = (existentes ?? []) as { credential_id: string; transports: string[] | null }[];

  if (corpo.acao === 'opcoes') {
    if (limiteDePasskeysAtingido(passkeys.length)) {
      return problem(
        req,
        'CONFLICT',
        'Limite de passkeys atingido. Remova uma antes de cadastrar outra.'
      );
    }
    await limparChallengesVencidos(admin, agora);

    const opcoes = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rp.rpID,
      userName: email ?? userId,
      userID: new TextEncoder().encode(userId),
      attestationType: 'none',
      timeout: 60_000,
      excludeCredentials: passkeys.map((p) => ({
        id: p.credential_id,
        // deno-lint-ignore no-explicit-any
        transports: (p.transports ?? undefined) as any,
      })),
      // 'required': o login não pede e-mail, então a passkey precisa ficar no aparelho.
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });

    const guardado = await guardarChallenge(admin, {
      userId,
      challenge: opcoes.challenge,
      tipo: 'registration',
      agora,
    });
    if (!guardado.ok) {
      console.error('[webauthn-registro] falha ao guardar desafio:', guardado.erro);
      return problem(req, 'INTERNAL', 'Erro interno');
    }
    return json(req, { opcoes });
  }

  // acao === 'verificar'
  const resposta = corpo.resposta as unknown as RegistrationResponseJSON;
  const challenge = extrairChallengeDoClientData(resposta.response.clientDataJSON);
  if (!challenge) {
    return problem(req, 'UNPROCESSABLE', 'Resposta da passkey inválida.');
  }
  const consumo = await consumirChallenge(admin, {
    userId,
    challenge,
    tipo: 'registration',
    agora,
  });
  if (!consumo.ok) {
    if (consumo.motivo === 'erro_banco') return problem(req, 'INTERNAL', 'Erro interno');
    return problem(
      req,
      'UNPROCESSABLE',
      'Desafio inválido ou expirado. Inicie o cadastro da passkey novamente.',
      undefined,
      { motivo: consumo.motivo }
    );
  }

  if (limiteDePasskeysAtingido(passkeys.length)) {
    return problem(
      req,
      'CONFLICT',
      'Limite de passkeys atingido. Remova uma antes de cadastrar outra.'
    );
  }

  let verificacao: Awaited<ReturnType<typeof verifyRegistrationResponse>>;
  try {
    verificacao = await verifyRegistrationResponse({
      response: resposta,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
    });
  } catch (e) {
    console.warn(
      '[webauthn-registro] atestação recusada:',
      e instanceof Error ? e.message : String(e)
    );
    return problem(req, 'UNPROCESSABLE', 'Não foi possível validar a passkey.');
  }
  if (!verificacao.verified) {
    return problem(req, 'UNPROCESSABLE', 'Não foi possível validar a passkey.');
  }

  const { credential, credentialDeviceType, credentialBackedUp } = verificacao.registrationInfo;
  const { data: criada, error: erroInsert } = await admin
    .from('user_passkeys')
    .insert({
      user_id: userId,
      credential_id: credential.id,
      public_key: bytesParaBase64url(credential.publicKey),
      counter: credential.counter,
      device_type: credentialDeviceType,
      backed_up: credentialBackedUp,
      transports: credential.transports ?? resposta.response.transports ?? null,
      friendly_name: normalizarNomePasskey(corpo.nome),
    })
    .select('id, friendly_name, created_at')
    .single();
  if (erroInsert) {
    if (erroInsert.code === '23505') {
      return problem(req, 'CONFLICT', 'Esta passkey já está cadastrada.');
    }
    console.error('[webauthn-registro] falha ao gravar passkey:', erroInsert.message);
    return problem(req, 'INTERNAL', 'Erro interno');
  }
  return json(req, { passkey: criada }, 201);
};

if (import.meta.main) {
  Deno.serve(withEdgeObservability('webauthn-registro', handler));
}
